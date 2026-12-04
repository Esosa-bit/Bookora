import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { fetchBookingReview, submitReview } from '@/api/reviews';
import { Button } from '@/components/Button';
import { StarDisplay, StarInput } from '@/components/StarRating';
import { TextAreaField } from '@/components/TextAreaField';
import { reviewFormSchema, type ReviewFormValues } from '@/schemas/review';

export function ReviewPanel({ bookingId, businessName }: { bookingId: string; businessName: string }) {
  const queryClient = useQueryClient();
  const queryKey = ['bookings', 'customer', bookingId, 'review'];
  const existing = useQuery({ queryKey, queryFn: () => fetchBookingReview(bookingId) });

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ReviewFormValues>({ resolver: zodResolver(reviewFormSchema), defaultValues: { rating: 0, comment: '' } });

  const submit = useMutation({
    mutationFn: (values: ReviewFormValues) => submitReview(bookingId, values),
    onSuccess: () => {
      toast.success('Thank you for your review!');
      void queryClient.invalidateQueries({ queryKey });
      void queryClient.invalidateQueries({ queryKey: ['customer', 'reviews'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (existing.isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (existing.isError) return null;

  const review = existing.data;
  if (review) {
    return (
      <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
        <h2 className="font-semibold text-brand-900">Your review</h2>
        <StarDisplay value={review.rating} className="h-5 w-5" />
        {review.comment && <p className="whitespace-pre-line text-slate-700">{review.comment}</p>}
        {review.status === 'hidden' && <p className="rounded-lg bg-amber-50 p-2 text-xs text-amber-900">This review is currently hidden by our moderation team.</p>}
        {review.businessResponse && (
          <div className="rounded-xl bg-slate-50 p-3">
            <p className="text-xs font-semibold text-slate-700">{businessName} replied</p>
            <p className="whitespace-pre-line text-slate-700">{review.businessResponse}</p>
          </div>
        )}
      </div>
    );
  }

  return (
    <form
      onSubmit={handleSubmit((values) => submit.mutate(values))}
      className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5"
      noValidate
    >
      <h2 className="font-semibold text-brand-900">How did {businessName} do?</h2>
      <div>
        <StarInput value={watch('rating')} onChange={(rating) => setValue('rating', rating, { shouldValidate: true })} />
        {errors.rating && <p className="mt-1 text-xs text-red-600">{errors.rating.message}</p>}
      </div>
      <TextAreaField
        label="Tell others about it (optional)"
        placeholder="What was good, and what could be better?"
        error={errors.comment?.message}
        {...register('comment')}
      />
      <Button type="submit" loading={submit.isPending}>
        Post review
      </Button>
      <p className="text-xs text-slate-500">Your review is public and shows your first name and last initial.</p>
    </form>
  );
}