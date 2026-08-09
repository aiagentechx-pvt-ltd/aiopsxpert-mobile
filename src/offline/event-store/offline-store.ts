import AsyncStorage from '@react-native-async-storage/async-storage';

/**
 * Persistent offline queue for mutations that need to reach the server.
 *
 * Storage layout (one AsyncStorage key per status bucket so we don't rewrite the
 * whole queue on every status change — cheap on Hermes but adds up at scale):
 *
 *   @mms_offline_queue       pending + in-flight mutations
 *   @mms_offline_conflicts   server returned 409, awaiting user resolution
 *   @mms_offline_dlq         exhausted retries — visible to user, manual retry/discard
 *
 * Every event carries an `idempotencyKey` (UUID v4). The mobile API client passes
 * it as `X-Idempotency-Key`; the server uses it to dedupe replays after flaky
 * network. The event `id` is for local bookkeeping; the idempotency key is for the
 * server. They happen to be the same value today but are kept separate so we can
 * change the local id format later without breaking server-side dedup.
 */

const QUEUE_KEY = '@mms_offline_queue';
const CONFLICT_KEY = '@mms_offline_conflicts';
const DLQ_KEY = '@mms_offline_dlq';

export type OfflineEventType =
  | 'task_transition'
  | 'work_order_create'
  | 'parts_request'
  | 'RecordCalibration';

export type OfflineSyncStatus = 'pending' | 'synced' | 'failed' | 'conflict' | 'dlq';

/**
 * Conflict envelope shown to the user when the server returns 409 with the
 * canonical server-side state. Filled in by the sync engine; consumed by the
 * conflict-resolution UI.
 */
export interface ConflictInfo {
  /** Field-level differences when the server can compute them; otherwise empty. */
  diffs: Array<{ field: string; localValue: unknown; serverValue: unknown }>;
  /** Raw server response body for advanced inspection. */
  serverState?: Record<string, unknown>;
  /** Human-readable hint from the server. */
  message?: string;
  detectedAt: number;
}

export interface OfflineEvent {
  /** Local UUID-ish id — also persisted across app restarts. */
  id: string;
  /**
   * Server-facing idempotency key. UUID v4. Sent as `X-Idempotency-Key` so the
   * server can dedupe replays. Stable for the lifetime of the event (across
   * retries) so duplicates collapse to one row server-side.
   */
  idempotencyKey: string;
  type: OfflineEventType;
  payload: unknown;
  timestamp: number;
  syncStatus: OfflineSyncStatus;
  retryCount: number;
  lastAttemptAt?: number;
  lastError?: string;
  /** Populated when syncStatus === 'conflict'. */
  conflict?: ConflictInfo;
}

// ─── id + key generation ────────────────────────────────────────────────────

function generateLocalId(): string {
  return `offline_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`;
}

/**
 * RFC 4122 v4 UUID using crypto-quality randomness when available, falling back
 * to Math.random for Hermes engines without the crypto module. The fallback is
 * not cryptographically secure but is more than sufficient for collision-resistance
 * at our event volumes.
 */
