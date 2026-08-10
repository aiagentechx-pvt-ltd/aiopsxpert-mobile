# Mobile Type Shadows

These files are **manually inlined copies** of types from the AIOpsXpert backend monorepo
([aiagentechx-pvt-ltd/AIOpsXpert](https://github.com/aiagentechx-pvt-ltd/AIOpsXpert)). They exist
because this app lives in its own repository and cannot resolve that monorepo's TypeScript path
aliases.

| File | Shadows (paths relative to the backend monorepo root) |
|---|---|
| `domain.ts` | `libs/domain/src/interfaces.ts` (subset) + `libs/domain/src/calibration.interfaces.ts` |
| `api-contracts.ts` | `libs/api-contracts/src/index.ts` (subset) |

## Sync rule

If `libs/domain` or `libs/api-contracts` changes in the backend repo in a way that affects
mobile-consumed types, update the corresponding type here too. Mobile uses only what's listed — adding a new type to the libs does not require an update here unless mobile starts importing it.

Mobile-consumed types (as of migration):
- `domain.ts`: `TenantScoped`, `JsonValue`, `JsonObject`, `EdgeSyncStatus`, `WoTaskStatus`, `WorkOrderPriority`, `WorkOrderType`, `EdgeEvent`, `CalibrationResult`, `CalibrationIntervalType`, `CalibrationStatus`, `CalibrationSchedule`, `CalibrationRecord`
- `api-contracts.ts`: `AssetCategoryResponse`

## Future

Generate from OpenAPI Swagger (`apps/api` exposes `/api`) using `openapi-typescript` to eliminate drift.
