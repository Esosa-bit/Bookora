import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { createTicket, fetchMyTicket, fetchMyTickets, replyToMyTicket } from '@/api/support';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { StatusBadge } from '@/components/StatusBadge';
import { TextAreaField } from '@/components/TextAreaField';
import { ticketFormSchema, type TicketFormValues } from '@/schemas/admin';

const STATUS = { open: 'Open', in_progress: 'In progress', closed: 'Closed' } as const;

function Thread({ id }: { id: string }) {
  const queryClient = useQueryClient();
  const [body, setBody] = useState('');
  const { data, isPending, isError, error } = useQuery({ queryKey: ['support', 'ticket', id], queryFn: () => fetchMyTicket(id), retry: false });
  const reply = useMutation({
    mutationFn: () => replyToMyTicket(id, body.trim()),
    onSuccess: (full) => { setBody(''); queryClient.setQueryData(['support', 'ticket', id], full); void queryClient.invalidateQueries({ queryKey: ['support', 'tickets'] }); },
    onError: (e) => toast.error(getErrorMessage(e)),
  });
  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  return (
    <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="font-semibold text-slate-900">{data.ticket.subject}</h2>
        <StatusBadge label={STATUS[data.ticket.status]} tone={data.ticket.status === 'closed' ? 'slate' : 'blue'} />
      </div>
      <ul className="space-y-2">
        {data.messages.map((message) => (
          <li key={message.id} className={`rounded-xl p-3 text-sm ${message.authorRole === 'admin' ? 'bg-brand-50' : 'bg-slate-50'}`}>
            <p className="text-xs font-semibold text-slate-700">{message.authorName}</p>
            <p className="whitespace-pre-line text-slate-800">{message.body}</p>
          </li>
        ))}
      </ul>
      <TextAreaField label={data.ticket.status === 'closed' ? 'Reply (this reopens the ticket)' : 'Reply'} value={body} maxLength={2000} onChange={(e) => setBody(e.target.value)} />
      <Button loading={reply.isPending} disabled={!body.trim()} onClick={() => reply.mutate()}>Send</Button>
    </div>
  );
}

export function SupportCenterPage() {
  const queryClient = useQueryClient();
  const [params, setParams] = useSearchParams();
  const selected = params.get('ticket');
  const tickets = useQuery({ queryKey: ['support', 'tickets'], queryFn: fetchMyTickets });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<TicketFormValues>({
    resolver: zodResolver(ticketFormSchema),
    defaultValues: { subject: params.get('subject') ?? '', category: 'other', body: '' },
  });

  const create = useMutation({
    mutationFn: createTicket,
    onSuccess: ({ id }) => {
      toast.success('Your message was sent. We will reply here.');
      reset({ subject: '', category: 'other', body: '' });
      void queryClient.invalidateQueries({ queryKey: ['support', 'tickets'] });
      setParams({ ticket: id });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Help and support</h1>
        <p className="text-sm text-slate-600">
          Check the{' '}
          <Link to="/faqs" className="font-medium text-brand-700 underline">frequently asked questions</Link>{' '}
          first, or send us a message below.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <form onSubmit={handleSubmit((values) => create.mutate(values))} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5" noValidate>
          <h2 className="font-semibold text-slate-900">New message</h2>
          <FormField label="Subject" error={errors.subject?.message} {...register('subject')} />
          <SelectField label="About" {...register('category')}>
            <option value="account">My account</option>
            <option value="booking">A booking</option>
            <option value="payment">A payment</option>
            <option value="business">My business or plan</option>
            <option value="other">Something else</option>
          </SelectField>
          <TextAreaField label="How can we help?" error={errors.body?.message} {...register('body')} />
          <Button type="submit" loading={create.isPending}>Send message</Button>
        </form>

        <div className="space-y-3">
          <h2 className="font-semibold text-slate-900">Your messages</h2>
          {tickets.isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
          {tickets.data?.length === 0 && <p className="text-sm text-slate-500">You have not contacted us yet.</p>}
          <ul className="space-y-2">
            {tickets.data?.map((ticket) => (
              <li key={ticket.id}>
                <button onClick={() => setParams({ ticket: ticket.id })} className={`flex w-full items-center justify-between gap-2 rounded-xl border p-3 text-left text-sm ${selected === ticket.id ? 'border-brand-500 bg-brand-50' : 'border-slate-200 bg-white'}`}>
                  <span className="truncate font-medium">{ticket.subject}</span>
                  <StatusBadge label={STATUS[ticket.status]} tone={ticket.status === 'closed' ? 'slate' : 'blue'} />
                </button>
              </li>
            ))}
          </ul>
          {selected && <Thread key={selected} id={selected} />}
        </div>
      </div>
    </section>
  );
}