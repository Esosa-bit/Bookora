import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import type { ReactNode } from 'react';

// ---- fakes ----

const mocks = vi.hoisted(() => {
  const handlers: Record<string, (...args: unknown[]) => void> = {};

  const socket = {
    on: vi.fn((event: string, handler: (...args: unknown[]) => void) => {
      handlers[event] = handler;
      return socket;
    }),
    removeAllListeners: vi.fn(),
    disconnect: vi.fn(),
    connect: vi.fn(),
  };

  const toast = Object.assign(vi.fn(), {
    error: vi.fn(),
    success: vi.fn(),
    info: vi.fn(),
  });

  return {
    handlers,
    socket,
    io: vi.fn(() => socket),
    toast,
    refreshSession: vi.fn().mockResolvedValue({}),
    navigate: vi.fn(),
  };
});

vi.mock('socket.io-client', () => ({
  io: mocks.io,
}));

vi.mock('sonner', () => ({
  toast: mocks.toast,
}));

vi.mock('@/api/client', () => ({
  getErrorMessage: () => 'Something went wrong',
  getAccessToken: () => 'token',
  refreshSession: mocks.refreshSession,
}));

vi.mock('@/router', () => ({
  router: {
    navigate: mocks.navigate,
  },
}));

vi.mock('@/lib/socketUrl', () => ({
  socketUrl: 'http://localhost:5000',
}));

vi.mock('@/api/messages');
vi.mock('@/api/notifications');

import {
  fetchThread,
  markConversationRead,
  sendMessage,
} from '@/api/messages';

import {
  fetchNotifications,
  fetchUnreadNotifications,
  markAllNotificationsRead,
  markNotificationRead,
} from '@/api/notifications';

import { NotificationBell } from '@/components/NotificationBell';
import {
  AuthContext,
  type AuthContextValue,
} from '@/context/auth-context';

import { RealtimeProvider } from '@/context/RealtimeProvider';

import type { User } from '@/schemas/auth';

import type {
  AppNotification,
  ChatMessage,
} from '@/types/messaging';

import { MessageThread } from './MessageThread';

// ---- helpers ----

const me: User = {
  id: 'me',
  email: 'me@example.com',
  fullName: 'Me',
  phone: '08031234567',
  role: 'customer',
  emailVerified: true,
  createdAt: '',
};

const auth = (user: User | null): AuthContextValue => ({
  user,
  isLoading: false,
  login: vi.fn(),
  signup: vi.fn(),
  logout: vi.fn(),
  reloadUser: vi.fn(),
});

function renderWith(
  ui: ReactNode,
  user: User | null = me,
  route = '/',
) {
  const client = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  const invalidate = vi.spyOn(client, 'invalidateQueries');

  const view = render(
    <QueryClientProvider client={client}>
      <AuthContext.Provider value={auth(user)}>
        <MemoryRouter initialEntries={[route]}>
          {ui}
        </MemoryRouter>
      </AuthContext.Provider>
    </QueryClientProvider>,
  );

  return {
    ...view,
    invalidate,
  };
}

const msg = (
  seq: number,
  senderId: string,
  body: string,
  extra: Partial<ChatMessage> = {},
): ChatMessage => ({
  id: `m${seq}`,
  seq,
  conversationId: 'c1',
  senderId,
  body,
  createdAt: '2030-01-01T10:00:00Z',
  requestId: null,
  requestTitle: null,
  ...extra,
});

const thread = (
  messages: ChatMessage[],
  extra: {
    hasMore?: boolean;
    unreadCount?: number;
  } = {},
) => ({
  conversation: {
    id: 'c1',
    otherName: 'Ade Plumbing',
    otherLogoUrl: null,
    otherBusinessId: 'b1',
  },
  messages,
  hasMore: extra.hasMore ?? false,
  unreadCount: extra.unreadCount ?? 0,
});

const renderThread = (route = '/customer/messages/c1') =>
  renderWith(
    <Routes>
      <Route
        path="/customer/messages/:conversationId"
        element={
          <MessageThread
            conversationId="c1"
            role="customer"
            currentUserId="me"
          />
        }
      />
    </Routes>,
    me,
    route,
  );

beforeEach(() => {
  vi.clearAllMocks();

  for (const key of Object.keys(mocks.handlers)) {
    delete mocks.handlers[key];
  }

  vi.mocked(markConversationRead).mockResolvedValue();

  vi.mocked(sendMessage).mockResolvedValue(
    msg(99, 'me', 'sent'),
  );
});

// ---- MessageThread tests ----

