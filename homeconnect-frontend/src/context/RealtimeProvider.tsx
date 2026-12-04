import { useQueryClient } from '@tanstack/react-query';
import { useEffect, type ReactNode } from 'react';
import { io } from 'socket.io-client';
import { toast } from 'sonner';
import { getAccessToken, refreshSession } from '@/api/client';
import { useAuth } from '@/hooks/useAuth';
import { socketUrl } from '@/lib/socketUrl';
import { router } from '@/router';
import type { AppNotification } from '@/types/messaging';

export function RealtimeProvider({ children }: { children: ReactNode }) {
  const { user } = useAuth();
  const queryClient = useQueryClient();
  const userId = user?.id;

  useEffect(() => {
    if (!userId) return;

    const socket = io(socketUrl, {
      // Evaluated on every (re)connection, so a refreshed token is picked up automatically.
      auth: (callback) => callback({ token: getAccessToken() }),
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    let retries = 0;
    const reconnectWithFreshToken = () => {
      void refreshSession()
        .then(() => socket.connect())
        .catch(() => undefined); // not logged in any more: the auth layer handles that
    };

    socket.on('connect', () => {
      retries = 0;
      // Catch up on anything missed while offline.
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
    });

    socket.on('connect_error', (error) => {
      if (error.message === 'unauthorized' && retries < 3) {
        retries += 1;
        reconnectWithFreshToken();
      }
    });

    // The server ends the connection when the access token expires.
    socket.on('disconnect', (reason) => {
      if (reason === 'io server disconnect') reconnectWithFreshToken();
    });

    socket.on('notification:new', (notification: AppNotification) => {
      void queryClient.invalidateQueries({ queryKey: ['notifications'] });
      const link = notification.link;
      toast(notification.title, {
        ...(notification.body ? { description: notification.body } : {}),
        ...(link ? { action: { label: 'Open', onClick: () => void router.navigate(link) } } : {}),
      });
    });

    socket.on('message:new', () => {
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
    });

    return () => {
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [userId, queryClient]);

  return <>{children}</>;
}