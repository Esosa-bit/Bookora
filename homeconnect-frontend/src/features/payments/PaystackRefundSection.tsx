import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { fetchRefunds, initiateRefund } from '@/api/adminTrust';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { StatusBadge } from '@/components/StatusBadge';
import { formatNaira, nairaToKobo } from '@/lib/money';
import type { Tone } from '@/lib/jobLabels';
import type { AdminPayment } from '@/types/payments';

const TONES: Record<string, Tone> = { recorded: 'slate', pending: 'amber', processed: 'green', failed: 'red' };

export function PaystackRefundSection({ payment }: { payment: AdminPayment }) {
  const queryClient = useQueryClient();
  const [open, setOpen] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [amount, setAmount] = useState('');
  const [reason, setReason] = useState('');

  const refunds = useQuery({ queryKey: ['admin', 'refunds', payment.id], queryFn: () => fetchRefunds(payment.id), enabled: open });
  const start = useMutation({
    mutationFn: () => initiateRefund(payment.id, { amountKobo: nairaToKobo(Number(amount)), reason: reason.trim() }),
    onSuccess: () => {
      toast.success('Refund sent to Paystack. Its status will update when Paystack confirms.');
      setConfirming(false);
      setAmount('');
      setReason('');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function review() {
    const kobo = nairaToKobo(Number(amount));
    if (!Number.isFinite(kobo) || kobo <= 0) return void toast.error('Enter the amount to refund, in naira.');
    if (kobo > payment.amountKobo) return void toast.error('That is more than the payment.');
    if (reason.trim().length < 5) return void toast.error('Give a short reason.');
    setConfirming(true);
  }

  if (!open) {
    return (
      <button className="mt-2 block text-sm font-medium text-brand-700 hover:underline" onClick={() => setOpen(true)}>
        Refund through Paystack
      </button>
    );
  }

  return (
    <div className="mt-3 space-y-3 rounded-xl bg-slate-50 p-3">
      <p className="text-xs text-slate-600">
        This asks <strong>Paystack</strong> to send money back to the customer. Check the payment and amount carefully. Please try it in Test mode first.
      </p>
      {refunds.data && refunds.data.length > 0 && (
        <ul className="space-y-1 text-xs">
          {refunds.data.map((refund) => (
            <li key={refund.id} className="flex items-center justify-between gap-2">
              <span>
                {formatNaira(refund.amountKobo)} · {refund.reason}
              </span>
              <StatusBadge label={refund.status} tone={TONES[refund.status] ?? 'slate'} />
            </li>
          ))}
        </ul>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <FormField label="Amount to refund (₦)" inputMode="numeric" value={amount} onChange={(e) => { setAmount(e.target.value); setConfirming(false); }} />
        <FormField label="Reason" value={reason} onChange={(e) => { setReason(e.target.value); setConfirming(false); }} />
      </div>
      <div className="flex flex-wrap items-center gap-2">
        {confirming ? (
          <>
            <span className="text-sm">Refund {formatNaira(nairaToKobo(Number(amount)))} to {payment.customerName}?</span>
            <Button loading={start.isPending} onClick={() => start.mutate()}>Yes, send to Paystack</Button>
            <Button variant="secondary" onClick={() => setConfirming(false)}>Back</Button>
          </>
        ) : (
          <>
            <Button onClick={review}>Review refund</Button>
            <Button variant="secondary" onClick={() => setOpen(false)}>Close</Button>
          </>
        )}
      </div>
    </div>
  );
}