import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { fetchBanks, fetchPayout, resolveAccount, savePayout } from '@/api/businessPayments';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { payoutFormSchema, type PayoutFormValues } from '@/schemas/payout';

export function PayoutPage() {
  const queryClient = useQueryClient();
  const status = useQuery({ queryKey: ['business', 'payout'], queryFn: fetchPayout });
  const banks = useQuery({ queryKey: ['banks'], queryFn: fetchBanks, staleTime: 60 * 60 * 1000 });
  const [resolvedName, setResolvedName] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    getValues,
    trigger,
    reset,
    formState: { errors },
  } = useForm<PayoutFormValues>({
    resolver: zodResolver(payoutFormSchema),
    defaultValues: { bankCode: '', accountNumber: '', password: '' },
  });

  const resolve = useMutation({
    mutationFn: resolveAccount,
    onSuccess: setResolvedName,
    onError: (error) => {
      setResolvedName(null);
      toast.error(getErrorMessage(error));
    },
  });

  const save = useMutation({
    mutationFn: savePayout,
    onSuccess: () => {
      toast.success('Payout account saved');
      reset();
      setResolvedName(null);
      void queryClient.invalidateQueries({ queryKey: ['business'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  async function checkAccount() {
    if (!(await trigger(['bankCode', 'accountNumber']))) return;
    const { bankCode, accountNumber } = getValues();
    resolve.mutate({ bankCode, accountNumber });
  }

  // Changing the bank or number means the checked name no longer applies.
  const forgetName = { onChange: () => setResolvedName(null) };

  return (
    <section className="max-w-xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Payout account</h1>
        <p className="text-sm text-slate-600">
          Customers' payments go to this bank account through Paystack, minus Bookora's commission. You need this before a customer can pay you online.
        </p>
      </div>

      {status.isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {status.data?.ready && (
        <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
          <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
          <p>
            Payouts go to <strong>{status.data.accountName}</strong> at {status.data.bankName}, account ending <strong>{status.data.accountLast4}</strong>.
            <br />
            You can replace it below.
          </p>
        </div>
      )}

      <form
        onSubmit={handleSubmit((values) => save.mutate(values))}
        className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
        noValidate
      >
        <SelectField label="Bank" error={errors.bankCode?.message} {...register('bankCode', forgetName)}>
          <option value="">{banks.isPending ? 'Loading banks…' : 'Select your bank'}</option>
          {banks.data?.map((bank) => (
            <option key={bank.code} value={bank.code}>
              {bank.name}
            </option>
          ))}
        </SelectField>
        {banks.isError && <p className="text-xs text-red-600">{getErrorMessage(banks.error)}</p>}

        <FormField
          label="Account number"
          inputMode="numeric"
          maxLength={10}
          error={errors.accountNumber?.message}
          {...register('accountNumber', forgetName)}
        />

        <div className="flex flex-wrap items-center gap-3">
          <Button type="button" variant="secondary" loading={resolve.isPending} onClick={() => void checkAccount()}>
            Check account name
          </Button>
          {resolvedName && (
            <p className="text-sm font-semibold text-emerald-700">
              <CheckCircle2 className="mr-1 inline h-4 w-4" />
              {resolvedName}
            </p>
          )}
        </div>

        <FormField
          label="Your password (to confirm this change)"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />

        <Button type="submit" loading={save.isPending} disabled={!resolvedName}>
          Save payout account
        </Button>
        {!resolvedName && <p className="text-xs text-slate-500">Check the account name first, so you know the money goes to the right person.</p>}
      </form>
    </section>
  );
}