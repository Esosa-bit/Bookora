import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { updateOwnBusiness } from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { LocationFields } from '@/components/LocationFields';
import { SelectField } from '@/components/SelectField';
import { TextAreaField } from '@/components/TextAreaField';
import { businessFormSchema, type BusinessFormValues } from '@/schemas/business';
import type { BusinessProfile } from '@/types/domain';

export function BusinessProfileForm({ business }: { business: BusinessProfile }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<BusinessFormValues>({
    resolver: zodResolver(businessFormSchema),
    defaultValues: {
      businessName: business.businessName,
      businessType: business.businessType,
      description: business.description ?? '',
      yearsExperience: business.yearsExperience,
      contactPhone: business.contactPhone,
      contactEmail: business.contactEmail ?? '',
      stateId: business.stateId,
      lgaId: business.lgaId,
      neighbourhood: business.neighbourhood,
      address: business.address,
    },
  });

  const mutation = useMutation({
    mutationFn: updateOwnBusiness,
    onSuccess: (result) => {
      toast.success('Business profile saved');
      if (result.coverageReset) {
        toast.info('Your location changed, so your service coverage was reset. Please review it below.');
      }
      void queryClient.invalidateQueries({ queryKey: ['business'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form
      onSubmit={handleSubmit((values) => mutation.mutate(values))}
      className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5"
      noValidate
    >
      <h2 className="font-semibold text-brand-900">Business details</h2>

      <FormField label="Business name" error={errors.businessName?.message} {...register('businessName')} />
      <SelectField label="Business type" error={errors.businessType?.message} {...register('businessType')}>
        <option value="individual">Individual artisan</option>
        <option value="registered_company">Registered company</option>
      </SelectField>
      <TextAreaField
        label="About your business"
        placeholder="What you do, your specialities, how you work…"
        error={errors.description?.message}
        {...register('description')}
      />
      <FormField
        label="Years of experience"
        type="number"
        min={0}
        error={errors.yearsExperience?.message}
        {...register('yearsExperience', { valueAsNumber: true })}
      />

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Contact phone" type="tel" error={errors.contactPhone?.message} {...register('contactPhone')} />
        <FormField
          label="Contact email (optional)"
          type="email"
          error={errors.contactEmail?.message}
          {...register('contactEmail')}
        />
      </div>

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
      <FormField label="Business street address" error={errors.address?.message} {...register('address')} />

      <Button type="submit" loading={mutation.isPending}>
        Save profile
      </Button>
    </form>
  );
}