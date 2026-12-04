import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createFaq, deleteFaq, fetchFaqsAdmin, updateFaq } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { StatusBadge } from '@/components/StatusBadge';
import { TextAreaField } from '@/components/TextAreaField';
import { faqFormSchema, type FaqFormValues } from '@/schemas/admin';
import type { Faq } from '@/types/admin';

function FaqForm({ faq, onDone }: { faq?: Faq; onDone: () => void }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<FaqFormValues>({
    resolver: zodResolver(faqFormSchema),
    defaultValues: { question: faq?.question ?? '', answer: faq?.answer ?? '', category: faq?.category ?? 'General', sortOrder: faq?.sortOrder ?? 0, isPublished: faq?.isPublished ?? true },
  });
  const save = useMutation({
    mutationFn: (values: FaqFormValues) => (faq ? updateFaq(faq.id, values) : createFaq(values)),
    onSuccess: () => {
      toast.success(faq ? 'FAQ updated' : 'FAQ added');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'faqs'] });
      void queryClient.invalidateQueries({ queryKey: ['faqs'] });
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} className="space-y-3 rounded-2xl border border-brand-200 bg-brand-50/40 p-4" noValidate>
      <FormField label="Question" error={errors.question?.message} {...register('question')} />
      <TextAreaField label="Answer" error={errors.answer?.message} {...register('answer')} />
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Group" error={errors.category?.message} {...register('category')} />
        <FormField label="Sort order" type="number" error={errors.sortOrder?.message} {...register('sortOrder', { valueAsNumber: true })} />
      </div>
      <label className="flex items-center gap-2 text-sm"><input type="checkbox" {...register('isPublished')} /> Show on the public FAQ page</label>
      <div className="flex gap-2">
        <Button type="submit" loading={save.isPending}>Save</Button>
        <Button type="button" variant="secondary" onClick={onDone}>Cancel</Button>
      </div>
    </form>
  );
}

export function AdminFaqsPage() {
  const queryClient = useQueryClient();
  const [editing, setEditing] = useState<Faq | 'new' | null>(null);
  const [confirmingId, setConfirmingId] = useState<number | null>(null);
  const { data, isPending, isError, error } = useQuery({ queryKey: ['admin', 'faqs'], queryFn: fetchFaqsAdmin });
  const remove = useMutation({
    mutationFn: deleteFaq,
    onSuccess: () => { toast.success('FAQ deleted'); setConfirmingId(null); void queryClient.invalidateQueries({ queryKey: ['admin', 'faqs'] }); void queryClient.invalidateQueries({ queryKey: ['faqs'] }); },
    onError: (e) => toast.error(getErrorMessage(e)),
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-brand-900">FAQs</h1>
        {editing === null && <Button onClick={() => setEditing('new')}>Add FAQ</Button>}
      </div>
      {editing !== null && <FaqForm key={editing === 'new' ? 'new' : editing.id} {...(editing === 'new' ? {} : { faq: editing })} onDone={() => setEditing(null)} />}
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      <ul className="space-y-3">
        {data?.map((faq) => (
          <li key={faq.id} className="space-y-1 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <p className="font-semibold text-slate-900">{faq.question}</p>
              <span className="flex items-center gap-2">
                <StatusBadge label={faq.category} tone="slate" />
                {!faq.isPublished && <StatusBadge label="Hidden" tone="amber" />}
              </span>
            </div>
            <p className="text-slate-600">{faq.answer}</p>
            <div className="flex gap-3 pt-1 text-xs">
              <button className="font-medium text-brand-700 hover:underline" onClick={() => setEditing(faq)}>Edit</button>
              {confirmingId === faq.id ? (
                <>
                  <button className="font-semibold text-red-600 hover:underline" onClick={() => remove.mutate(faq.id)}>Confirm delete</button>
                  <button className="text-slate-500 hover:underline" onClick={() => setConfirmingId(null)}>Cancel</button>
                </>
              ) : (
                <button className="font-medium text-red-600 hover:underline" onClick={() => setConfirmingId(faq.id)}>Delete</button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}