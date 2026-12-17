/**
 * Which of the technician's assigned tasks can be continued from a scanned
 * asset. A task belongs to an asset either directly (`assetId`) or through its
 * work order (`workOrderAssetIds`, returned by GET /tasks/assigned/:userId).
 * Only tasks still in progress count; completed / unable-to-fix are done.
 */
const OPEN_STATUSES = new Set(['assigned', 'in_progress', 'paused', 'waiting_for_parts']);

export interface AssignedTaskLike {
  id: string;
  status: string;
  assetId?: string;
  workOrderAssetIds?: string[];
  [key: string]: unknown;
}

export function findOpenTasksForAsset<T extends AssignedTaskLike>(tasks: readonly T[], assetId: string): T[] {
  if (!Array.isArray(tasks)) {return [];}
  return tasks.filter(
    (task) =>
      OPEN_STATUSES.has(task.status) &&
      (task.assetId === assetId || (task.workOrderAssetIds ?? []).includes(assetId)),
  );
}
