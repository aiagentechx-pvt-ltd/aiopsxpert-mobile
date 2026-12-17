import { ROUTES } from '../../constants/routes';

/**
 * Which tab a notification opens when tapped.
 *
 * Tab names are the IAM menu path without its leading slash (App.tsx
 * buildPermittedScreens), so a target only works if the user's menus include
 * it. Types are the API's NotificationType values (libs/domain).
 */
const tabName = (path: string) => path.replace(/^\//, '');

const TARGET_BY_TYPE: Record<string, string> = {
  assignment: tabName(ROUTES.WORK_ORDERS),
  reassignment: tabName(ROUTES.WORK_ORDERS),
  sla_warning: tabName(ROUTES.WORK_ORDERS),
  sla_breach: tabName(ROUTES.WORK_ORDERS),
  wo_completed: tabName(ROUTES.WORK_ORDERS),
  wo_approved: tabName(ROUTES.WORK_ORDERS),
  pm_due: tabName(ROUTES.WORK_ORDERS),
  calibration_due: tabName(ROUTES.CALIBRATION),
  request_status: tabName(ROUTES.MY_TICKETS),
};

/** Returns the tab to open, or null if there is none or the user cannot see it. */
export function targetTabForNotification(type: string, availableTabs: readonly string[]): string | null {
  const target = TARGET_BY_TYPE[type];
  return target && availableTabs.includes(target) ? target : null;
}
