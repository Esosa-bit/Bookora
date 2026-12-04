import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { fetchNotifications, markAllNotificationsRead, markNotificationRead } from '@/api/notifications';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { timeAgo } from '@/lib/time';
import type { AppNotification } from '@/types/messaging';

const STEP = 20;

export function NotificationsPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [limit, setLimit] = useState(STEP);

  const { data, isPending, isError, error, isFetching } = useQuery({
    queryKey: ['notifications', 'list', limit],
    queryFn: () => fetchNotifications(limit),
  });

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['notifications'] });
  const markOne = useMutation({ mutationFn: markNotificationRead, onSuccess: refresh });
  const markAll = useMutation({ mutationFn: markAllNotificationsRead, onSuccess: refresh });

  function open(notification: AppNotification) {
    if (!notification.readAt) markOne.mutate(notification.id);
    if (notification.link) navigate(notification.link);
  }

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-900">Notifications</h1>
        {data && data.unreadCount > 0 && (
          <Button variant="secondary" loading={markAll.isPending} onClick={() => markAll.mutate()}>
            Mark all as read ({data.unreadCount})
          </Button>
        )}
      </div>

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.notifications.length === 0 && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          Nothing here yet. Updates about your requests, quotations, bookings and payments will appear here.
        </p>
      )}

      <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {data?.notifications.map((notification) => (
          <li key={notification.id}>
            <button
              type="button"
              onClick={() => open(notification)}
              className={`block w-full px-4 py-3 text-left hover:bg-slate-50 ${notification.readAt ? '' : 'bg-brand-50/60'}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className={`text-sm text-slate-900 ${notification.readAt ? 'font-medium' : 'font-bold'}`}>{notification.title}</p>
                  {notification.body && <p className="text-sm text-slate-600">{notification.body}</p>}
                </div>
                <span className="shrink-0 text-xs text-slate-400">{timeAgo(notification.createdAt)}</span>
              </div>
            </button>
          </li>
        ))}
      </ul>

      {data && data.notifications.length >= limit && (
        <div className="text-center">
          <Button variant="secondary" loading={isFetching} onClick={() => setLimit((value) => value + STEP)}>
            Show older notifications
          </Button>
        </div>
      )}
    </section>
  );
}