export function generateIdempotencyKey(): string {
  const g: any = globalThis as any;
  if (g.crypto?.randomUUID) {
    return g.crypto.randomUUID();
  }
  // Fallback: synthesize v4
  const bytes = new Uint8Array(16);
  for (let i = 0; i < 16; i++) {
    bytes[i] = Math.floor(Math.random() * 256);
  }
  bytes[6] = (bytes[6] & 0x0f) | 0x40; // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80; // variant 10
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20, 32)}`;
}

// ─── low-level storage helpers ──────────────────────────────────────────────

async function readBucket(key: string): Promise<OfflineEvent[]> {
  const raw = await AsyncStorage.getItem(key);
  if (!raw) {return [];}
  try {
    return JSON.parse(raw) as OfflineEvent[];
  } catch {
    return [];
  }
}

async function writeBucket(key: string, events: OfflineEvent[]): Promise<void> {
  await AsyncStorage.setItem(key, JSON.stringify(events));
}

// ─── pending queue ──────────────────────────────────────────────────────────

export async function getQueue(): Promise<OfflineEvent[]> {
  return readBucket(QUEUE_KEY);
}

export async function saveQueue(queue: OfflineEvent[]): Promise<void> {
  return writeBucket(QUEUE_KEY, queue);
}

export async function enqueue(type: OfflineEventType, payload: unknown): Promise<OfflineEvent> {
  const event: OfflineEvent = {
    id: generateLocalId(),
    idempotencyKey: generateIdempotencyKey(),
    type,
    payload,
    timestamp: Date.now(),
    syncStatus: 'pending',
    retryCount: 0,
  };
  const queue = await getQueue();
  queue.push(event);
  await saveQueue(queue);
  return event;
}

export async function markSynced(eventId: string): Promise<void> {
  const queue = await getQueue();
  await saveQueue(queue.map((e) => (e.id === eventId ? { ...e, syncStatus: 'synced' as const } : e)));
}

export async function markFailed(eventId: string, error: string): Promise<void> {
  const queue = await getQueue();
  await saveQueue(
    queue.map((e) =>
      e.id === eventId
        ? {
            ...e,
            syncStatus: 'failed' as const,
            retryCount: e.retryCount + 1,
            lastAttemptAt: Date.now(),
            lastError: error,
          }
        : e,
    ),
  );
}

export async function getPendingEvents(): Promise<OfflineEvent[]> {
  const queue = await getQueue();
  return queue.filter((e) => e.syncStatus === 'pending' || e.syncStatus === 'failed');
}

export async function clearSyncedEvents(): Promise<void> {
  const queue = await getQueue();
  await saveQueue(queue.filter((e) => e.syncStatus !== 'synced'));
}

// ─── conflict bucket ────────────────────────────────────────────────────────

/**
 * Move an event from the pending queue to the conflict bucket. Called by the sync
 * engine when the server returns 409. The event STAYS in the conflict bucket until
 * the user explicitly resolves it via the conflict-resolution UI — no automatic
 * retry, no silent overwrite.
 */
export async function markConflict(eventId: string, conflict: ConflictInfo): Promise<void> {
  const queue = await getQueue();
  const event = queue.find((e) => e.id === eventId);
  if (!event) {return;}
  const updated = { ...event, syncStatus: 'conflict' as const, conflict };
  await saveQueue(queue.filter((e) => e.id !== eventId));
  const conflicts = await readBucket(CONFLICT_KEY);
  conflicts.push(updated);
  await writeBucket(CONFLICT_KEY, conflicts);
}

export async function getConflicts(): Promise<OfflineEvent[]> {
  return readBucket(CONFLICT_KEY);
}

/**
 * User resolved the conflict. Three resolution modes:
 *   - 'keep_local'   → put back in the pending queue with a fresh idempotency key
 *                      so the server treats it as a new write (the original write
 *                      had been deduped on the conflicting key).
 *   - 'keep_server'  → discard the local change; server state already wins.
 *   - 'merged'       → user produced a merged payload; replays with fresh idem key.
 */
export type ConflictResolution = 'keep_local' | 'keep_server' | 'merged';

export async function resolveConflict(
  eventId: string,
  resolution: ConflictResolution,
  mergedPayload?: unknown,
): Promise<void> {
  const conflicts = await readBucket(CONFLICT_KEY);
  const event = conflicts.find((e) => e.id === eventId);
  if (!event) {return;}
  await writeBucket(CONFLICT_KEY, conflicts.filter((e) => e.id !== eventId));

  if (resolution === 'keep_server') {return;} // simply discard

  const queue = await getQueue();
  queue.push({
    ...event,
    idempotencyKey: generateIdempotencyKey(), // fresh key so server doesn't dedupe
    syncStatus: 'pending',
    retryCount: 0,
    lastError: undefined,
    conflict: undefined,
    payload: resolution === 'merged' && mergedPayload !== undefined ? mergedPayload : event.payload,
  });
  await saveQueue(queue);
}

// ─── DLQ bucket ─────────────────────────────────────────────────────────────

/**
 * Move an event from the pending queue to the DLQ. Called by the sync engine when
 * an event has exhausted its retries. The DLQ is visible to the user — they can
 * inspect, retry, or discard. Never silently dropped.
 */
export async function moveToDLQ(eventId: string): Promise<void> {
  const queue = await getQueue();
  const event = queue.find((e) => e.id === eventId);
  if (!event) {return;}
  await saveQueue(queue.filter((e) => e.id !== eventId));
  const dlq = await readBucket(DLQ_KEY);
  dlq.push({ ...event, syncStatus: 'dlq' });
  await writeBucket(DLQ_KEY, dlq);
}

export async function getDLQ(): Promise<OfflineEvent[]> {
  return readBucket(DLQ_KEY);
}

/**
 * Retry a DLQ item by moving it back to the pending queue with reset counters and
 * a fresh idempotency key (the previous one may have side-effected server state
 * partially before failing).
 */
export async function retryFromDLQ(eventId: string): Promise<void> {
  const dlq = await readBucket(DLQ_KEY);
  const event = dlq.find((e) => e.id === eventId);
  if (!event) {return;}
  await writeBucket(DLQ_KEY, dlq.filter((e) => e.id !== eventId));
  const queue = await getQueue();
  queue.push({
    ...event,
    idempotencyKey: generateIdempotencyKey(),
    syncStatus: 'pending',
    retryCount: 0,
    lastError: undefined,
  });
  await saveQueue(queue);
}

export async function discardFromDLQ(eventId: string): Promise<void> {
  const dlq = await readBucket(DLQ_KEY);
  await writeBucket(DLQ_KEY, dlq.filter((e) => e.id !== eventId));
}

// ─── observability ──────────────────────────────────────────────────────────

/**
 * Aggregate counts for the badge in the app shell — drives the visible indicator
 * that "you have N items waiting to sync, M conflicts, K in DLQ".
 */
export async function getQueueStats(): Promise<{
  pending: number;
  failed: number;
  conflicts: number;
  dlq: number;
}> {
  const [queue, conflicts, dlq] = await Promise.all([
    getQueue(),
    readBucket(CONFLICT_KEY),
    readBucket(DLQ_KEY),
  ]);
  return {
    pending: queue.filter((e) => e.syncStatus === 'pending').length,
    failed: queue.filter((e) => e.syncStatus === 'failed').length,
    conflicts: conflicts.length,
    dlq: dlq.length,
  };
}
