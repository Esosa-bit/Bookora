import { useQuery } from '@tanstack/react-query';
import { fetchUnreadMessages } from '@/api/messages';
import { fetchUnreadNotifications } from '@/api/notifications';

export const useUnreadNotifications = (enabled: boolean) =>
  useQuery({ queryKey: ['notifications', 'unread'], queryFn: fetchUnreadNotifications, enabled, refetchInterval: 60_000 });

export const useUnreadMessages = (enabled: boolean) =>
  useQuery({ queryKey: ['messages', 'unread'], queryFn: fetchUnreadMessages, enabled, refetchInterval: 60_000 });