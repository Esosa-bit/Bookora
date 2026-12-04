import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { toast } from 'sonner';
import { fetchSettings, saveSettings } from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { settingsFormSchema, type SettingsFormValues } from '@/schemas/admin';

function SettingsForm({ initial }: { initial: SettingsFormValues }) {
  const queryClient = useQueryClient();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<SettingsFormValues>({ resolver: zodResolver(settingsFormSchema), defaultValues: initial });
  const save = useMutation({
    mutationFn: saveSettings,
    onSuccess: () => {
      toast.success('Settings saved');
      void queryClient.invalidateQueries({ queryKey: ['admin', 'settings'] });
      void queryClient.invalidateQueries({ queryKey: ['public-settings'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  return (
    <form onSubmit={handleSubmit((values) => save.mutate(values))} className="max-w-xl space-y-4 rounded-2xl border border-slate-200 bg-white p-5" noValidate>
      <FormField label="Site name" error={errors.siteName?.message} {...register('siteName')} />
      <FormField label="Support email (shown on the Contact page)" type="email" error={errors.supportEmail?.message} {...register('supportEmail')} />
      <FormField label="Support phone (shown on the Contact page)" error={errors.supportPhone?.message} {...register('supportPhone')} />
      <FormField label="Office address (shown on the Contact page)" error={errors.officeAddress?.message} {...register('officeAddress')} />
      <Button type="submit" loading={save.isPending}>Save settings</Button>
      <p className="text-xs text-slate-500">
        The commission rate is on <strong>Payments and commission</strong>. Plan prices are on <strong>Plans and featured listings</strong>.
      </p>
    </form>
  );
}

export function AdminSettingsPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['admin', 'settings'], queryFn: fetchSettings });
  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Platform settings</h1>
      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && <SettingsForm initial={data} />}
    </section>
  );
}