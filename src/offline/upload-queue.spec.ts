import { beforeEach, describe, expect, it, vi } from 'vitest';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  _clearUploadQueue,
  discardUpload,
  enqueueUpload,
  getS3KeyForPlaceholder,
  getUpload,
  listUploads,
  processPendingUploads,
  retryFailed,
} from './upload-queue';

vi.mock('@react-native-async-storage/async-storage', () => {
  let store: Record<string, string> = {};
  return {
    default: {
      getItem: vi.fn(async (k: string) => store[k] ?? null),
      setItem: vi.fn(async (k: string, v: string) => {
        store[k] = v;
      }),
      removeItem: vi.fn(async (k: string) => {
        delete store[k];
      }),
      clear: vi.fn(async () => {
        store = {};
      }),
    },
  };
});

beforeEach(async () => {
  await _clearUploadQueue();
  vi.clearAllMocks();
});

describe('upload-queue', () => {
  it('enqueueUpload returns a placeholder id and persists the item', async () => {
    const id = await enqueueUpload('file:///photos/a.jpg', 'image/jpeg', 'work_order');
    expect(id).toMatch(/^upload_/);
    const item = await getUpload(id);
    expect(item?.status).toBe('pending');
    expect(item?.idempotencyKey).toBeDefined();
  });

  it('dedupes the same (localUri, mimeType) to the same placeholder', async () => {
    const a = await enqueueUpload('file:///photos/x.jpg', 'image/jpeg');
    const b = await enqueueUpload('file:///photos/x.jpg', 'image/jpeg');
    expect(a).toBe(b);
    expect((await listUploads()).length).toBe(1);
  });

  it('processPendingUploads stamps s3Key on success', async () => {
    const id = await enqueueUpload('file:///photos/a.jpg', 'image/jpeg');
    const presign = vi.fn().mockResolvedValue({ uploadUrl: 'https://x', s3Key: 'tenants/t/wo/abc' });
    const put = vi.fn().mockResolvedValue(undefined);
    const completed = await processPendingUploads(presign, put);
    expect(completed).toBe(1);
    expect(await getS3KeyForPlaceholder(id)).toBe('tenants/t/wo/abc');
  });

  it('retries are bounded by MAX_RETRIES and the item ends up failed', async () => {
    const id = await enqueueUpload('file:///photos/b.jpg', 'image/jpeg');
    const presign = vi.fn().mockResolvedValue({ uploadUrl: 'https://x', s3Key: 'k' });
    const put = vi.fn().mockRejectedValue(new Error('network down'));
    for (let i = 0; i < 6; i++) {
      await processPendingUploads(presign, put);
    }
    const item = await getUpload(id);
    expect(item?.status).toBe('failed');
    expect(item?.retryCount).toBeGreaterThanOrEqual(5);
  });

  it('retryFailed resets a failed item back to pending', async () => {
    const id = await enqueueUpload('file:///photos/c.jpg', 'image/jpeg');
    const presign = vi.fn().mockResolvedValue({ uploadUrl: 'https://x', s3Key: 'k' });
    const put = vi.fn().mockRejectedValue(new Error('boom'));
    for (let i = 0; i < 6; i++) await processPendingUploads(presign, put);
    await retryFailed(id);
    const item = await getUpload(id);
    expect(item?.status).toBe('pending');
    expect(item?.retryCount).toBe(0);
  });

  it('survives a restart — items are read back from storage', async () => {
    const id = await enqueueUpload('file:///photos/d.jpg', 'image/jpeg');
    // Simulate process restart: nothing in memory, only AsyncStorage.
    const items = await listUploads();
    expect(items.find((i) => i.id === id)).toBeDefined();
  });

  it('discardUpload removes the item', async () => {
    const id = await enqueueUpload('file:///photos/e.jpg', 'image/jpeg');
    await discardUpload(id);
    expect(await getUpload(id)).toBeUndefined();
  });
});
