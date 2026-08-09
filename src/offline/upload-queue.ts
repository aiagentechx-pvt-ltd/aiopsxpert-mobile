/**
 * Attachment-first upload queue.
 *
 * Photos uploaded by field techs go to S3 via presigned URL FIRST, then the
 * dependent mutation (WO create, inspection, calibration) references the
 * returned S3 key. If S3 succeeds but the mutation fails, we retry only the
 * mutation — never re-upload. If the upload fails, the mutation stays in
 * the offline queue and the user sees a visible failure on the upload row.
 *
 * Storage: a fourth AsyncStorage bucket (`@mms_offline_uploads`) keyed
 * separately from event-store so a corrupt upload doesn't blow away the
 * mutation queue.
 *
 * Placeholders: `enqueueUpload` returns a local placeholder ID
 * (`upload_<uuid>`). Mutations carrying that placeholder in their payload
 * are held in the sync engine until `getS3KeyForPlaceholder` returns a
 * non-null s3Key.
 */

import AsyncStorage from '@react-native-async-storage/async-storage';
import { generateIdempotencyKey } from './event-store/offline-store';

const UPLOAD_KEY = '@mms_offline_uploads';

export type UploadStatus = 'pending' | 'uploading' | 'done' | 'failed';

export interface UploadItem {
  id: string;
  localUri: string;
  mimeType: string;
  scope: 'work_order' | 'inspection' | 'calibration' | 'incident' | 'misc';
  status: UploadStatus;
  retryCount: number;
  s3Key?: string;
  idempotencyKey: string;
  lastError?: string;
  createdAt: number;
}

const MAX_RETRIES = 5;

export type PresignFn = (mimeType: string, scope: UploadItem['scope']) => Promise<{ uploadUrl: string; s3Key: string }>;
export type PutFn = (uploadUrl: string, localUri: string, mimeType: string) => Promise<void>;

async function readQueue(): Promise<UploadItem[]> {
  const raw = await AsyncStorage.getItem(UPLOAD_KEY);
  if (!raw) {return [];}
  try {
    return JSON.parse(raw) as UploadItem[];
  } catch {
    return [];
  }
}

async function writeQueue(items: UploadItem[]): Promise<void> {
  await AsyncStorage.setItem(UPLOAD_KEY, JSON.stringify(items));
}

/**
 * Enqueue a file for upload. Dedupes on (localUri, mimeType) — re-enqueuing
 * the same file returns the existing placeholder id, so a flaky photo picker
 * doesn't accidentally double-upload.
 */
export async function enqueueUpload(
  localUri: string,
  mimeType: string,
  scope: UploadItem['scope'] = 'misc',
): Promise<string> {
  const queue = await readQueue();
  const existing = queue.find((u) => u.localUri === localUri && u.mimeType === mimeType && u.status !== 'failed');
  if (existing) {return existing.id;}

  const item: UploadItem = {
    id: `upload_${generateIdempotencyKey()}`,
    localUri,
    mimeType,
    scope,
    status: 'pending',
    retryCount: 0,
    idempotencyKey: generateIdempotencyKey(),
    createdAt: Date.now(),
  };
  queue.push(item);
  await writeQueue(queue);
  return item.id;
}

export async function getUpload(placeholderId: string): Promise<UploadItem | undefined> {
  const queue = await readQueue();
  return queue.find((u) => u.id === placeholderId);
}

export async function getS3KeyForPlaceholder(placeholderId: string): Promise<string | null> {
  const item = await getUpload(placeholderId);
  return item?.s3Key ?? null;
}

export async function listUploads(): Promise<UploadItem[]> {
  return readQueue();
}

/**
 * Process every pending upload in FIFO order. Returns the number of items
 * that completed in this pass. Failed items above MAX_RETRIES move to the
 * `failed` status and stay visible to the user — never silently dropped.
 */
export async function processPendingUploads(presign: PresignFn, put: PutFn): Promise<number> {
  const queue = await readQueue();
  let completed = 0;
  let mutated = false;

  for (let i = 0; i < queue.length; i++) {
    const item = queue[i];
    if (item.status === 'done' || item.status === 'failed') {continue;}
    try {
      item.status = 'uploading';
      mutated = true;
      await writeQueue(queue);

      const { uploadUrl, s3Key } = await presign(item.mimeType, item.scope);
      await put(uploadUrl, item.localUri, item.mimeType);

      item.status = 'done';
      item.s3Key = s3Key;
      item.lastError = undefined;
      completed++;
    } catch (err) {
      item.retryCount++;
      item.lastError = err instanceof Error ? err.message : String(err);
      if (item.retryCount >= MAX_RETRIES) {
        item.status = 'failed';
      } else {
        item.status = 'pending';
      }
      mutated = true;
    }
  }

  if (mutated) {await writeQueue(queue);}
  return completed;
}

export async function retryFailed(placeholderId: string): Promise<void> {
  const queue = await readQueue();
  const item = queue.find((u) => u.id === placeholderId);
  if (!item) {return;}
  item.status = 'pending';
  item.retryCount = 0;
  item.lastError = undefined;
  await writeQueue(queue);
}

export async function discardUpload(placeholderId: string): Promise<void> {
  const queue = await readQueue();
  await writeQueue(queue.filter((u) => u.id !== placeholderId));
}

/** Test helper — never call from app code. */
export async function _clearUploadQueue(): Promise<void> {
  await AsyncStorage.removeItem(UPLOAD_KEY);
}
