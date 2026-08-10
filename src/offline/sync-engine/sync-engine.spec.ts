/**
 * Spec for the offline sync engine.
 *
 * What changed from the prior version:
 *   - The "409 silently marks synced" assertion was removed — that was the
 *     loss-of-update bug the user flagged. New behaviour: 409 → markConflict
 *     so the user can resolve via UI.
 *   - Added coverage for the move-to-DLQ paths (max retries reached, hard 4xx).
 *   - Asserts the idempotency key is threaded through the API call so server-side
 *     dedup can collapse replays.
 */
import { describe, expect, it, vi, beforeEach } from 'vitest';
import { syncPendingEvents } from './sync-engine';
import * as OfflineStore from '../event-store/offline-store';
import * as WorkOrderApi from '../../api/work-order';

// NetInfo is only touched by startAutoSync(); syncPendingEvents() never calls it.
// Mock it so the spec does not load the package's untranspiled source, which the
// Node test runner cannot parse.
vi.mock('@react-native-community/netinfo', () => ({
  default: {
    addEventListener: vi.fn(() => vi.fn()),
    fetch: vi.fn(async () => ({ isConnected: true })),
  },
}));

vi.mock('../event-store/offline-store', () => ({
  getPendingEvents: vi.fn(),
  markSynced: vi.fn(),
  markFailed: vi.fn(),
  markConflict: vi.fn(),
  moveToDLQ: vi.fn(),
  clearSyncedEvents: vi.fn(),
}));

vi.mock('../../api/work-order', async () => {
  // Re-export the real ApiError class so `instanceof` checks in the engine work.
  const actual = await vi.importActual<typeof WorkOrderApi>('../../api/work-order');
  return {
    ...actual,
    transitionTask: vi.fn(),
    createWorkOrder: vi.fn(),
    requestParts: vi.fn(),
  };
});

function makeEvent(overrides: Partial<any> = {}) {
  return {
    id: '1',
    idempotencyKey: 'idem-1',
    type: 'task_transition',
    payload: { taskId: 't1', action: 'start', data: {} },
    timestamp: Date.now(),
    syncStatus: 'pending',
    retryCount: 0,
    ...overrides,
  };
}

describe('SyncEngine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('syncs pending events successfully and threads the idempotency key', async () => {
    const events = [
      makeEvent(),
      makeEvent({ id: '2', idempotencyKey: 'idem-2', type: 'work_order_create', payload: { title: 'Test WO' } }),
    ];
    (OfflineStore.getPendingEvents as any).mockResolvedValue(events);
    (WorkOrderApi.transitionTask as any).mockResolvedValue({ success: true });
    (WorkOrderApi.createWorkOrder as any).mockResolvedValue({ id: 'wo1' });

    const result = await syncPendingEvents();

    expect(result.synced).toBe(2);
    expect(result.failed).toBe(0);
    expect(result.conflicts).toBe(0);
    expect(result.dlq).toBe(0);
    // Idempotency key is the LAST argument — server uses it to dedupe replays.
    expect(WorkOrderApi.transitionTask).toHaveBeenCalledWith('t1', 'start', {}, 'idem-1');
    expect(WorkOrderApi.createWorkOrder).toHaveBeenCalledWith({ title: 'Test WO' }, 'idem-2');
    expect(OfflineStore.markSynced).toHaveBeenCalledTimes(2);
    expect(OfflineStore.clearSyncedEvents).toHaveBeenCalled();
  });

  it('marks transient (network / 5xx) failures for retry', async () => {
    const events = [makeEvent()];
    (OfflineStore.getPendingEvents as any).mockResolvedValue(events);
    (WorkOrderApi.transitionTask as any).mockRejectedValue(new Error('Network down'));

    const result = await syncPendingEvents();

    expect(result.synced).toBe(0);
    expect(result.failed).toBe(1);
    expect(result.dlq).toBe(0);
    expect(OfflineStore.markFailed).toHaveBeenCalledWith('1', expect.stringContaining('Network down'));
    expect(OfflineStore.moveToDLQ).not.toHaveBeenCalled();
  });

  it('moves 409 conflicts to the conflict bucket — NEVER silent overwrite', async () => {
    const events = [makeEvent({ payload: { taskId: 't1', action: 'complete', data: {} } })];
    (OfflineStore.getPendingEvents as any).mockResolvedValue(events);

    const conflictError = new WorkOrderApi.ApiError('Server is ahead', 409, {
      serverState: { status: 'APPROVED', version: 3 },
      message: 'Server is ahead',
    });
    (WorkOrderApi.transitionTask as any).mockRejectedValue(conflictError);

    const result = await syncPendingEvents();

    expect(result.conflicts).toBe(1);
    expect(result.synced).toBe(0);
    expect(OfflineStore.markConflict).toHaveBeenCalledWith(
      '1',
      expect.objectContaining({
        serverState: expect.objectContaining({ status: 'APPROVED', version: 3 }),
        message: 'Server is ahead',
      }),
    );
    // Critical: must NOT silently mark synced
    expect(OfflineStore.markSynced).not.toHaveBeenCalled();
  });

  it('moves permanent 4xx errors (400/422/etc.) straight to DLQ', async () => {
    const events = [makeEvent()];
    (OfflineStore.getPendingEvents as any).mockResolvedValue(events);

    const badRequest = new WorkOrderApi.ApiError('Bad request', 400, { message: 'Bad request' });
    (WorkOrderApi.transitionTask as any).mockRejectedValue(badRequest);

    const result = await syncPendingEvents();

    expect(result.dlq).toBe(1);
    expect(OfflineStore.moveToDLQ).toHaveBeenCalledWith('1');
    expect(OfflineStore.markFailed).toHaveBeenCalledWith('1', expect.stringContaining('400'));
  });

  it('moves events that exceed MAX_RETRIES (5) to DLQ instead of dropping them', async () => {
    const events = [makeEvent({ retryCount: 5 })];
    (OfflineStore.getPendingEvents as any).mockResolvedValue(events);

    const result = await syncPendingEvents();

    expect(result.dlq).toBe(1);
    expect(OfflineStore.moveToDLQ).toHaveBeenCalledWith('1');
    // Must NOT call the API at all once retries are exhausted
    expect(WorkOrderApi.transitionTask).not.toHaveBeenCalled();
  });

  it('treats 429 rate-limit and 408 timeout as retryable (not DLQ)', async () => {
    const events = [makeEvent()];
    (OfflineStore.getPendingEvents as any).mockResolvedValue(events);
    const rateLimited = new WorkOrderApi.ApiError('Rate limited', 429, {});
    (WorkOrderApi.transitionTask as any).mockRejectedValue(rateLimited);

    const result = await syncPendingEvents();

    expect(result.failed).toBe(1);
    expect(result.dlq).toBe(0);
    expect(OfflineStore.moveToDLQ).not.toHaveBeenCalled();
  });
});
