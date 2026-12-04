import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { fetchAnnouncements, sendAnnouncement } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { TextAreaField } from '@/components/TextAreaField';
import { announcementFormSchema, type AnnouncementFormValues } from '@/schemas/admin';

const AUDIENCES = { all: 'Everyone (customers and businesses)', customers: 'Customers only', businesses: 'Businesses only' } as const;

export function AdminAnnouncementsPage() {
  const queryClient = useQueryClient();
  const [pending, setPending] = useState<AnnouncementFormValues | null>(null);
  const history = useQuery({ queryKey: ['admin', 'announcements'], queryFn: fetchAnnouncements });

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<AnnouncementFormValues>({ resolver: zodResolver(announcementFormSchema), defaultValues: { title: '', body: '', audience: 'all' } });

  const send = useMutation({
    mutationFn: sendAnnouncement,
    onSuccess: (response) => {
      const count = (response.data.data as { recipientCount: number }).recipientCount;
      toast.success(`Sent to ${count} ${count === 1 ? 'person' : 'people'}`);
      setPending(null);
      reset();
      void queryClient.invalidateQueries({ queryKey: ['admin', 'announcements'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Announcements</h1>
        <p className="text-sm text-slate-600">Appears in everyone's notifications (and instantly for anyone online). It cannot be recalled once sent.</p>
      </div>

      <form onSubmit={handleSubmit((values) => setPending(values))} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5" noValidate>
        <FormField label="Title" error={errors.title?.message} {...register('title')} />
        <TextAreaField label="Message" error={errors.body?.message} {...register('body')} />
        <SelectField label="Send to" {...register('audience')}>
          {Object.entries(AUDIENCES).map(([value, label]) => (
            <option key={value} value={value}>{label}</option>
          ))}
        </SelectField>
        {pending ? (
          <div className="flex flex-wrap items-center gap-2 rounded-xl bg-amber-50 p-3 text-sm">
            <span>Send "{pending.title}" to {AUDIENCES[pending.audience].toLowerCase()}?</span>
            <Button type="button" loading={send.isPending} onClick={() => send.mutate(pending)}>Yes, send now</Button>
            <Button type="button" variant="secondary" onClick={() => setPending(null)}>Back</Button>
          </div>
        ) : (
          <Button type="submit">Review and send</Button>
        )}
      </form>

      <div className="space-y-2">
        <h2 className="font-semibold text-slate-900">Sent</h2>
        {history.data?.length === 0 && <p className="text-sm text-slate-500">Nothing sent yet.</p>}
        <ul className="space-y-2">
          {history.data?.map((item) => (
            <li key={item.id} className="rounded-xl border border-slate-200 bg-white p-3 text-sm">
              <p className="font-medium text-slate-900">{item.title}</p>
              <p className="text-slate-600">{item.body}</p>
              <p className="text-xs text-slate-400">
                {item.audience} · {item.recipientCount} recipients · {new Date(item.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}