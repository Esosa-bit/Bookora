import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, Plus } from 'lucide-react';
import { useState } from 'react';
import { Link } from 'react-router-dom';
import { toast } from 'sonner';
import { deleteMyService, fetchMyServices } from '@/api/businessManage';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { ServiceForm } from '@/features/business/ServiceForm';
import { formatNaira } from '@/lib/money';
import { formatPrice, PRICING_TYPE_LABELS } from '@/lib/pricing';
import type { BusinessServiceItem } from '@/types/catalog';

export function ManageServicesPage() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'services'], queryFn: fetchMyServices });
  const [editing, setEditing] = useState<BusinessServiceItem | 'new' | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: deleteMyService,
    onSuccess: () => {
      toast.success('Service removed');
      setConfirmingId(null);
      void queryClient.invalidateQueries({ queryKey: ['business', 'services'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">My services and prices</h1>
          <p className="text-sm text-slate-600">
            Customers find you in search only after you list at least one service.{' '}
            <Link to="/business/availability" className="font-medium text-brand-700 hover:underline">
              Set your working hours
            </Link>{' '}
            to appear in "soonest available" results.
          </p>
        </div>
        {editing === null && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Add service
          </Button>
        )}
      </div>

      {editing !== null && (
        <ServiceForm
          key={editing === 'new' ? 'new' : editing.id}
          {...(editing === 'new' ? {} : { service: editing })}
          onDone={() => setEditing(null)}
        />
      )}

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && editing === null && (
        <p className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          You haven't listed a service yet.
        </p>
      )}

      <ul className="space-y-3">
        {data?.map((item) => (
          <li key={item.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold text-slate-900">
                  {item.serviceName}
                  {!item.isActive && (
                    <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">Hidden</span>
                  )}
                </p>
                <p className="text-xs text-slate-500">{item.categoryName}</p>
              </div>
              <div className="text-right">
                <p className="font-bold text-slate-900">{formatPrice(item)}</p>
                <p className="text-xs text-slate-500">{PRICING_TYPE_LABELS[item.pricingType]}</p>
              </div>
            </div>
            <p className="mt-1 text-xs text-slate-600">
              {item.materialsIncluded ? 'Materials included' : 'Materials not included'}
              {item.inspectionFeeKobo !== null && ` · Inspection ${formatNaira(item.inspectionFeeKobo)}`}
              {item.emergencyFeeKobo !== null && ` · Emergency call-out ${formatNaira(item.emergencyFeeKobo)}`}
            </p>
            <div className="mt-3 flex items-center gap-3 text-sm">
              <button className="font-medium text-brand-700 hover:underline" onClick={() => setEditing(item)}>
                Edit
              </button>
              {confirmingId === item.id ? (
                <>
                  <button
                    className="font-semibold text-red-600 hover:underline"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(item.id)}
                  >
                    Confirm remove
                  </button>
                  <button className="text-slate-500 hover:underline" onClick={() => setConfirmingId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button className="font-medium text-red-600 hover:underline" onClick={() => setConfirmingId(item.id)}>
                  Remove
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}