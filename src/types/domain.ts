// Inlined from libs/domain/src/interfaces.ts and libs/domain/src/calibration.interfaces.ts
// See ./README.md for sync guidance.

export interface TenantScoped {
  tenantId: string;
}

export type JsonValue =
  | string
  | number
  | boolean
  | null
  | Date
  | JsonValue[]
  | { [key: string]: JsonValue };

export type JsonObject = { [key: string]: JsonValue };

export enum EdgeSyncStatus {
  Pending = 'pending',
  Synced = 'synced',
  Conflict = 'conflict',
  Failed = 'failed'
}

export enum WoTaskStatus {
  Assigned = 'assigned',
  WaitingForParts = 'waiting_for_parts',
  InProgress = 'in_progress',
  Paused = 'paused',
  UnableToFix = 'unable_to_fix',
  Completed = 'completed'
}

export enum WorkOrderPriority {
  Low = 'low',
  Medium = 'medium',
  High = 'high',
  Critical = 'critical'
}

export enum WorkOrderType {
  Maintenance = 'maintenance',
  Breakdown = 'breakdown',
  Qco = 'qco',
  Predictive = 'predictive',
}

export interface EdgeEvent extends TenantScoped {
  id: string;
  deviceId: string;
  userId: string;
  eventType: string;
  payload: JsonObject;
  syncStatus: EdgeSyncStatus;
  version: number;
  createdAt: Date;
  syncedAt?: Date;
  conflictType?: string;
  conflictResolvedBy?: string;
  conflictResolution?: string;
  conflictingEventId?: string;
}

export enum CalibrationResult {
  Pass = 'pass',
  Fail = 'fail',
  Adjusted = 'adjusted',
}

export enum CalibrationIntervalType {
  Days = 'days',
  UsageHours = 'usage_hours',
  CycleCount = 'cycle_count',
}

export enum CalibrationStatus {
  NotApplicable = 'not_applicable',
  Due = 'due',
  Overdue = 'overdue',
  Calibrated = 'calibrated',
}

export interface CalibrationSchedule extends TenantScoped {
  id: string;
  assetId: string;
  componentId?: string;
  intervalType: CalibrationIntervalType;
  intervalValue: number;
  lastCalibrationDate?: Date;
  nextDueDate: Date;
  standardReference: string;
  autoCreateWorkOrder: boolean;
  responsibleRole: string;
  tolerance?: string;
  isActive: boolean;
  version: number;
}

export interface CalibrationRecord extends TenantScoped {
  id: string;
  assetId: string;
  scheduleId?: string;
  workOrderId?: string;
  calibratedBy: string;
  calibratedAt: Date;
  result: CalibrationResult;
  referenceStandard: string;
  measuredValue?: number;
  expectedValue?: number;
  tolerance?: number;
  uncertainty?: number;
  environmentalConditions?: {
    temperature?: number;
    humidity?: number;
    pressure?: number;
  };
  notes?: string;
  certificateId?: string;
}
