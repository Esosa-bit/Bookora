import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ArrowLeft, Loader2, Send } from 'lucide-react';
import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { fetchThread, markConversationRead, sendMessage } from '@/api/messages';
import { Button } from '@/components/Button';
import { clockTime } from '@/lib/time';
import type { ChatMessage } from '@/types/messaging';

interface Props {
  conversationId: string;
  role: 'customer' | 'business';
  currentUserId: string;
}

export function MessageThread({ conversationId, role, currentUserId }: Props) {
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const requestContext = params.get('request') ?? undefined;

  const [older, setOlder] = useState<ChatMessage[]>([]);
  const [hasMoreOlder, setHasMoreOlder] = useState<boolean | null>(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [draft, setDraft] = useState('');
  const bottom = useRef<HTMLDivElement>(null);

  const thread = useQuery({
    queryKey: ['messages', 'thread', conversationId],
    queryFn: () => fetchThread(conversationId),
    retry: false,
  });

  // Opening a conversation marks it read. New messages that arrive while it is open are marked too.
  const markRead = useMutation({
    mutationFn: () => markConversationRead(conversationId),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: ['messages'] }),
  });
  const unread = thread.data?.unreadCount ?? 0;
  useEffect(() => {
    if (unread > 0) markRead.mutate();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [unread, conversationId]);

  const send = useMutation({
    mutationFn: (body: string) => sendMessage(conversationId, body, requestContext),
    onSuccess: () => {
      setDraft('');
      void queryClient.invalidateQueries({ queryKey: ['messages'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  // Older pages plus the latest page, de-duplicated and in order.
  const messages = useMemo(() => {
    const bySeq = new Map<number, ChatMessage>();
    for (const message of [...older, ...(thread.data?.messages ?? [])]) bySeq.set(message.seq, message);
    return [...bySeq.values()].sort((a, b) => a.seq - b.seq);
  }, [older, thread.data?.messages]);

  const lastId = messages[messages.length - 1]?.id;
  useEffect(() => {
    bottom.current?.scrollIntoView?.({ block: 'end' });
  }, [lastId]);

  const canLoadOlder = hasMoreOlder ?? thread.data?.hasMore ?? false;

  async function loadOlder() {
    const oldest = messages[0];
    if (!oldest) return;
    setLoadingOlder(true);
    try {
      const page = await fetchThread(conversationId, oldest.seq);
      setOlder((current) => [...page.messages, ...current]);
      setHasMoreOlder(page.hasMore);
    } catch (error) {
      toast.error(getErrorMessage(error));
    } finally {
      setLoadingOlder(false);
    }
  }

  function submit() {
    const body = draft.trim();
    if (body && !send.isPending) send.mutate(body);
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    // Enter sends. Shift + Enter makes a new line.
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      submit();
    }
  }

  if (thread.isPending) return <Loader2 className="m-6 h-5 w-5 animate-spin text-brand-600" />;
  if (thread.isError) return <p className="p-6 text-sm text-red-600">{getErrorMessage(thread.error)}</p>;

  const { conversation } = thread.data;

  return (
    <div className="flex h-[70vh] min-h-[420px] flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white">
      <header className="flex items-center gap-3 border-b border-slate-100 px-4 py-3">
        <Link to={`/${role}/messages`} className="text-slate-500 hover:text-slate-800 md:hidden" aria-label="Back to conversations">
          <ArrowLeft className="h-5 w-5" />
        </Link>
        {conversation.otherBusinessId ? (
          <Link to={`/professionals/${conversation.otherBusinessId}`} className="font-semibold text-brand-900 hover:underline">
            {conversation.otherName}
          </Link>
        ) : (
          <p className="font-semibold text-slate-900">{conversation.otherName}</p>
        )}
      </header>

      <div className="flex-1 space-y-3 overflow-y-auto bg-slate-50 p-4" aria-live="polite">
        {canLoadOlder && (
          <div className="text-center">
            <Button variant="secondary" loading={loadingOlder} onClick={() => void loadOlder()}>
              Load earlier messages
            </Button>
          </div>
        )}
        {messages.length === 0 && <p className="py-10 text-center text-sm text-slate-500">Say hello. Your message will appear here.</p>}

        {messages.map((message, index) => {
          const mine = message.senderId === currentUserId;
          const previous = messages[index - 1];
          const showRequest = message.requestTitle && message.requestId !== previous?.requestId;
          return (
            <div key={message.id} className={`flex flex-col ${mine ? 'items-end' : 'items-start'}`}>
              {showRequest && <p className="mb-1 text-[11px] font-medium text-slate-500">Re: {message.requestTitle}</p>}
              <div className={`max-w-[85%] whitespace-pre-wrap break-words rounded-2xl px-3 py-2 text-sm ${mine ? 'bg-brand-700 text-white' : 'bg-white text-slate-900 shadow-sm'}`}>
                {message.body}
              </div>
              <span className="mt-0.5 text-[10px] text-slate-400">{clockTime(message.createdAt)}</span>
            </div>
          );
        })}
        <div ref={bottom} />
      </div>

      <footer className="border-t border-slate-100 p-3">
        {requestContext && <p className="mb-2 text-xs text-slate-500">Your message will be linked to this request.</p>}
        <div className="flex items-end gap-2">
          <textarea
            value={draft}
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={onKeyDown}
            maxLength={2000}
            rows={2}
            placeholder="Write a message. Press Enter to send"
            aria-label="Write a message"
            className="min-h-[44px] flex-1 resize-none rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:ring-2 focus:ring-brand-500"
          />
          <Button onClick={submit} loading={send.isPending} disabled={!draft.trim()} aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </footer>
    </div>
  );
}