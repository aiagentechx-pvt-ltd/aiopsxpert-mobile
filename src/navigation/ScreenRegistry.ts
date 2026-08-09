import { WorkOrderListScreen } from '../features/work-order/WorkOrderListScreen';
import { RaiseBreakdownScreen } from '../features/work-order/RaiseBreakdownScreen';
import { MyRaisedTicketsScreen } from '../features/work-order/MyRaisedTicketsScreen';
import { ReassignScreen } from '../features/work-order/ReassignScreen';
import { CalibrationListScreen } from '../features/calibration/CalibrationListScreen';
import { QuickApprovalsScreen } from '../features/approvals/QuickApprovalsScreen';
import { SummaryReportsScreen } from '../features/reports/SummaryReportsScreen';
import { NotificationsListScreen } from '../features/notifications/NotificationsListScreen';

import { ROUTES } from '../constants/routes';

export const ScreenRegistry: Record<string, any> = {
  [ROUTES.WORK_ORDERS]: WorkOrderListScreen,
  [ROUTES.REPORT_BREAKDOWN]: RaiseBreakdownScreen,
  [ROUTES.MY_TICKETS]: MyRaisedTicketsScreen,
  [ROUTES.REASSIGN]: ReassignScreen,
  [ROUTES.CALIBRATION]: CalibrationListScreen,
  [ROUTES.APPROVALS]: QuickApprovalsScreen,
  [ROUTES.REPORTS]: SummaryReportsScreen,
  [ROUTES.NOTIFICATIONS]: NotificationsListScreen,
};
