import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Paperclip, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { fetchPublicBusiness } from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { fetchAddresses } from '@/api/customer';
import { createRequest, uploadRequestMedia } from '@/api/requests';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { TextAreaField } from '@/components/TextAreaField';
import { useCatalog } from '@/hooks/useCatalog';
import { PREFERRED_TIME_LABELS } from '@/lib/jobLabels';
import { toKobo } from '@/lib/money';
import { todayInLagos } from '@/lib/schedule';
import { requestFormSchema, type RequestFormValues } from '@/schemas/request';
import type { PreferredTime } from '@/types/jobs';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/quicktime', 'video/webm'];
const IMAGE_MAX = 5 * 1024 * 1024;
const VIDEO_MAX = 25 * 1024 * 1024;

export function RequestFormPage() {
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [params] = useSearchParams();
  const businessId = params.get('businessId');
  const presetServiceId = Number(params.get('serviceId')) || 0;

  const catalog = useCatalog();
  const addresses = useQuery({ queryKey: ['customer', 'addresses'], queryFn: fetchAddresses });
  const target = useQuery({
    queryKey: ['public-business', businessId],
    queryFn: () => fetchPublicBusiness(businessId ?? ''),
    enabled: Boolean(businessId),
    retry: false,
  });
  const [files, setFiles] = useState<File[]>([]);

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RequestFormValues>({
    resolver: zodResolver(requestFormSchema),
    defaultValues: {
      categoryId: 0,
      serviceId: 0,
      addressId: '',
      title: '',
      description: '',
      preferredDate: '',
      preferredTime: 'flexible',
      budgetMin: '',
      budgetMax: '',
      budgetFlexible: false,
      isEmergency: false,
    },
  });

  const categoryId = watch('categoryId');
  const serviceId = watch('serviceId');
  const services = catalog.data?.find((category) => category.id === categoryId)?.services ?? [];

  // Pre-fill the service when the customer came from a business profile or search result.
  useEffect(() => {
    if (!presetServiceId || !catalog.data) return;
    const category = catalog.data.find((item) => item.services.some((service) => service.id === presetServiceId));
    if (category) {
      setValue('categoryId', category.id);
      setValue('serviceId', presetServiceId);
    }
  }, [catalog.data, presetServiceId, setValue]);

  // Pre-select the default address.
  useEffect(() => {
    const list = addresses.data;
    if (!list || list.length === 0) return;
    setValue('addressId', (list.find((address) => address.isDefault) ?? list[0])?.id ?? '');
  }, [addresses.data, setValue]);

  function addFiles(list: FileList | null) {
    if (!list) return;
    const next = [...files];
    for (const file of Array.from(list)) {
      const isImage = IMAGE_TYPES.includes(file.type);
      const isVideo = VIDEO_TYPES.includes(file.type);
      if (!isImage && !isVideo) {
        toast.error(`${file.name}: use a JPG, PNG or WebP photo, or an MP4, MOV or WebM video.`);
      } else if (isImage && file.size > IMAGE_MAX) {
        toast.error(`${file.name}: photos must be under 5 MB.`);
      } else if (isVideo && file.size > VIDEO_MAX) {
        toast.error(`${file.name}: videos must be under 25 MB.`);
      } else if (isImage && next.filter((f) => IMAGE_TYPES.includes(f.type)).length >= 6) {
        toast.error('You can attach up to 6 photos.');
      } else if (isVideo && next.some((f) => VIDEO_TYPES.includes(f.type))) {
        toast.error('You can attach one video.');
      } else {
        next.push(file);
      }
    }
    setFiles(next);
  }

  const mutation = useMutation({
    mutationFn: async (values: RequestFormValues) => {
      const created = await createRequest({
        serviceId: values.serviceId,
        addressId: values.addressId,
        title: values.title,
        description: values.description,
        preferredDate: values.preferredDate || null,
        preferredTime: values.preferredTime,
        budgetMinKobo: toKobo(values.budgetMin),
        budgetMaxKobo: toKobo(values.budgetMax),
        budgetFlexible: values.budgetFlexible,
        isEmergency: values.isEmergency,
        targetBusinessId: businessId,
      });
      const failed: string[] = [];
      for (const file of files) {
        try {
          await uploadRequestMedia(created.id, file);
        } catch {
          failed.push(file.name);
        }
      }
      return { ...created, failed };
    },
    onSuccess: ({ id, recipientCount, failed }) => {
      void queryClient.invalidateQueries({ queryKey: ['customer', 'requests'] });
      if (recipientCount === 0) {
        toast.warning('Request saved, but no professionals cover this service in your area yet.');
      } else {
        toast.success(`Request sent to ${recipientCount} professional${recipientCount === 1 ? '' : 's'}.`);
      }
      if (failed.length > 0) toast.error(`These files could not be uploaded: ${failed.join(', ')}`);
      navigate(`/customer/requests/${id}`, { replace: true });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <section className="mx-auto max-w-2xl space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Request an appointment or service</h1>
        <p className="text-sm text-slate-600">Tell the professional which service you want and when you would like to book. They can respond to your request.</p>
      </div>

      {businessId && (
        <p className="rounded-xl bg-brand-50 p-3 text-sm text-brand-900">
          {target.data
            ? `This request will be sent only to ${target.data.businessName}.`
            : target.isError
              ? 'That business could not be found. Your request will go to matching professionals instead.'
              : 'Loading business…'}
        </p>
      )}

      <form
        onSubmit={handleSubmit((values) => mutation.mutate(values))}
        className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5"
        noValidate
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <SelectField
            label="Service category"
            value={categoryId || ''}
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
            label="Service needed"
            value={serviceId || ''}
            disabled={!categoryId}
            error={errors.serviceId?.message}
            onChange={(event) => setValue('serviceId', Number(event.target.value) || 0, { shouldValidate: true })}
          >
            <option value="">{categoryId ? 'Select service' : 'Choose a category first'}</option>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {service.name}
              </option>
            ))}
          </SelectField>
        </div>

        <FormField
          label="Service or appointment title"
          placeholder="e.g. Gel-X set with French tips"
          error={errors.title?.message}
          {...register('title')}
        />
        <TextAreaField
          label="Describe the service you want"
          placeholder="Share your preferred style, length, colour or other details the professional should know."
          error={errors.description?.message}
          {...register('description')}
        />

        <div>
          <SelectField label="Where would you like the appointment?" error={errors.addressId?.message} {...register('addressId')}>
            <option value="">{addresses.isPending ? 'Loading addresses…' : 'Select an address'}</option>
            {addresses.data?.map((address) => (
              <option key={address.id} value={address.id}>
                {address.label}: {address.neighbourhood}, {address.lgaName}, {address.stateName}
              </option>
            ))}
          </SelectField>
          {addresses.data?.length === 0 && (
            <p className="mt-1 text-xs text-amber-700">
              You have no saved address yet.{' '}
              <Link to="/customer/addresses" className="font-semibold underline">
                Add one first
              </Link>
              .
            </p>
          )}
          <p className="mt-1 text-xs text-slate-500">Professionals see only your neighbourhood until you accept a quotation.</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Preferred date (optional)"
            type="date"
            min={todayInLagos()}
            error={errors.preferredDate?.message}
            {...register('preferredDate')}
          />
          <SelectField label="Preferred time" {...register('preferredTime')}>
            {(Object.keys(PREFERRED_TIME_LABELS) as PreferredTime[]).map((time) => (
              <option key={time} value={time}>
                {PREFERRED_TIME_LABELS[time]}
              </option>
            ))}
          </SelectField>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <FormField
            label="Minimum budget, ₦ (optional)"
            inputMode="numeric"
            error={errors.budgetMin?.message}
            {...register('budgetMin')}
          />
          <FormField
            label="Maximum budget, ₦ (optional)"
            inputMode="numeric"
            error={errors.budgetMax?.message}
            {...register('budgetMax')}
          />
        </div>

        <div className="space-y-2 text-sm text-slate-700">
          <label className="flex items-center gap-2">
            <input type="checkbox" {...register('budgetFlexible')} /> My budget is flexible
          </label>
          <label className="flex items-start gap-2">
            <input type="checkbox" className="mt-1" {...register('isEmergency')} />
            <span>
              This request is time-sensitive
              <span className="block text-xs text-slate-500">Your request will be prioritised with professionals who accept urgent requests.</span>
            </span>
          </label>
        </div>

        <div>
          <p className="mb-1 text-sm font-medium text-slate-700">Photos and video (optional)</p>
          <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-dashed border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50">
            <Paperclip className="h-4 w-4" /> Add files
            <input
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp,video/mp4,video/quicktime,video/webm"
              className="hidden"
              onChange={(event) => {
                addFiles(event.target.files);
                event.target.value = '';
              }}
            />
          </label>
          <p className="mt-1 text-xs text-slate-500">Up to 6 photos (5 MB each) and 1 video (25 MB). Only matching professionals can see them.</p>
          {files.length > 0 && (
            <ul className="mt-2 space-y-1 text-sm">
              {files.map((file) => (
                <li key={`${file.name}-${file.size}`} className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-1.5">
                  <span className="truncate">{file.name}</span>
                  <button
                    type="button"
                    aria-label={`Remove ${file.name}`}
                    className="text-slate-400 hover:text-red-600"
                    onClick={() => setFiles((current) => current.filter((item) => item !== file))}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>

        <Button type="submit" loading={mutation.isPending} className="w-full sm:w-auto">
          Send request
        </Button>
      </form>
    </section>
  );
}