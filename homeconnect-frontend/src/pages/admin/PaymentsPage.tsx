import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { fetchAdminPayments, fetchCommission, recordRefund, setCommission } from '@/api/adminPayments';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNaira, nairaToKobo } from '@/lib/money';
import { bpsToPercent, PAYMENT_KIND_LABELS, PAYMENT_STATUS_LABELS, paymentTone } from '@/lib/paymentLabels';
import type { AdminPayment, CommissionState } from '@/types/payments';
import { PaystackRefundSection } from '@/features/payments/PaystackRefundSection';

function CommissionEditor({ state }: { state: CommissionState }) {
  const queryClient = useQueryClient();
  const [percent, setPercent] = useState(String(state.currentRateBps / 100));
  const [note, setNote] = useState('');

  const save = useMutation({
    mutationFn: setCommission,
    onSuccess: () => {
      toast.success('Commission updated. It applies to payments started from now on.');
      setNote('');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'commission'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function submit() {
    const value = Number(percent);
    if (!Number.isFinite(value) || value < 0 || value > 50) {
      toast.error('Enter a percentage between 0 and 50.');
      return;
    }
    save.mutate({ rateBps: Math.round(value * 100), note });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold text-brand-900">Platform commission</h2>
        <p className="text-sm text-slate-600">
          Current rate: <strong>{bpsToPercent(state.currentRateBps)}</strong>. Changing it never alters payments that already happened.
        </p>
      </div>
      <div className="grid items-end gap-3 sm:grid-cols-[120px_1fr_auto]">
        <FormField label="New rate (%)" inputMode="decimal" value={percent} onChange={(event) => setPercent(event.target.value)} />
        <FormField label="Note (optional)" value={note} maxLength={200} onChange={(event) => setNote(event.target.value)} />
        <Button loading={save.isPending} onClick={submit}>
          Save rate
        </Button>
      </div>
      <ul className="space-y-1 text-xs text-slate-600">
        {state.history.map((row) => (
          <li key={row.id}>
            {bpsToPercent(row.rateBps)} from {new Date(row.effectiveFrom).toLocaleDateString('en-NG')}
            {row.changedByName ? ` · ${row.changedByName}` : ''}
            {row.note ? ` · ${row.note}` : ''}
          </li>
        ))}
      </ul>
    </div>
  );
}

function RefundForm({ payment, onDone }: { payment: AdminPayment; onDone: () => void }) {
  const queryClient = useQueryClient();
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');
  const [note, setNote] = useState('');

  const record = useMutation({
    mutationFn: () => recordRefund(payment.id, { amountKobo: nairaToKobo(Number(amount)), reason, referenceNote: note }),
    onSuccess: () => {
      toast.success('Refund recorded');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'payments'] });
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function submit() {
    const kobo = nairaToKobo(Number(amount));
    if (!Number.isFinite(kobo) || kobo <= 0) return void toast.error('Enter the refunded amount in naira.');
    if (reason.trim().length < 5) return void toast.error('Give a short reason.');
    record.mutate();
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-600">
        This only <strong>records</strong> a refund you already made in the Paystack dashboard. It does not move money.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <FormField label="Amount refunded (₦)" inputMode="numeric" value={amount} onChange={(e) => setAmount(e.target.value)} />
        <FormField label="Reason" value={reason} onChange={(e) => setReason(e.target.value)} />
        <FormField label="Paystack reference (optional)" value={note} onChange={(e) => setNote(e.target.value)} />
      </div>
      <div className="flex gap-2">
        <Button loading={record.isPending} onClick={submit}>
          Record refund
        </Button>
        <Button variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </div>
  );
}

export function AdminPaymentsPage() {
  const [status, setStatus] = useState('');
  const [refundingId, setRefundingId] = useState<string | null>(null);

  const commission = useQuery({ queryKey: ['admin', 'commission'], queryFn: fetchCommission });
  const payments = useQuery({ queryKey: ['admin', 'payments', status], queryFn: () => fetchAdminPayments(status) });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Payments and commission</h1>

      {commission.data && <CommissionEditor key={commission.data.currentRateBps} state={commission.data} />}

      <div className="flex flex-wrap items-center gap-2">
        {[
          ['', 'All'],
          ['success', 'Paid'],
          ['pending', 'In progress'],
          ['failed', 'Failed'],
          ['abandoned', 'Not completed'],
        ].map(([value, label]) => (
          <button
            key={value}
            onClick={() => setStatus(value ?? '')}
            className={`rounded-full px-3 py-1.5 text-sm font-medium ${status === value ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
          >
            {label}
          </button>
        ))}
        <span className="text-xs text-slate-500">Payments needing review are listed first.</span>
      </div>

      {payments.isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {payments.isError && <p className="text-sm text-red-600">{getErrorMessage(payments.error)}</p>}
      {payments.data?.length === 0 && <p className="text-sm text-slate-600">No payments.</p>}

      <ul className="space-y-3">
        {payments.data?.map((payment) => (
          <li key={payment.id} className={`rounded-2xl border bg-white p-4 ${payment.needsReview ? 'border-amber-300' : 'border-slate-200'}`}>
            {payment.needsReview && (
              <p className="mb-2 flex items-start gap-2 rounded-lg bg-amber-50 p-2 text-sm text-amber-900">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                Needs review{payment.reviewNote ? `: ${payment.reviewNote}` : ''}
              </p>
            )}
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">{payment.bookingTitle}</p>
                <p className="text-xs text-slate-500">
                  {payment.customerName} → {payment.businessName} · {PAYMENT_KIND_LABELS[payment.kind]}
                </p>
                <p className="text-xs text-slate-400">{payment.reference}</p>
              </div>
              <div className="flex items-center gap-2">
                {payment.isDemo && <StatusBadge label="Demo" tone="amber" />}
                <StatusBadge label={PAYMENT_STATUS_LABELS[payment.status]} tone={paymentTone(payment.status)} />
              </div>
            </div>
            <p className="mt-2 text-sm text-slate-700">
              {formatNaira(payment.amountKobo)} · commission {formatNaira(payment.commissionKobo)} ({bpsToPercent(payment.commissionBps)}) · business{' '}
              {formatNaira(payment.businessAmountKobo)}
              {payment.refundedKobo > 0 && <span className="text-red-600"> · refunded {formatNaira(payment.refundedKobo)}</span>}
            </p>
            {payment.status === 'success' &&
              (refundingId === payment.id ? (
                <RefundForm payment={payment} onDone={() => setRefundingId(null)} />
              ) : (
                <button className="mt-2 text-sm font-medium text-brand-700 hover:underline" onClick={() => setRefundingId(payment.id)}>
                  Record a refund
                </button>
              ))}
      {payment.status === 'success' && <PaystackRefundSection payment={payment} />}

          </li>
        ))}
      </ul>
    </section>
  );
}