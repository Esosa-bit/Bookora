import { CheckCircle2, Circle, MinusCircle } from 'lucide-react';
import type { BookingHistoryItem, BookingStatus } from '@/types/jobs';

interface Step {
  key: string;
  label: string;
  optional?: boolean;
}

/** The ten stages, in order. Steps with `optional` may be legitimately skipped. */
const STEPS: Step[] = [
  { key: 'request', label: 'Request Submitted' },
  { key: 'quotation', label: 'Quotation Received' },
  { key: 'quotation_accepted', label: 'Quotation Accepted' },
  { key: 'confirmed', label: 'Booking Confirmed' },
  { key: 'professional_assigned', label: 'Professional Assigned', optional: true },
  { key: 'on_the_way', label: 'Professional on the Way' },
  { key: 'work_started', label: 'Work Started' },
  { key: 'in_progress', label: 'Work in Progress', optional: true },
  { key: 'work_completed', label: 'Work Completed' },
  { key: 'customer_confirmed', label: 'Customer Confirmation' },
];

interface Props {
  requestCreatedAt: string;
  quotationReceivedAt: string;
  history: BookingHistoryItem[];
  status: BookingStatus;
  cancelReason?: string | null;
}

const formatTime = (iso: string) => new Date(iso).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' });

export function BookingTimeline({ requestCreatedAt, quotationReceivedAt, history, status, cancelReason }: Props) {
  const reached = new Map<string, { at: string; note: string | null }>();
  reached.set('request', { at: requestCreatedAt, note: null });
  reached.set('quotation', { at: quotationReceivedAt, note: null });
  for (const item of history) {
    if (!reached.has(item.status)) reached.set(item.status, { at: item.createdAt, note: item.note });
  }

  const lastDone = STEPS.reduce((last, step, index) => (reached.has(step.key) ? index : last), -1);
  const firstPending = STEPS.findIndex((_, index) => index > lastDone);

  return (
    <ol className="space-y-4">
      {STEPS.map((step, index) => {
        const done = reached.get(step.key);
        const skipped = !done && step.optional && index < lastDone;
        const isCurrent = !done && !skipped && index === firstPending && status !== 'cancelled';

        return (
          <li key={step.key} className="flex gap-3" aria-current={isCurrent ? 'step' : undefined}>
            <span className="mt-0.5">
              {done ? (
                <CheckCircle2 className="h-5 w-5 text-emerald-600" aria-label="Done" />
              ) : skipped ? (
                <MinusCircle className="h-5 w-5 text-slate-300" aria-label="Skipped" />
              ) : (
                <Circle className={`h-5 w-5 ${isCurrent ? 'text-brand-600' : 'text-slate-300'}`} aria-label="Pending" />
              )}
            </span>
            <div>
              <p className={`text-sm font-medium ${done ? 'text-slate-900' : isCurrent ? 'text-brand-800' : 'text-slate-400'}`}>
                {step.label}
                {skipped && <span className="ml-2 text-xs font-normal">(skipped)</span>}
                {isCurrent && <span className="ml-2 text-xs font-normal">(next)</span>}
              </p>
              {done && <p className="text-xs text-slate-500">{formatTime(done.at)}</p>}
              {done?.note && <p className="text-xs text-slate-600">{done.note}</p>}
            </div>
          </li>
        );
      })}
      {status === 'cancelled' && (
        <li className="rounded-xl bg-red-50 p-3 text-sm text-red-800">
          <p className="font-semibold">Booking cancelled</p>
          {cancelReason && <p className="mt-1">{cancelReason}</p>}
        </li>
      )}
    </ol>
  );
}