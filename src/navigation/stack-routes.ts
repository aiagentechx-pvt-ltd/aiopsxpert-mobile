/**
 * Detail screens pushed on the root stack, above the bottom tabs.
 *
 * Tabs come from the user's IAM menus (ScreenRegistry); everything a tab opens
 * (task execution, parts indent, QR scan, calibration record, ...) is a stack
 * route so it can be reached from any tab and the back gesture returns there.
 * Values are the names screens pass to navigation.navigate(); keep them in
 * sync with existing call sites (stack-routes.spec.ts enforces it).
 */
export const STACK_ROUTES = {
  TaskExecution: 'TaskExecution',
  PartsIndent: 'PartsIndent',
  QrScanner: 'QrScanner',
  RaiseBreakdown: 'RaiseBreakdown',
  RecordCalibration: 'RecordCalibration',
  CalibrationHistory: 'CalibrationHistory',
  ReviewScreen: 'ReviewScreen',
  CheckIn: 'CheckIn',
  ReceiveTransfer: 'ReceiveTransfer',
  ConflictResolution: 'ConflictResolution',
  Settings: 'Settings',
} as const;

export type StackRouteName = keyof typeof STACK_ROUTES;

/** Name of the root stack route that hosts the bottom tabs. */
export const TABS_ROUTE = 'Tabs';

/**
 * Screens without their own back button get the native header (title + back).
 * The rest render their own header and back control.
 */
export const NATIVE_HEADER_TITLES: Partial<Record<StackRouteName, string>> = {
  CalibrationHistory: 'Calibration History',
  ConflictResolution: 'Sync Conflicts',
  Settings: 'Offline Sync',
};