describe('MessageThread', () => {
  it('shows the conversation in order', async () => {
    vi.mocked(fetchThread).mockResolvedValue(
      thread([
        msg(1, 'biz', 'Hello'),
        msg(2, 'me', 'Is Tuesday okay?'),
      ]),
    );

    renderThread();

    const first = await screen.findByText('Hello');
    const second = await screen.findByText('Is Tuesday okay?');

    expect(
      first.compareDocumentPosition(second) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    expect(
      screen.getByRole('link', { name: 'Ade Plumbing' }),
    ).toHaveAttribute('href', '/professionals/b1');
  });

  it('shows message text as plain text, never as HTML', async () => {
    vi.mocked(fetchThread).mockResolvedValue(
      thread([
        msg(1, 'biz', '<img src=x onerror=alert(1)>'),
      ]),
    );

    const { container } = renderThread();

    expect(
      await screen.findByText('<img src=x onerror=alert(1)>'),
    ).toBeInTheDocument();

    expect(container.querySelector('img')).toBeNull();
  });

  it('sends on Enter, and Shift+Enter only adds a new line', async () => {
    vi.mocked(fetchThread).mockResolvedValue(
      thread([msg(1, 'biz', 'Hello')]),
    );

    renderThread();

    const user = userEvent.setup();

    const box = await screen.findByLabelText('Write a message');

    await user.type(
      box,
      'Hello there{Shift>}{Enter}{/Shift}',
    );

    expect(sendMessage).not.toHaveBeenCalled();

    await user.clear(box);

    await user.type(box, 'Hello there{Enter}');

    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith(
        'c1',
        'Hello there',
        undefined,
      );
    });
  });

  it('cannot send an empty message', async () => {
    vi.mocked(fetchThread).mockResolvedValue(thread([]));

    renderThread();

    expect(
      await screen.findByRole('button', { name: 'Send message' }),
    ).toBeDisabled();
  });

  it('links the message to a request when opened from one', async () => {
    vi.mocked(fetchThread).mockResolvedValue(thread([]));

    renderThread('/customer/messages/c1?request=req-1');

    const user = userEvent.setup();

    await user.type(
      await screen.findByLabelText('Write a message'),
      'Can you start sooner?',
    );
    await user.keyboard('{Enter}');

    await waitFor(() => {
      expect(sendMessage).toHaveBeenCalledWith(
        'c1',
        'Can you start sooner?',
        'req-1',
      );
    });
  });

  it('marks the conversation read only when there are unread messages', async () => {
    vi.mocked(fetchThread).mockResolvedValue(
      thread(
        [msg(1, 'biz', 'Hi')],
        { unreadCount: 2 },
      ),
    );

    renderThread();

    await screen.findByText('Hi');

    await waitFor(() => {
      expect(markConversationRead).toHaveBeenCalledWith('c1');
    });
  });

  it('does not mark anything read when there is nothing unread', async () => {
    vi.mocked(fetchThread).mockResolvedValue(
      thread(
        [msg(1, 'biz', 'Hi')],
        { unreadCount: 0 },
      ),
    );

    renderThread();

    await screen.findByText('Hi');

    expect(markConversationRead).not.toHaveBeenCalled();
  });

  it('loads earlier messages and puts them before the newer ones', async () => {
    vi.mocked(fetchThread)
      .mockResolvedValueOnce(
        thread(
          [msg(31, 'biz', 'Newer message')],
          { hasMore: true },
        ),
      )
      .mockResolvedValueOnce(
        thread(
          [msg(30, 'biz', 'Older message')],
          { hasMore: false },
        ),
      );

    renderThread();

    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', {
        name: 'Load earlier messages',
      }),
    );

    await waitFor(() => {
      expect(fetchThread).toHaveBeenLastCalledWith('c1', 31);
    });

    const older = await screen.findByText('Older message');
    const newer = screen.getByText('Newer message');

    expect(
      older.compareDocumentPosition(newer) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();

    expect(
      screen.queryByRole('button', {
        name: 'Load earlier messages',
      }),
    ).not.toBeInTheDocument();
  });

  it('labels a request only once for consecutive messages about it', async () => {
    vi.mocked(fetchThread).mockResolvedValue(
      thread([
        msg(1, 'me', 'First', {
          requestId: 'r1',
          requestTitle: 'Leaking pipe',
        }),
        msg(2, 'biz', 'Second', {
          requestId: 'r1',
          requestTitle: 'Leaking pipe',
        }),
      ]),
    );

    renderThread();

    await screen.findByText('Second');

    expect(
      screen.getAllByText('Re: Leaking pipe'),
    ).toHaveLength(1);
  });
});

// ---- NotificationBell tests ----

