import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { submitQuotation } from '@/api/jobs';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { TextAreaField } from '@/components/TextAreaField';
import { formatNaira } from '@/lib/money';
import { todayInLagos } from '@/lib/schedule';
import { quotationFormSchema, toKoboAmount, type QuotationFormValues } from '@/schemas/quotation';
import type { Quotation } from '@/types/jobs';

const toNaira = (kobo: number) => (kobo === 0 ? '' : String(kobo / 100));

function addDays(isoDate: string, days: number): string {
  const date = new Date(`${isoDate}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

export function QuotationForm({ requestId, existing }: { requestId: string; existing: Quotation | null }) {
  const queryClient = useQueryClient();
  const editing = existing !== null;

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors },
  } = useForm<QuotationFormValues>({
    resolver: zodResolver(quotationFormSchema),
    defaultValues: {
      labour: existing ? toNaira(existing.labourKobo) : '',
      materials: existing ? toNaira(existing.materialsKobo) : '',
      transport: existing ? toNaira(existing.transportKobo) : '',
      other: existing ? toNaira(existing.otherKobo) : '',
      otherDescription: existing?.otherDescription ?? '',
      durationDays: existing ? String(existing.durationDays) : '1',
      proposedStartDate: existing?.proposedStartDate ?? '',
      validUntil: existing?.validUntil ?? addDays(todayInLagos(), 7),
      notes: existing?.notes ?? '',
      terms: existing?.terms ?? '',
    },
  });

  const [labour, materials, transport, other] = watch(['labour', 'materials', 'transport', 'other']);
  const total = [labour, materials, transport, other].reduce((sum, text) => sum + (Number(text) || 0), 0);

  const mutation = useMutation({
    mutationFn: (values: QuotationFormValues) =>
      submitQuotation(requestId, {
        labourKobo: toKoboAmount(values.labour),
        materialsKobo: toKoboAmount(values.materials),
        transportKobo: toKoboAmount(values.transport),
        otherKobo: toKoboAmount(values.other),
        otherDescription: values.otherDescription,
        durationDays: Number(values.durationDays),
        proposedStartDate: values.proposedStartDate,
        validUntil: values.validUntil,
        notes: values.notes,
        terms: values.terms,
      }),
    onSuccess: () => {
      toast.success(editing ? 'Quotation updated' : 'Quotation sent to the customer');
      void queryClient.invalidateQueries({ queryKey: ['business'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
      noValidate
    >
      <h2 className="font-semibold text-brand-900">{editing ? 'Revise your quotation' : 'Send a quotation'}</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Labour (₦)" inputMode="numeric" error={errors.labour?.message} {...register('labour')} />
        <FormField label="Materials (₦)" inputMode="numeric" error={errors.materials?.message} {...register('materials')} />
        <FormField label="Transport / call-out (₦)" inputMode="numeric" error={errors.transport?.message} {...register('transport')} />
        <FormField label="Other charges (₦)" inputMode="numeric" error={errors.other?.message} {...register('other')} />
      </div>
      <FormField
        label="What are the other charges for?"
        error={errors.otherDescription?.message}
        {...register('otherDescription')}
      />

      <p className="rounded-xl bg-slate-50 p-3 text-sm">
        Total for the customer: <strong className="text-lg">{formatNaira(Math.round(total * 100))}</strong>
      </p>

      <div className="grid gap-4 sm:grid-cols-3">
        <FormField label="Job duration (days)" inputMode="numeric" error={errors.durationDays?.message} {...register('durationDays')} />
        <FormField
          label="Proposed start date"
          type="date"
          min={todayInLagos()}
          error={errors.proposedStartDate?.message}
          {...register('proposedStartDate')}
        />
        <FormField
          label="Quotation valid until"
          type="date"
          min={todayInLagos()}
          error={errors.validUntil?.message}
          {...register('validUntil')}
        />
      </div>

      <TextAreaField label="Notes (optional)" error={errors.notes?.message} {...register('notes')} />
      <TextAreaField label="Terms and conditions (optional)" error={errors.terms?.message} {...register('terms')} />

      <Button type="submit" loading={mutation.isPending}>
        {editing ? 'Update quotation' : 'Send quotation'}
      </Button>
    </form>
  );
}