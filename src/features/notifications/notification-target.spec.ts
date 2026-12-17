import { describe, expect, it } from 'vitest';
import { targetTabForNotification } from './notification-target';

/**
 * Tab names are the menu path without its leading slash (App.tsx
 * buildPermittedScreens). The old mock navigated to 'Tasks' and
 * 'CalibrationTasks', which are not registered, so taps did nothing.
 */
describe('targetTabForNotification', () => {
  const tabs = ['work-orders', 'calibration', 'my-tickets', 'Profile'];

  it.each([
    'assignment', 'reassignment', 'sla_warning', 'sla_breach', 'wo_completed', 'wo_approved', 'pm_due',
  ])('opens work orders for %s', (type) => {
    expect(targetTabForNotification(type, tabs)).toBe('work-orders');
  });

  it('opens calibration for calibration_due', () => {
    expect(targetTabForNotification('calibration_due', tabs)).toBe('calibration');
  });

  it('opens the raiser’s own tickets for request_status', () => {
    expect(targetTabForNotification('request_status', tabs)).toBe('my-tickets');
  });

  it('returns null when the user has no access to the target tab', () => {
    expect(targetTabForNotification('calibration_due', ['work-orders'])).toBeNull();
  });

  it('returns null for types with no mobile screen', () => {
    expect(targetTabForNotification('low_stock', tabs)).toBeNull();
    expect(targetTabForNotification('something_new', tabs)).toBeNull();
  });
});
