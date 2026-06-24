import { WoTaskStatus } from '../../types/domain';

export type QrTaskAction = 'start' | 'complete' | 'view';

export function getQrAction(status: WoTaskStatus): QrTaskAction {
  if (status === WoTaskStatus.Assigned) {
    return 'start';
  }

  if (status === WoTaskStatus.InProgress) {
    return 'complete';
  }

  return 'view';
}
