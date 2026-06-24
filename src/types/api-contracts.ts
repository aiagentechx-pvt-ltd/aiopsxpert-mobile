// Inlined from libs/api-contracts/src/index.ts
// See ./README.md for sync guidance.

import { WorkOrderPriority } from './domain';

export interface AssetCategoryResponse {
  id: string;
  tenantId: string;
  name: string;
  industryType: string;
  criticalityDefault: WorkOrderPriority;
}
