import { EdgeEvent, EdgeSyncStatus, JsonObject } from '../../types/domain';

export interface AppendOfflineEventInput {
  tenantId: string;
  deviceId: string;
  userId: string;
  eventType: string;
  payload: JsonObject;
}

export class OfflineEventStore {
  private readonly events: EdgeEvent[] = [];

  append(input: AppendOfflineEventInput): EdgeEvent {
    const event: EdgeEvent = {
      id: createOfflineId(),
      tenantId: input.tenantId,
      deviceId: input.deviceId,
      userId: input.userId,
      eventType: input.eventType,
      payload: input.payload,
      syncStatus: EdgeSyncStatus.Pending,
      version: 1,
      createdAt: new Date(),
    };


    this.events.push(event);
    return event;
  }

  list(): EdgeEvent[] {
    return [...this.events];
  }

  pending(): EdgeEvent[] {
    return this.events.filter((event) => event.syncStatus === EdgeSyncStatus.Pending);
  }

  mark(next: EdgeEvent): void {
    const index = this.events.findIndex((event) => event.id === next.id);
    if (index >= 0) {
      this.events[index] = next;
    }
  }
}

function createOfflineId(): string {
  return `edge_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`;
}
