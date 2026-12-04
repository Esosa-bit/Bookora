import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useNavigate, useSearchParams } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { LocationFields } from '@/components/LocationFields';
import { SelectField } from '@/components/SelectField';
import { AuthCard } from '@/features/auth/AuthCard';
import { useAuth } from '@/hooks/useAuth';
import { roleHome } from '@/lib/roles';
import { registerSchema, type RegisterFormValues } from '@/schemas/auth';

const roleOptions = [
  { value: 'customer', label: 'I need a service' },
  { value: 'business', label: 'I offer services' },
] as const;

export function RegisterPage() {
  const { user, signup } = useAuth();
  const navigate = useNavigate();
  const [params] = useSearchParams();

  const {
    register,
    handleSubmit,
    watch,
    setValue,
    formState: { errors },
  } = useForm<RegisterFormValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      role: params.get('role') === 'business' ? 'business' : 'customer',
      fullName: '',
      email: '',
      phone: '',
      password: '',
      confirmPassword: '',
      stateId: 0,
      lgaId: 0,
      neighbourhood: '',
      businessName: '',
      businessType: 'individual',
      address: '',
    },
  });

  const role = watch('role');
  const stateId = watch('stateId');
  const lgaId = watch('lgaId');

  const mutation = useMutation({
    mutationFn: (values: RegisterFormValues) =>
      signup({
        role: values.role,
        fullName: values.fullName,
        email: values.email,
        phone: values.phone,
        password: values.password,
        stateId: values.stateId,
        lgaId: values.lgaId,
        neighbourhood: values.neighbourhood,
        ...(values.role === 'business'
          ? { businessName: values.businessName, businessType: values.businessType, address: values.address }
          : {}),
      }),
    onSuccess: (created) => {
      toast.success('Account created! Check your email to verify your address.');
      navigate(roleHome[created.role], { replace: true });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (user) return <Navigate to={roleHome[user.role]} replace />;

  return (
    <AuthCard title="Create your account" subtitle="Join Bookora in a minute.">
      <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
        <div className="grid grid-cols-2 gap-3">
          {roleOptions.map((option) => (
            <label key={option.value} className="cursor-pointer">
              <input type="radio" value={option.value} className="peer sr-only" {...register('role')} />
              <span className="block rounded-xl border border-slate-300 p-3 text-center text-sm font-medium text-slate-700 peer-checked:border-brand-600 peer-checked:bg-brand-50 peer-checked:text-brand-800 peer-focus-visible:ring-2 peer-focus-visible:ring-brand-500">
                {option.label}
              </span>
            </label>
          ))}
        </div>

        <FormField label="Full name" autoComplete="name" error={errors.fullName?.message} {...register('fullName')} />
        <FormField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <FormField
          label="Phone number"
          type="tel"
          autoComplete="tel"
          placeholder="08031234567"
          error={errors.phone?.message}
          {...register('phone')}
        />

        {role === 'business' && (
          <>
            <FormField
              label="Business name"
              placeholder="e.g. The Glow Studio"
              error={errors.businessName?.message}
              {...register('businessName')}
            />
            <SelectField label="I am registering as" error={errors.businessType?.message} {...register('businessType')}>
              <option value="individual">An individual artisan</option>
              <option value="registered_company">A registered company</option>
            </SelectField>
          </>
        )}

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

        {role === 'business' && (
          <FormField
            label="Business street address"
            autoComplete="street-address"
            error={errors.address?.message}
            {...register('address')}
          />
        )}

        <FormField
          label="Password"
          type="password"
          autoComplete="new-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <FormField
          label="Confirm password"
          type="password"
          autoComplete="new-password"
          error={errors.confirmPassword?.message}
          {...register('confirmPassword')}
        />
        <Button type="submit" loading={mutation.isPending} className="w-full">
          Create account
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        Already have an account?{' '}
        <Link to="/login" className="font-medium text-brand-700 hover:underline">
          Log in
        </Link>
      </p>
    </AuthCard>
  );
}