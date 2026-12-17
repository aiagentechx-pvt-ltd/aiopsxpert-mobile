import { describe, expect, it } from 'vitest';
import { findOpenTasksForAsset } from './open-task-for-asset';

/**
 * QR "Start Work": after scanning an asset, the technician continues one of
 * their OWN open tasks on that asset. The API marks a task's asset either on
 * the task (assetId) or through its work order (workOrderAssetIds).
 */
describe('findOpenTasksForAsset', () => {
  const tasks = [
    { id: 't-direct', status: 'assigned', assetId: 'asset-1' },
    { id: 't-via-wo', status: 'in_progress', workOrderAssetIds: ['asset-9', 'asset-1'] },
    { id: 't-paused', status: 'paused', assetId: 'asset-1' },
    { id: 't-parts', status: 'waiting_for_parts', assetId: 'asset-1' },
    { id: 't-done', status: 'completed', assetId: 'asset-1' },
    { id: 't-unable', status: 'unable_to_fix', assetId: 'asset-1' },
    { id: 't-other', status: 'assigned', assetId: 'asset-2' },
  ];

  it('returns only open tasks on the scanned asset, matched on the task or its work order', () => {
    expect(findOpenTasksForAsset(tasks, 'asset-1').map((t) => t.id)).toEqual([
      't-direct', 't-via-wo', 't-paused', 't-parts',
    ]);
  });

  it('returns nothing when the technician has no open task on that asset', () => {
    expect(findOpenTasksForAsset(tasks, 'asset-404')).toEqual([]);
  });

  it('tolerates an API response that is not a list', () => {
    expect(findOpenTasksForAsset(null as never, 'asset-1')).toEqual([]);
  });
});
