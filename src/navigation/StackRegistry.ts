import type { ComponentType } from 'react';
import { TaskExecutionScreen } from '../features/work-order/TaskExecutionScreen';
import { PartsIndentScreen } from '../features/work-order/PartsIndentScreen';
import { QrScannerScreen } from '../features/qr/QrScannerScreen';
import { RaiseBreakdownScreen } from '../features/work-order/RaiseBreakdownScreen';
import { CalibrationRecordScreen } from '../features/calibration/CalibrationRecordScreen';
import { CalibrationHistoryScreen } from '../features/calibration/CalibrationHistoryScreen';
import { ReviewScreen } from '../features/work-order/ReviewScreen';
import CheckInScreen from '../features/field-service/CheckInScreen';
import { ReceiveTransferScreen } from '../features/asset-transfer/ReceiveTransferScreen';
import { ConflictResolutionScreen } from '../features/sync/ConflictResolutionScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { StackRouteName } from './stack-routes';

/**
 * Component for every stack route. Typed as a complete Record so adding a
 * route name without registering its screen is a compile error.
 */
export const StackRegistry: Record<StackRouteName, ComponentType<any>> = {
  TaskExecution: TaskExecutionScreen,
  PartsIndent: PartsIndentScreen,
  QrScanner: QrScannerScreen,
  RaiseBreakdown: RaiseBreakdownScreen,
  RecordCalibration: CalibrationRecordScreen,
  CalibrationHistory: CalibrationHistoryScreen,
  ReviewScreen: ReviewScreen,
  CheckIn: CheckInScreen,
  ReceiveTransfer: ReceiveTransferScreen,
  ConflictResolution: ConflictResolutionScreen,
  Settings: SettingsScreen,
};
