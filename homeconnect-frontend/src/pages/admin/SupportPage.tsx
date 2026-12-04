import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { fetchTicketAdmin, fetchTickets, replyToTicket, setTicketStatus } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { TextAreaField } from '@/components/TextAreaField';
import { FilterBar, Pagination, useListState } from '@/features/admin/AdminList';

const STATUS_LABELS = { open: 'Open', in_progress: 'In progress', closed: 'Closed' } as const;
const tone = (status: keyof typeof STATUS_LABELS) => (status === 'open' ? 'amber' : status === 'in_progress' ? 'blue' : 'slate');

function TicketDetail({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const { data, isPending, isError, error } = useQuery({ queryKey: ['admin', 'ticket', id], queryFn: () => fetchTicketAdmin(id), retry: false });
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'ticket', id] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'tickets'] });
  };
  const reply = useMutation({
    mutationFn: () => replyToTicket(id, body.trim()),
    onSuccess: () => { toast.success('Reply sent'); setBody(''); refresh(); },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  const status = useMutation({
    mutationFn: (value: string) => setTicketStatus(id, value),
    onSuccess: refresh,
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;
  const { ticket, messages } = data;

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h2 className="font-semibold text-slate-900">{ticket.subject}</h2>
          <p className="text-xs text-slate-500">
            {ticket.contactName} ({ticket.contactEmail}) · {ticket.category} · {ticket.source === 'contact_form' ? 'from the contact form' : 'from the help centre'}
          </p>
        </div>
        <div className="flex gap-1">
          {(['open', 'in_progress', 'closed'] as const).map((value) => (
            <button
              key={value}
              disabled={ticket.status === value || status.isPending}
              onClick={() => status.mutate(value)}
              className={`rounded-full px-3 py-1 text-xs font-medium ${ticket.status === value ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
            >
              {STATUS_LABELS[value]}
            </button>
          ))}
        </div>
      </div>

      <ul className="space-y-2">
        {messages.map((message) => (
          <li key={message.id} className={`rounded-xl p-3 text-sm ${message.authorRole === 'admin' ? 'bg-brand-50' : 'bg-slate-50'}`}>
            <p className="text-xs font-semibold text-slate-700">
              {message.authorName} <span className="font-normal text-slate-500">· {new Date(message.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</span>
            </p>
            <p className="whitespace-pre-line text-slate-800">{message.body}</p>
          </li>
        ))}
      </ul>

      <div className="space-y-2">
        <TextAreaField label="Reply" value={body} maxLength={2000} onChange={(event) => setBody(event.target.value)} />
        <p className="text-xs text-slate-500">
          {ticket.userId ? 'The person will get a notification in the app.' : `This person is a visitor, so your reply will be emailed to ${ticket.contactEmail}.`}
        </p>
        <Button loading={reply.isPending} disabled={!body.trim()} onClick={() => reply.mutate()}>Send reply</Button>
      </div>
    </div>
  );
}

export function AdminSupportPage() {
  const { ticketId } = useParams();
  const navigate = useNavigate();
  const list = useListState();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admin', 'tickets', list.status, list.page],
    queryFn: () => fetchTickets({ status: list.status, page: list.page }),
  });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Customer support</h1>
      <FilterBar key={list.status} q="" status={list.status} placeholder="Filter by status" statuses={[{ value: 'open', label: 'Open' }, { value: 'in_progress', label: 'In progress' }, { value: 'closed', label: 'Closed' }]} onApply={({ status }) => list.apply({ status })} />
      <div className="grid gap-4 lg:grid-cols-[320px_1fr]">
        <div className="space-y-2">
          {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
          {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
          {data?.items.length === 0 && <p className="text-sm text-slate-600">No tickets.</p>}
          <ul className="space-y-2">
            {data?.items.map((ticket) => (
              <li key={ticket.id}>
                <button
                  onClick={() => navigate(`/admin/support/${ticket.id}`)}
                  className={`block w-full rounded-xl border p-3 text-left text-sm ${ticketId === ticket.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white hover:border-brand-300'}`}
                >
                  <span className="flex items-center justify-between gap-2">
                    <span className="truncate font-medium text-slate-900">{ticket.subject}</span>
                    <StatusBadge label={STATUS_LABELS[ticket.status]} tone={tone(ticket.status)} />
                  </span>
                  <span className="text-xs text-slate-500">{ticket.contactName} · {new Date(ticket.updatedAt).toLocaleDateString('en-NG')}</span>
                </button>
              </li>
            ))}
          </ul>
          {data && <Pagination meta={data.meta} onPage={(page) => list.apply({ page })} />}
        </div>
        <div>{ticketId ? <TicketDetail key={ticketId} id={ticketId} /> : <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">Choose a ticket. <Link to="/admin/faqs" className="text-brand-700 underline">Manage FAQs</Link></p>}</div>
      </div>
    </section>
  );
}