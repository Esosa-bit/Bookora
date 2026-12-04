import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, MapPin, Plus } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { deleteAddress, fetchAddresses } from '@/api/customer';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { AddressForm } from '@/features/customer/AddressForm';
import type { Address } from '@/types/domain';

export function AddressesPage() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, error, refetch } = useQuery({
    queryKey: ['customer', 'addresses'],
    queryFn: fetchAddresses,
  });

  // 'new' = adding, an Address = editing it, null = form closed
  const [editing, setEditing] = useState<Address | 'new' | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);

  const remove = useMutation({
    mutationFn: deleteAddress,
    onSuccess: () => {
      toast.success('Address deleted');
      setConfirmingId(null);
      void queryClient.invalidateQueries({ queryKey: ['customer', 'addresses'] });
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  return (
    <section className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">My addresses</h1>
          <p className="text-sm text-slate-600">
            Save every property where you may need a service. You choose the address on each request.
          </p>
        </div>
        {editing === null && (
          <Button onClick={() => setEditing('new')}>
            <Plus className="h-4 w-4" /> Add address
          </Button>
        )}
      </div>

      {editing !== null && (
        <AddressForm
          key={editing === 'new' ? 'new' : editing.id}
          {...(editing === 'new' ? {} : { address: editing })}
          onDone={() => setEditing(null)}
        />
      )}

      {isPending && (
        <p className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" /> Loading addresses…
        </p>
      )}

      {isError && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-700">
          {getErrorMessage(error)}{' '}
          <button className="font-semibold underline" onClick={() => void refetch()}>
            Retry
          </button>
        </div>
      )}

      {data && data.length === 0 && editing === null && (
        <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-600">
          <MapPin className="mx-auto mb-2 h-6 w-6 text-slate-400" />
          You haven't saved an address yet.
        </div>
      )}

      <ul className="grid gap-4 sm:grid-cols-2">
        {data?.map((address) => (
          <li key={address.id} className="rounded-2xl border border-slate-200 bg-white p-4">
            <div className="flex items-start justify-between gap-2">
              <h3 className="font-semibold text-slate-900">{address.label}</h3>
              {address.isDefault && (
                <span className="rounded-full bg-brand-100 px-2 py-0.5 text-xs font-medium text-brand-800">Default</span>
              )}
            </div>
            <p className="mt-1 text-sm text-slate-600">{address.streetAddress}</p>
            <p className="text-sm text-slate-600">
              {address.neighbourhood}, {address.lgaName}, {address.stateName}
            </p>
            {address.landmark && <p className="text-xs text-slate-500">Near {address.landmark}</p>}

            <div className="mt-3 flex items-center gap-3 text-sm">
              <button className="font-medium text-brand-700 hover:underline" onClick={() => setEditing(address)}>
                Edit
              </button>
              {confirmingId === address.id ? (
                <>
                  <button
                    className="font-semibold text-red-600 hover:underline"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(address.id)}
                  >
                    Confirm delete
                  </button>
                  <button className="text-slate-500 hover:underline" onClick={() => setConfirmingId(null)}>
                    Cancel
                  </button>
                </>
              ) : (
                <button className="font-medium text-red-600 hover:underline" onClick={() => setConfirmingId(address.id)}>
                  Delete
                </button>
              )}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}