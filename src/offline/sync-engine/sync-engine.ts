/**
 * Offline sync engine.
 *
 * Walks the pending queue and replays each event against the server. The replay
 * sends the event's stable `idempotencyKey` so the server can dedupe — replays
 * after flaky network are safe no-ops.
 *
 * Three terminal states for an event (none of them is "silent overwrite"):
 *
 *   1. Success                            → status='synced', removed by cleanup.
 *   2. Conflict (409)                     → status='conflict', user must resolve.
 *      The server's canonical state is captured in `conflict.serverState` so the
 *      conflict UI can show a 3-way merge. We DO NOT auto-merge, DO NOT pick a
 *      side, DO NOT overwrite. Loss-of-update would be worse than failed sync.
 *   3. Exhausted retries                  → status='dlq', visible to user.
 *      The user can inspect, manually retry, or discard. Never silently dropped.
 *
 * Transient errors (5xx, network failures) increment the retry counter and stay
 * pending; backoff is exponential + jittered. Hard errors (4xx other than 409)
 * go straight to DLQ — replaying them won't help.
 */

import NetInfo from '@react-native-community/netinfo';
import { API_BASE_URL } from '../../config';
import {
  ConflictInfo,
  OfflineEvent,
  getPendingEvents,
  markConflict,
  markFailed,
  markSynced,
  moveToDLQ,
  clearSyncedEvents,
} from '../event-store/offline-store';
import { ApiError, transitionTask, createWorkOrder, requestParts } from '../../api/work-order';

const MAX_RETRIES = 5;
const BASE_DELAY_MS = 1000;
const MAX_DELAY_MS = 30_000;

function calculateBackoff(retryCount: number): number {
  const exponential = Math.min(MAX_DELAY_MS, BASE_DELAY_MS * Math.pow(2, retryCount));
  const jitter = Math.random() * 500;
  return exponential + jitter;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * Categorises the failure into one of three actions: retry, conflict, give-up.
 *
 *   - retry  : transient (network down, 5xx, 408 timeout, 429 rate-limit)
 *              — leave in queue, retryCount++.
 *   - conflict (409) : surface to user, never auto-resolve.
 *   - dlq    : permanent (4xx other than 409/408/429) — replaying won't help;
 *              move to DLQ for user inspection.
 */
type FailureAction = 'retry' | 'conflict' | 'dlq';

function categorizeError(
  error: unknown,
): { action: FailureAction; status: number; conflict?: ConflictInfo } {
  if (error instanceof ApiError) {
    if (error.status === 409) {
      const body = (error.body ?? {}) as Record<string, unknown>;
      const serverState = (body['serverState'] ?? body) as Record<string, unknown>;
      const message =
        typeof body['message'] === 'string'
          ? body['message']
          : 'Server has a newer version of this record';
      const diffs: ConflictInfo['diffs'] = [];
      return {
        action: 'conflict',
        status: 409,
        conflict: { diffs, serverState, message, detectedAt: Date.now() },
      };
    }
    if (
      error.status >= 400 &&
      error.status < 500 &&
      error.status !== 408 &&
      error.status !== 429
    ) {
      // 400 / 401 / 403 / 404 / 422 — won't be fixed by retry
      return { action: 'dlq', status: error.status };
    }
    return { action: 'retry', status: error.status };
  }
  return { action: 'retry', status: 0 };
}

async function invoke(event: OfflineEvent): Promise<void> {
  switch (event.type) {
    case 'task_transition': {
      const { taskId, action, data } = event.payload as { taskId: string; action: any; data: any };
      await transitionTask(taskId, action, data, event.idempotencyKey);
      return;
    }
    case 'work_order_create': {
      await createWorkOrder(event.payload, event.idempotencyKey);
      return;
    }
    case 'parts_request': {
      const { taskId, data } = event.payload as { taskId: string; data: any };
      await requestParts(taskId, data, event.idempotencyKey);
      return;
    }
    case 'RecordCalibration': {
      const { CalibrationClient } = await import('../../api/calibration');
      await CalibrationClient.recordCalibration(event.payload, event.idempotencyKey);
      return;
    }
    default: {
      // Unknown type — treat as permanent failure so it surfaces in DLQ
      throw new ApiError(`Unknown offline event type: ${(event as any).type}`, 400, {});
    }
  }
}

type ReplayOutcome = 'synced' | 'conflict' | 'dlq' | 'retry';

async function replayEvent(event: OfflineEvent): Promise<ReplayOutcome> {
  if (event.retryCount > 0) {
    const delay = calculateBackoff(event.retryCount);
    await sleep(delay);
  }

  try {
    await invoke(event);
    await markSynced(event.id);
    return 'synced';
  } catch (error: unknown) {
    const { action, status, conflict } = categorizeError(error);
    const message = error instanceof Error ? error.message : String(error);

    if (action === 'conflict' && conflict) {
      await markConflict(event.id, conflict);
      return 'conflict';
    }
    if (action === 'dlq') {
      await markFailed(event.id, `${status}: ${message}`);
      await moveToDLQ(event.id);
      return 'dlq';
    }
    await markFailed(event.id, `${status}: ${message}`);
    return 'retry';
  }
}

export interface SyncSummary {
  synced: number;
  failed: number;
  conflicts: number;
  dlq: number;
}

export async function syncPendingEvents(): Promise<SyncSummary> {
  const pending = await getPendingEvents();
  const summary: SyncSummary = { synced: 0, failed: 0, conflicts: 0, dlq: 0 };

  for (const event of pending) {
    if (event.retryCount >= MAX_RETRIES) {
      await moveToDLQ(event.id);
      summary.dlq += 1;
      continue;
    }

    const outcome = await replayEvent(event);
    switch (outcome) {
      case 'synced':
        summary.synced += 1;
        break;
      case 'conflict':
        summary.conflicts += 1;
        break;
      case 'dlq':
        summary.dlq += 1;
        break;
      case 'retry':
        summary.failed += 1;
        break;
    }
  }

  await clearSyncedEvents();
  return summary;
}

// ─── auto-sync + reconnect handling ─────────────────────────────────────────

let syncInterval: ReturnType<typeof setInterval> | null = null;
let netInfoUnsubscribe: (() => void) | null = null;

export function startAutoSync(intervalMs: number = 30_000): void {
  if (syncInterval) clearInterval(syncInterval);

  syncInterval = setInterval(async () => {
    const online = await isOnline();
    if (!online) return;
    const pending = await getPendingEvents();
    if (pending.length > 0) {
      await syncPendingEvents();
    }
  }, intervalMs);

  if (netInfoUnsubscribe) netInfoUnsubscribe();
  netInfoUnsubscribe = NetInfo.addEventListener(async (state) => {
    if (state.isConnected && state.isInternetReachable) {
      // Reconnect — drain the queue FIFO.
      await syncPendingEvents();
    }
  });
}

export function stopAutoSync(): void {
  if (syncInterval) {
    clearInterval(syncInterval);
    syncInterval = null;
  }
  if (netInfoUnsubscribe) {
    netInfoUnsubscribe();
    netInfoUnsubscribe = null;
  }
}

export async function isOnline(): Promise<boolean> {
  try {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);

    const { HealthClient } = await import('../../api/work-order');
    await HealthClient.check(controller.signal);
    clearTimeout(timeout);
    return true;
  } catch {
    return false;
  }
}
