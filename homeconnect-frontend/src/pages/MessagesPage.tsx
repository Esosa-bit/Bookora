import { useQuery } from '@tanstack/react-query';
import { Loader2, MessageSquare } from 'lucide-react';
import { useParams } from 'react-router-dom';
import { fetchConversations } from '@/api/messages';
import { getErrorMessage } from '@/api/client';
import { ConversationList } from '@/features/messages/ConversationList';
import { MessageThread } from '@/features/messages/MessageThread';
import { useAuth } from '@/hooks/useAuth';

export function MessagesPage({ role }: { role: 'customer' | 'business' }) {
  const { conversationId } = useParams();
  const { user } = useAuth();
  const { data, isPending, isError, error } = useQuery({ queryKey: ['messages', 'conversations'], queryFn: fetchConversations });

  if (!user) return null;

  return (
    <section className="space-y-4">
      <h1 className="text-2xl font-bold text-brand-900">Messages</h1>

      <div className="grid gap-4 md:grid-cols-[320px_1fr]">
        {/* On a phone, show the list OR the open conversation, never both */}
        <div className={conversationId ? 'hidden md:block' : ''}>
          {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
          {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
          {data && <ConversationList conversations={data} activeId={conversationId} role={role} currentUserId={user.id} />}
        </div>

        <div className={conversationId ? '' : 'hidden md:block'}>
          {conversationId ? (
            <MessageThread key={conversationId} conversationId={conversationId} role={role} currentUserId={user.id} />
          ) : (
            <div className="flex h-64 flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-white text-sm text-slate-500">
              <MessageSquare className="mb-2 h-6 w-6 text-slate-400" />
              Choose a conversation to read it.
            </div>
          )}
        </div>
      </div>
    </section>
  );
}