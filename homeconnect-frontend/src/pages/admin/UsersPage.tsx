import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  assignPlan, fetchPlansAdmin, fetchUsers, reactivateUser, resetVerification, suspendUser, suspendVerification,
} from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { FilterBar, Pagination, useListState } from '@/features/admin/AdminList';
import { VERIFICATION_LABELS } from '@/lib/labels';
import type { AdminUser, Plan } from '@/types/admin';

function UserRow({ user, kind, plans }: { user: AdminUser; kind: 'customers' | 'businesses'; plans: Plan[] }) {
  const queryClient = useQueryClient();
  const [confirm, setConfirm] = useState(false);
  const [reason, setReason] = useState('');
  const [planId, setPlanId] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['admin', 'users'] });
  const onError = (error: unknown) => toast.error(getErrorMessage(error));
  const ok = (message: string) => () => { toast.success(message); setConfirm(false); void refresh(); };

  const suspend = useMutation({ mutationFn: () => suspendUser(user.id, reason), onSuccess: ok('Account suspended'), onError });
  const reactivate = useMutation({ mutationFn: () => reactivateUser(user.id), onSuccess: ok('Account reactivated'), onError });
  const verSuspend = useMutation({ mutationFn: () => suspendVerification(user.businessId as string), onSuccess: ok('Verification suspended'), onError });
  const verReset = useMutation({ mutationFn: () => resetVerification(user.businessId as string), onSuccess: ok('Verification reset'), onError });
  const plan = useMutation({ mutationFn: () => assignPlan(user.businessId as string, Number(planId)), onSuccess: ok('Plan assigned'), onError });

  return (
    <li className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <p className="font-semibold text-slate-900">{kind === 'businesses' && user.businessName ? user.businessName : user.fullName}</p>
          <p className="text-xs text-slate-500">
            {kind === 'businesses' && `${user.fullName} · `}
            {user.email} · {user.phone}
          </p>
          <p className="text-xs text-slate-400">
            Joined {new Date(user.createdAt).toLocaleDateString('en-NG')}
            {user.lastLoginAt ? ` · last login ${new Date(user.lastLoginAt).toLocaleDateString('en-NG')}` : ' · never logged in'}
            {!user.emailVerified && ' · email not verified'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {kind === 'businesses' && user.verificationStatus && (
            <StatusBadge
              label={VERIFICATION_LABELS[user.verificationStatus as keyof typeof VERIFICATION_LABELS] ?? user.verificationStatus}
              tone={user.verificationStatus === 'verified' ? 'green' : user.verificationStatus === 'suspended' ? 'red' : 'slate'}
            />
          )}
          <StatusBadge label={user.status === 'active' ? 'Active' : 'Suspended'} tone={user.status === 'active' ? 'green' : 'red'} />
        </div>
      </div>

      {kind === 'businesses' && (
        <p className="text-xs text-slate-600">
          {user.ratingCount ? `${user.ratingAvg?.toFixed(1)} stars (${user.ratingCount})` : 'No reviews'} · {user.completedJobs ?? 0} completed jobs
        </p>
      )}

      <div className="flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2">
        {user.status === 'active' ? (
          confirm ? (
            <>
              <input
                value={reason}
                onChange={(event) => setReason(event.target.value)}
                placeholder="Reason (optional)"
                aria-label="Reason"
                className="rounded-lg border border-slate-300 px-2 py-1 text-xs"
              />
              <Button loading={suspend.isPending} onClick={() => suspend.mutate()}>Confirm suspend</Button>
              <button className="text-xs text-slate-500 hover:underline" onClick={() => setConfirm(false)}>Cancel</button>
            </>
          ) : (
            <button className="text-xs font-medium text-red-600 hover:underline" onClick={() => setConfirm(true)}>Suspend account</button>
          )
        ) : (
          <button className="text-xs font-medium text-brand-700 hover:underline" disabled={reactivate.isPending} onClick={() => reactivate.mutate()}>
            Reactivate account
          </button>
        )}

        {kind === 'businesses' && user.businessId && (
          <>
            {user.verificationStatus === 'suspended' ? (
              <button className="text-xs font-medium text-brand-700 hover:underline" onClick={() => verReset.mutate()}>Reset verification</button>
            ) : (
              user.verificationStatus === 'verified' && (
                <button className="text-xs font-medium text-red-600 hover:underline" onClick={() => verSuspend.mutate()}>Suspend verification</button>
              )
            )}
            <span className="flex items-center gap-1">
              <select value={planId} onChange={(event) => setPlanId(event.target.value)} aria-label="Plan" className="rounded-lg border border-slate-300 bg-white px-2 py-1 text-xs">
                <option value="">Change plan…</option>
                {plans.map((p) => (
                  <option key={p.id} value={p.id}>{p.name}</option>
                ))}
              </select>
              {planId && <Button loading={plan.isPending} onClick={() => plan.mutate()}>Assign</Button>}
            </span>
          </>
        )}
      </div>
    </li>
  );
}

export function AdminUsersPage({ kind }: { kind: 'customers' | 'businesses' }) {
  const list = useListState();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admin', 'users', kind, list.q, list.status, list.verification, list.page],
    queryFn: () => fetchUsers(kind, { q: list.q, status: list.status, verification: list.verification, page: list.page }),
  });
  const plans = useQuery({ queryKey: ['admin', 'plans'], queryFn: fetchPlansAdmin, enabled: kind === 'businesses' });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">{kind === 'customers' ? 'Customers' : 'Businesses'}</h1>
      <FilterBar
        key={`${list.q}|${list.status}`}
        q={list.q}
        status={list.status}
        placeholder={kind === 'customers' ? 'Search name or email' : 'Search business, name or email'}
        statuses={[{ value: 'active', label: 'Active' }, { value: 'suspended', label: 'Suspended' }]}
        onApply={list.apply}
      />
      {kind === 'businesses' && (
        <div className="flex flex-wrap gap-2 text-xs">
          {['', 'verified', 'pending', 'rejected', 'suspended', 'not_submitted'].map((value) => (
            <button
              key={value || 'any'}
              onClick={() => list.apply({ verification: value })}
              className={`rounded-full px-3 py-1 font-medium ${list.verification === value ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'}`}
            >
              {value ? VERIFICATION_LABELS[value as keyof typeof VERIFICATION_LABELS] : 'Any verification'}
            </button>
          ))}
        </div>
      )}
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data?.items.length === 0 && <p className="text-sm text-slate-600">No one matches.</p>}
      <ul className="space-y-3">
        {data?.items.map((user) => (
          <UserRow key={user.id} user={user} kind={kind} plans={plans.data ?? []} />
        ))}
      </ul>
      {data && <Pagination meta={data.meta} onPage={(page) => list.apply({ page })} />}
    </section>
  );
}