import { beforeEach, describe, expect, it, vi } from 'vitest';

const apiFetch = vi.hoisted(() => vi.fn());
vi.mock('./work-order', () => ({ apiFetch }));

import { NotificationClient } from './notification-client';

/**
 * The notification centre reads the signed-in user's unread in-app
 * notifications from the MMS API (GET /notifications) instead of a hardcoded
 * sample list, and marks them read with PUT /notifications/:id/read.
 */
describe('NotificationClient', () => {
  beforeEach(() => vi.clearAllMocks());

  it('lists unread notifications from the API', async () => {
    apiFetch.mockResolvedValue([{ id: 'n1', type: 'assignment', title: 'T', body: 'B', sentAt: '2026-12-17T08:00:00.000Z' }]);

    const items = await NotificationClient.listUnread();

    expect(apiFetch).toHaveBeenCalledWith('/notifications', expect.objectContaining({ method: 'GET' }));
    expect(items).toEqual([{ id: 'n1', type: 'assignment', title: 'T', body: 'B', sentAt: '2026-12-17T08:00:00.000Z' }]);
  });

  it('returns an empty list when the API returns no array', async () => {
    apiFetch.mockResolvedValue(null);

    await expect(NotificationClient.listUnread()).resolves.toEqual([]);
  });

  it('marks one notification read, URL-encoding the id', async () => {
    apiFetch.mockResolvedValue({ success: true });

    await NotificationClient.markRead('a/b');

    expect(apiFetch).toHaveBeenCalledWith('/notifications/a%2Fb/read', expect.objectContaining({ method: 'PUT' }));
  });
});
