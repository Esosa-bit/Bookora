import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { createMyService, updateMyService, type ServiceInput } from '@/api/businessManage';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { TextAreaField } from '@/components/TextAreaField';
import { useCatalog } from '@/hooks/useCatalog';
import { toKobo } from '@/lib/money';
import { PRICING_TYPE_LABELS } from '@/lib/pricing';
import { serviceFormSchema, type ServiceFormValues } from '@/schemas/service';
import type { BusinessServiceItem, PricingType } from '@/types/catalog';

const toNaira = (kobo: number | null) => (kobo === null ? '' : String(kobo / 100));

const HELP: Record<PricingType, string> = {
  fixed: 'One set price for this service.',
  range: 'An estimated range. The final price is confirmed in your quotation.',
  starting: 'A "from" price. Complex jobs may cost more.',
  quote: 'No price shown. Customers request a quotation from you.',
};

export function ServiceForm({ service, onDone }: { service?: BusinessServiceItem; onDone: () => void }) {
  const queryClient = useQueryClient();
  const catalog = useCatalog();
  const editing = Boolean(service);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<ServiceFormValues>({
    resolver: zodResolver(serviceFormSchema),
    defaultValues: {
      categoryId: service?.categoryId ?? 0,
      serviceId: service?.serviceId ?? 0,
      pricingType: service?.pricingType ?? 'range',
      priceMin: toNaira(service?.priceMinKobo ?? null),
      priceMax: toNaira(service?.priceMaxKobo ?? null),
      inspectionFee: toNaira(service?.inspectionFeeKobo ?? null),
      emergencyFee: toNaira(service?.emergencyFeeKobo ?? null),
      materialsIncluded: service?.materialsIncluded ?? false,
      notes: service?.notes ?? '',
      isActive: service?.isActive ?? true,
    },
  });

  const categoryId = watch('categoryId');
  const serviceId = watch('serviceId');
  const pricingType = watch('pricingType');
  const services = catalog.data?.find((category) => category.id === categoryId)?.services ?? [];

  const mutation = useMutation({
    mutationFn: (values: ServiceFormValues) => {
      const payload: ServiceInput = {
        serviceId: values.serviceId,
        pricingType: values.pricingType,
        priceMinKobo: values.pricingType === 'quote' ? null : toKobo(values.priceMin),
        priceMaxKobo: values.pricingType === 'range' ? toKobo(values.priceMax) : null,
        inspectionFeeKobo: toKobo(values.inspectionFee),
        emergencyFeeKobo: toKobo(values.emergencyFee),
        materialsIncluded: values.materialsIncluded,
        notes: values.notes,
        isActive: values.isActive,
      };
      return service ? updateMyService(service.id, payload) : createMyService(payload);
    },
    onSuccess: () => {
      toast.success(editing ? 'Service updated' : 'Service added');
      void queryClient.invalidateQueries({ queryKey: ['business', 'services'] });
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
      <h2 className="font-semibold text-brand-900">{editing ? 'Edit service' : 'Add a service'}</h2>

      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Category"
          value={categoryId || ''}
          disabled={editing}
          error={errors.categoryId?.message}
          onChange={(event) => {
            setValue('categoryId', Number(event.target.value) || 0, { shouldValidate: true });
            setValue('serviceId', 0);
          }}
        >
          <option value="">Select category</option>
          {catalog.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Service"
          value={serviceId || ''}
          disabled={editing || !categoryId}
          error={errors.serviceId?.message}
          onChange={(event) => setValue('serviceId', Number(event.target.value) || 0, { shouldValidate: true })}
        >
          <option value="">{categoryId ? 'Select service' : 'Choose a category first'}</option>
          {services.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </SelectField>
      </div>

      <SelectField label="How do you price it?" error={errors.pricingType?.message} {...register('pricingType')}>
        {(Object.keys(PRICING_TYPE_LABELS) as PricingType[]).map((type) => (
          <option key={type} value={type}>
            {PRICING_TYPE_LABELS[type]}
          </option>
        ))}
      </SelectField>
      <p className="-mt-2 text-xs text-slate-500">{HELP[pricingType]}</p>

      {pricingType !== 'quote' && (
        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label={pricingType === 'range' ? 'Lowest price (₦)' : pricingType === 'starting' ? 'Starting price (₦)' : 'Price (₦)'}
            inputMode="numeric"
            placeholder="e.g. 10000"
            error={errors.priceMin?.message}
            {...register('priceMin')}
          />
          {pricingType === 'range' && (
            <FormField
              label="Highest price (₦)"
              inputMode="numeric"
              placeholder="e.g. 25000"
              error={errors.priceMax?.message}
              {...register('priceMax')}
            />
          )}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Inspection fee, ₦ (optional)"
          inputMode="numeric"
          error={errors.inspectionFee?.message}
          {...register('inspectionFee')}
        />
        <FormField
          label="Emergency call-out fee, ₦ (optional)"
          inputMode="numeric"
          error={errors.emergencyFee?.message}
          {...register('emergencyFee')}
        />
      </div>

      <TextAreaField label="Notes (optional)" error={errors.notes?.message} {...register('notes')} />

      <div className="space-y-2 text-sm text-slate-700">
        <label className="flex items-center gap-2">
          <input type="checkbox" {...register('materialsIncluded')} /> Materials are included in the price
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" {...register('isActive')} /> Show this service to customers
        </label>
      </div>

      <div className="flex gap-2">
        <Button type="submit" loading={mutation.isPending}>
          {editing ? 'Save changes' : 'Add service'}
        </Button>
        <Button type="button" variant="secondary" onClick={onDone}>
          Cancel
        </Button>
      </div>
    </form>
  );
}