describe('NotificationBell', () => {
  const note = (
    id: string,
    title: string,
    readAt: string | null = null,
  ): AppNotification => ({
    id,
    type: 'new_quotation',
    title,
    body: 'Body text',
    link: '/customer/requests/r1',
    readAt,
    createdAt: '2030-01-01T10:00:00Z',
  });

  const renderBell = (user: User | null = me) =>
    renderWith(
      <Routes>
        <Route path="/" element={<NotificationBell />} />

        <Route
          path="/customer/requests/:id"
          element={<p>Request page</p>}
        />

        <Route
          path="/customer/notifications"
          element={<p>All notifications</p>}
        />
      </Routes>,
      user,
    );

  it('shows nothing when logged out', () => {
    const { container } = renderBell(null);

    expect(container).toBeEmptyDOMElement();
  });

  it('shows the unread count on the bell', async () => {
    vi.mocked(fetchUnreadNotifications).mockResolvedValue(3);

    renderBell();

    expect(
      await screen.findByLabelText('Notifications, 3 unread'),
    ).toBeInTheDocument();
  });

  it('opens the list, marks one read and goes to its page when clicked', async () => {
    vi.mocked(fetchUnreadNotifications).mockResolvedValue(1);

    vi.mocked(fetchNotifications).mockResolvedValue({
      notifications: [
        note('n1', 'New quotation from Ade'),
      ],
      unreadCount: 1,
    });

    vi.mocked(markNotificationRead).mockResolvedValue();

    renderBell();

    const user = userEvent.setup();

    await user.click(
      await screen.findByLabelText('Notifications, 1 unread'),
    );

    await user.click(
      await screen.findByText('New quotation from Ade'),
    );

    await waitFor(() => {
      expect(markNotificationRead).toHaveBeenCalledWith();
    });

    expect(
      await screen.findByText('Request page'),
    ).toBeInTheDocument();
  });

  it('does not re-mark a notification that is already read', async () => {
    vi.mocked(fetchUnreadNotifications).mockResolvedValue(0);

    vi.mocked(fetchNotifications).mockResolvedValue({
      notifications: [
        note('n2', 'Old one', '2030-01-01T11:00:00Z'),
      ],
      unreadCount: 0,
    });

    renderBell();

    const user = userEvent.setup();

    await user.click(
      await screen.findByLabelText('Notifications'),
    );

    await user.click(
      await screen.findByText('Old one'),
    );

    expect(markNotificationRead).not.toHaveBeenCalled();
  });

  it('marks everything as read', async () => {
    vi.mocked(fetchUnreadNotifications).mockResolvedValue(2);

    vi.mocked(fetchNotifications).mockResolvedValue({
      notifications: [
        note('n1', 'One'),
        note('n3', 'Two'),
      ],
      unreadCount: 2,
    });

    vi.mocked(markAllNotificationsRead).mockResolvedValue();

    renderBell();

    const user = userEvent.setup();

    await user.click(
      await screen.findByLabelText('Notifications, 2 unread'),
    );

    await user.click(
      await screen.findByRole('button', {
        name: 'Mark all as read',
      }),
    );

    await waitFor(() => {
      expect(markAllNotificationsRead).toHaveBeenCalled();
    });
  });
});

// ---- RealtimeProvider tests ----

describe('RealtimeProvider', () => {
  const renderProvider = (user: User | null) =>
    renderWith(
      <RealtimeProvider>
        <p>app</p>
      </RealtimeProvider>,
      user,
    );

  it('does not connect when nobody is logged in', () => {
    renderProvider(null);

    expect(mocks.io).not.toHaveBeenCalled();
  });

  it('connects once when logged in and disconnects when it goes away', () => {
    const { unmount } = renderProvider(me);

    expect(mocks.io).toHaveBeenCalledTimes(1);

    expect(mocks.io).toHaveBeenCalledWith(
      'http://localhost:5000',
      expect.objectContaining({
        withCredentials: true,
      }),
    );

    unmount();

    expect(mocks.socket.disconnect).toHaveBeenCalled();
  });

  it('shows a toast and refreshes notifications when one arrives', () => {
    const { invalidate } = renderProvider(me);

    mocks.handlers['notification:new']?.({
      id: 'n1',
      title: 'New quotation from Ade',
      body: 'Body',
      link: '/customer/requests/r1',
    });

    expect(mocks.toast).toHaveBeenCalledWith(
      'New quotation from Ade',
      expect.objectContaining({
        description: 'Body',
      }),
    );

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['notifications'],
    });
  });

  it('refreshes messages when one arrives', () => {
    const { invalidate } = renderProvider(me);

    mocks.handlers['message:new']?.({
      id: 'm1',
    });

    expect(invalidate).toHaveBeenCalledWith({
      queryKey: ['messages'],
    });
  });

  it('refreshes the session and reconnects when the server rejects an expired token', async () => {
    renderProvider(me);

    mocks.handlers.connect_error?.(
      new Error('unauthorized'),
    );

    await waitFor(() => {
      expect(mocks.refreshSession).toHaveBeenCalled();
    });

    await waitFor(() => {
      expect(mocks.socket.connect).toHaveBeenCalled();
    });
  });

  it('reconnects with a fresh token when the server ends the connection at token expiry', async () => {
    renderProvider(me);

    mocks.handlers.disconnect?.('io server disconnect');

    await waitFor(() => {
      expect(mocks.refreshSession).toHaveBeenCalled();
    });
  });

  it('does not loop forever on repeated authentication errors', async () => {
    renderProvider(me);

    for (let i = 0; i < 6; i += 1) {
      mocks.handlers.connect_error?.(
        new Error('unauthorized'),
      );
    }

    await waitFor(() => {
      expect(mocks.refreshSession).toHaveBeenCalledTimes(3);
    });
  });
});