import { describe, expect, it, vi, beforeEach } from 'vitest';
import {
  enqueue,
  getQueue,
  getPendingEvents,
  markSynced,
  markFailed,
  clearSyncedEvents,
  markConflict,
  resolveConflict,
  moveToDLQ,
  retryFromDLQ,
  discardFromDLQ,
  getConflicts,
  getDLQ,
  getQueueStats,
  generateIdempotencyKey,
} from './offline-store';
import AsyncStorage from '@react-native-async-storage/async-storage';

vi.mock('@react-native-async-storage/async-storage', () => {
  return {
    default: {
      getItem: vi.fn(),
      setItem: vi.fn(),
    },
  };
});

/**
 * Helper: emulate AsyncStorage by routing reads/writes through an in-memory map.
 * Lets us write multi-step tests that move events between buckets.
 */
function installAsyncStorageStub() {
  const store: Record<string, string> = {};
  (AsyncStorage.getItem as any).mockImplementation(async (key: string) => store[key] ?? null);
  (AsyncStorage.setItem as any).mockImplementation(async (key: string, value: string) => {
    store[key] = value;
  });
  return store;
}

describe('OfflineStore', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('enqueues a new event correctly when queue is empty', async () => {
    (AsyncStorage.getItem as any).mockResolvedValueOnce(null);
    const event = await enqueue('task_transition', { action: 'start' });

    expect(event.type).toBe('task_transition');
    expect(event.syncStatus).toBe('pending');
    expect(AsyncStorage.setItem).toHaveBeenCalled();
    const setItemCall = (AsyncStorage.setItem as any).mock.calls[0];
    expect(setItemCall[0]).toBe('@mms_offline_queue');
    const savedQueue = JSON.parse(setItemCall[1]);
    expect(savedQueue.length).toBe(1);
    expect(savedQueue[0].id).toBe(event.id);
  });

  it('marks an event as synced', async () => {
    const mockQueue = [{ id: 'evt_1', syncStatus: 'pending' }];
    (AsyncStorage.getItem as any).mockResolvedValueOnce(JSON.stringify(mockQueue));

    await markSynced('evt_1');

    const setItemCall = (AsyncStorage.setItem as any).mock.calls[0];
    const savedQueue = JSON.parse(setItemCall[1]);
    expect(savedQueue[0].syncStatus).toBe('synced');
  });

  it('marks an event as failed and increments retry count', async () => {
    const mockQueue = [{ id: 'evt_1', syncStatus: 'pending', retryCount: 0 }];
    (AsyncStorage.getItem as any).mockResolvedValueOnce(JSON.stringify(mockQueue));

    await markFailed('evt_1', 'Network error');

    const setItemCall = (AsyncStorage.setItem as any).mock.calls[0];
    const savedQueue = JSON.parse(setItemCall[1]);
    expect(savedQueue[0].syncStatus).toBe('failed');
    expect(savedQueue[0].retryCount).toBe(1);
    expect(savedQueue[0].lastError).toBe('Network error');
  });

  it('returns only pending and failed events', async () => {
    const mockQueue = [
      { id: '1', syncStatus: 'pending' },
      { id: '2', syncStatus: 'synced' },
      { id: '3', syncStatus: 'failed' },
    ];
    (AsyncStorage.getItem as any).mockResolvedValueOnce(JSON.stringify(mockQueue));

    const pending = await getPendingEvents();
    expect(pending.length).toBe(2);
    expect(pending.map(e => e.id)).toEqual(['1', '3']);
  });

  it('clears synced events', async () => {
    const mockQueue = [
      { id: '1', syncStatus: 'pending' },
      { id: '2', syncStatus: 'synced' },
      { id: '3', syncStatus: 'failed' },
    ];
    (AsyncStorage.getItem as any).mockResolvedValueOnce(JSON.stringify(mockQueue));

    await clearSyncedEvents();

    const setItemCall = (AsyncStorage.setItem as any).mock.calls[0];
    const savedQueue = JSON.parse(setItemCall[1]);
    expect(savedQueue.length).toBe(2);
    expect(savedQueue.map((e: any) => e.id)).toEqual(['1', '3']);
  });

  // ── new behaviour: idempotency keys, conflict bucket, DLQ ────────────────

  it('enqueue assigns a stable UUID-v4-shaped idempotency key', async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { foo: 'bar' });
    expect(event.idempotencyKey).toMatch(
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i,
    );
  });

  it('generateIdempotencyKey produces unique v4 UUIDs', () => {
    const keys = new Set<string>();
    for (let i = 0; i < 50; i += 1) {keys.add(generateIdempotencyKey());}
    expect(keys.size).toBe(50);
  });

  it('markConflict moves the event from pending queue to conflict bucket', async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { action: 'complete' });

    await markConflict(event.id, {
      diffs: [],
      serverState: { status: 'APPROVED', version: 3 },
      message: 'Server is ahead',
      detectedAt: Date.now(),
    });

    const queue = await getQueue();
    expect(queue.find((e) => e.id === event.id)).toBeUndefined();
    const conflicts = await getConflicts();
    expect(conflicts.length).toBe(1);
    expect(conflicts[0].id).toBe(event.id);
    expect(conflicts[0].syncStatus).toBe('conflict');
    expect(conflicts[0].conflict?.serverState).toEqual({ status: 'APPROVED', version: 3 });
  });

  it("resolveConflict('keep_server') discards the local change", async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { action: 'complete' });
    await markConflict(event.id, { diffs: [], detectedAt: Date.now() });

    await resolveConflict(event.id, 'keep_server');

    expect((await getConflicts()).length).toBe(0);
    expect((await getQueue()).length).toBe(0);
  });

  it("resolveConflict('keep_local') re-queues with a fresh idempotency key", async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { action: 'complete' });
    const originalKey = event.idempotencyKey;
    await markConflict(event.id, { diffs: [], detectedAt: Date.now() });

    await resolveConflict(event.id, 'keep_local');

    expect((await getConflicts()).length).toBe(0);
    const queue = await getQueue();
    expect(queue.length).toBe(1);
    expect(queue[0].syncStatus).toBe('pending');
    expect(queue[0].retryCount).toBe(0);
    // Fresh idempotency key — otherwise the server would dedupe on the original key.
    expect(queue[0].idempotencyKey).not.toBe(originalKey);
  });

  it("resolveConflict('merged') accepts a merged payload", async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { action: 'complete', notes: 'old' });
    await markConflict(event.id, { diffs: [], detectedAt: Date.now() });

    await resolveConflict(event.id, 'merged', { action: 'complete', notes: 'merged' });

    const queue = await getQueue();
    expect((queue[0].payload as any).notes).toBe('merged');
  });

  it('moveToDLQ relocates from pending queue to DLQ bucket', async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { action: 'complete' });
    await moveToDLQ(event.id);

    expect((await getQueue()).length).toBe(0);
    const dlq = await getDLQ();
    expect(dlq.length).toBe(1);
    expect(dlq[0].syncStatus).toBe('dlq');
  });

  it('retryFromDLQ moves event back to pending with reset retry counter and fresh key', async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', { action: 'complete' });
    const originalKey = event.idempotencyKey;
    await markFailed(event.id, 'transient');
    await markFailed(event.id, 'transient');
    await moveToDLQ(event.id);

    await retryFromDLQ(event.id);

    expect((await getDLQ()).length).toBe(0);
    const queue = await getQueue();
    expect(queue.length).toBe(1);
    expect(queue[0].syncStatus).toBe('pending');
    expect(queue[0].retryCount).toBe(0);
    expect(queue[0].idempotencyKey).not.toBe(originalKey);
  });

  it('discardFromDLQ permanently removes an event', async () => {
    installAsyncStorageStub();
    const event = await enqueue('task_transition', {});
    await moveToDLQ(event.id);
    await discardFromDLQ(event.id);

    expect((await getDLQ()).length).toBe(0);
    expect((await getQueue()).length).toBe(0);
  });

  it('getQueueStats reports counts across all buckets', async () => {
    installAsyncStorageStub();
    const a = await enqueue('task_transition', {});
    const b = await enqueue('work_order_create', {});
    const c = await enqueue('parts_request', {});

    await markFailed(b.id, 'transient');
    await markConflict(c.id, { diffs: [], detectedAt: Date.now() });
    await moveToDLQ(a.id);

    const stats = await getQueueStats();
    expect(stats.pending).toBe(0);
    expect(stats.failed).toBe(1);
    expect(stats.conflicts).toBe(1);
    expect(stats.dlq).toBe(1);
  });
});
