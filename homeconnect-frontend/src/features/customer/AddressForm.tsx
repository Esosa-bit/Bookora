import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createAddress, updateAddress } from '@/api/customer';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { LocationFields } from '@/components/LocationFields';
import { addressFormSchema, type AddressFormValues } from '@/schemas/customer';
import type { Address } from '@/types/domain';

interface AddressFormProps {
  address?: Address;
  onDone: () => void;
}

export function AddressForm({ address, onDone }: AddressFormProps) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<AddressFormValues>({
    resolver: zodResolver(addressFormSchema),
    defaultValues: {
      label: address?.label ?? '',
      stateId: address?.stateId ?? 0,
      lgaId: address?.lgaId ?? 0,
      neighbourhood: address?.neighbourhood ?? '',
      streetAddress: address?.streetAddress ?? '',
      landmark: address?.landmark ?? '',
      isDefault: address?.isDefault ?? false,
    },
  });

  const stateId = watch('stateId');
  const lgaId = watch('lgaId');

  const mutation = useMutation({
    mutationFn: (values: AddressFormValues) =>
      address ? updateAddress(address.id, values) : createAddress(values),
    onSuccess: () => {
      toast.success(address ? 'Address updated' : 'Address saved');
      void queryClient.invalidateQueries({ queryKey: ['customer', 'addresses'] });
      onDone();
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
      noValidate
    >
      <h2 className="font-semibold text-brand-900">{address ? 'Edit address' : 'Add a service address'}</h2>

      <FormField label="Label" placeholder="Home, Office, Family house…" error={errors.label?.message} {...register('label')} />

      <LocationFields
        stateId={stateId}
        lgaId={lgaId}
        onLocationChange={(newState, newLga) => {
          setValue('stateId', newState, { shouldValidate: true });
          setValue('lgaId', newLga, { shouldValidate: newLga > 0 });
        }}
        neighbourhoodField={register('neighbourhood')}
        errors={{
          stateId: errors.stateId?.message,
          lgaId: errors.lgaId?.message,
          neighbourhood: errors.neighbourhood?.message,
        }}
      />

      <FormField label="Street address" error={errors.streetAddress?.message} {...register('streetAddress')} />
      <FormField label="Landmark (optional)" error={errors.landmark?.message} {...register('landmark')} />

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" className="h-4 w-4 rounded border-slate-300" {...register('isDefault')} />
        Make this my default address
      </label>

      <div className="flex gap-2">
        <Button type="submit" loading={mutation.isPending}>
          Save address
        </Button>
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}