import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { fetchCustomerProfile, updateCustomerProfile } from '@/api/customer';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { LocationFields } from '@/components/LocationFields';
import { useAuth } from '@/hooks/useAuth';
import { profileFormSchema, type ProfileFormValues } from '@/schemas/customer';
import type { CustomerProfile } from '@/types/domain';

function ProfileForm({ profile }: { profile: CustomerProfile }) {
  const queryClient = useQueryClient();
  const { reloadUser } = useAuth();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ProfileFormValues>({
    resolver: zodResolver(profileFormSchema),
    defaultValues: {
      fullName: profile.fullName,
      phone: profile.phone,
      stateId: profile.stateId,
      lgaId: profile.lgaId,
      neighbourhood: profile.neighbourhood,
    },
  });

  const mutation = useMutation({
    mutationFn: updateCustomerProfile,
    onSuccess: async () => {
      toast.success('Profile updated');
      await queryClient.invalidateQueries({ queryKey: ['customer', 'profile'] });
      await reloadUser().catch(() => undefined); // refresh the name shown across the app
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
      noValidate
    >
      <FormField label="Full name" error={errors.fullName?.message} {...register('fullName')} />
      <FormField label="Email (cannot be changed)" value={profile.email} disabled readOnly />
      <FormField label="Phone number" type="tel" error={errors.phone?.message} {...register('phone')} />

      <LocationFields
        stateId={watch('stateId')}
        lgaId={watch('lgaId')}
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

      <Button type="submit" loading={mutation.isPending}>
        Save changes
      </Button>
    </form>
  );
}

export function CustomerProfilePage() {
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['customer', 'profile'],
    queryFn: fetchCustomerProfile,
  });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Profile</h1>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && <ProfileForm profile={data} />}
    </section>
  );
}