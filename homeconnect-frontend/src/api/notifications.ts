import { apiClient } from './client';
import type { AppNotification } from '@/types/messaging';

export async function fetchNotifications(limit: number): Promise<{ notifications: AppNotification[]; unreadCount: number }> {
  const response = await apiClient.get('/notifications', { params: { limit } });
  return response.data.data as { notifications: AppNotification[]; unreadCount: number };
}

export async function fetchUnreadNotifications(): Promise<number> {
  return (await apiClient.get('/notifications/unread-count')).data.data.unread as number;
}

export async function markNotificationRead(id: string): Promise<void> {
  await apiClient.post(`/notifications/${id}/read`);
}

export async function markAllNotificationsRead(): Promise<void> {
  await apiClient.post('/notifications/read-all');
}