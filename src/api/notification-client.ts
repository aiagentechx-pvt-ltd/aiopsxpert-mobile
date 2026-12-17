import { apiFetch } from './work-order';

/**
 * In-app notifications for the signed-in user, from the MMS API.
 *
 * GET  /notifications           unread notifications for the token's user + tenant
 * PUT  /notifications/:id/read  mark one notification read
 *
 * Tenant and user come from the JWT on the server; nothing is passed here.
 */
export interface InAppNotification {
  id: string;
  type: string;
  title: string;
  body: string;
  sentAt?: string;
  data?: Record<string, unknown>;
}

export class NotificationClient {
  public static readonly BASE_PATH = 'notifications';

  static async listUnread(): Promise<InAppNotification[]> {
    const result = await apiFetch(`/${this.BASE_PATH}`, { method: 'GET' });
    return Array.isArray(result) ? (result as InAppNotification[]) : [];
  }

  static async markRead(id: string): Promise<void> {
    await apiFetch(`/${this.BASE_PATH}/${encodeURIComponent(id)}/read`, { method: 'PUT' });
  }
}
