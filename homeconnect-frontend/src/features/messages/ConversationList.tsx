import { Building2, User } from 'lucide-react';
import { Link } from 'react-router-dom';
import { timeAgo } from '@/lib/time';
import type { ConversationItem } from '@/types/messaging';

interface Props {
  conversations: ConversationItem[];
  activeId: string | undefined;
  role: 'customer' | 'business';
  currentUserId: string;
}

export function ConversationList({ conversations, activeId, role, currentUserId }: Props) {
  if (conversations.length === 0) {
    return (
      <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-6 text-center text-sm text-slate-600">
        No conversations yet.
        {role === 'customer' ? ' Open a business profile and choose "Send message", or ask a question on a quotation.' : ' Customers who send you a request can be messaged from the request page.'}
      </p>
    );
  }

  return (
    <ul className="divide-y divide-slate-100 overflow-hidden rounded-2xl border border-slate-200 bg-white">
      {conversations.map((conversation) => (
        <li key={conversation.id}>
          <Link
            to={`/${role}/messages/${conversation.id}`}
            className={`flex items-start gap-3 p-3 hover:bg-slate-50 ${conversation.id === activeId ? 'bg-brand-50' : ''}`}
          >
            {conversation.otherLogoUrl ? (
              <img src={conversation.otherLogoUrl} alt="" className="h-10 w-10 shrink-0 rounded-lg object-cover" />
            ) : (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-brand-50 text-brand-600">
                {role === 'customer' ? <Building2 className="h-5 w-5" /> : <User className="h-5 w-5" />}
              </span>
            )}
            <span className="min-w-0 flex-1">
              <span className="flex items-center justify-between gap-2">
                <span className={`truncate text-sm ${conversation.unreadCount > 0 ? 'font-bold' : 'font-medium'} text-slate-900`}>
                  {conversation.otherName}
                </span>
                {conversation.lastMessageAt && <span className="shrink-0 text-[11px] text-slate-400">{timeAgo(conversation.lastMessageAt)}</span>}
              </span>
              <span className="flex items-center justify-between gap-2">
                <span className="truncate text-xs text-slate-600">
                  {conversation.lastSenderId === currentUserId ? 'You: ' : ''}
                  {conversation.lastBody}
                </span>
                {conversation.unreadCount > 0 && (
                  <span className="flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-brand-700 px-1.5 text-[11px] font-bold text-white">
                    {conversation.unreadCount}
                  </span>
                )}
              </span>
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}