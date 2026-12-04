import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { openDispute } from '@/api/disputes';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { TextAreaField } from '@/components/TextAreaField';
import { DISPUTE_CATEGORY_LABELS } from '@/lib/trustLabels';
import { disputeFormSchema, type DisputeFormValues } from '@/schemas/review';

export function NewDisputePage({ role }: { role: 'customer' | 'business' }) {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const bookingId = params.get('booking');

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<DisputeFormValues>({ resolver: zodResolver(disputeFormSchema), defaultValues: { category: '', description: '' } });

  const mutation = useMutation({
    mutationFn: (values: DisputeFormValues) => openDispute({ bookingId: bookingId ?? '', ...values }),
    onSuccess: ({ id }) => {
      toast.success('Your dispute was opened. Our team has been told.');
      navigate(`/${role}/disputes/${id}`, { replace: true });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (!bookingId) {
    return (
      <p className="text-sm text-slate-600">
        Open a dispute from a booking.{' '}
        <Link to={`/${role}/bookings`} className="font-medium text-brand-700 hover:underline">
          Go to bookings
        </Link>
      </p>
    );
  }

  return (
    <section className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-2xl font-bold text-brand-900">Open a dispute</h1>
      <p className="text-sm text-slate-600">
        Tell us what went wrong. You can add photos or documents afterwards. Our team will review it and record a decision. A decision does not
        automatically mean a refund.
      </p>
      <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5" noValidate>
        <SelectField label="What went wrong?" error={errors.category?.message} {...register('category')}>
          <option value="">Select a reason</option>
          {Object.entries(DISPUTE_CATEGORY_LABELS).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </SelectField>
        <TextAreaField label="Describe what happened" rows={6} error={errors.description?.message} {...register('description')} />
        <Button type="submit" loading={mutation.isPending}>
          Open dispute
        </Button>
      </form>
    </section>
  );
}