import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useForm } from 'react-hook-form';
import { Link, Navigate, useLocation, useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { AuthCard } from '@/features/auth/AuthCard';
import { useAuth } from '@/hooks/useAuth';
import { roleHome } from '@/lib/roles';
import { loginSchema, type LoginFormValues } from '@/schemas/auth';

export function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const from = (location.state as { from?: string } | null)?.from;

  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<LoginFormValues>({ resolver: zodResolver(loginSchema) });

  const mutation = useMutation({
    mutationFn: login,
    onSuccess: (loggedIn) => {
      toast.success(`Welcome back, ${loggedIn.fullName.split(' ')[0]}!`);
      navigate(from ?? roleHome[loggedIn.role], { replace: true });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (user) return <Navigate to={roleHome[user.role]} replace />;

  return (
    <AuthCard title="Log in" subtitle="Welcome back to Bookora.">
      <form onSubmit={handleSubmit((values) => mutation.mutate(values))} className="space-y-4" noValidate>
        <FormField label="Email" type="email" autoComplete="email" error={errors.email?.message} {...register('email')} />
        <FormField
          label="Password"
          type="password"
          autoComplete="current-password"
          error={errors.password?.message}
          {...register('password')}
        />
        <div className="text-right text-sm">
          <Link to="/forgot-password" className="font-medium text-brand-700 hover:underline">
            Forgot password?
          </Link>
        </div>
        <Button type="submit" loading={mutation.isPending} className="w-full">
          Log in
        </Button>
      </form>
      <p className="mt-6 text-center text-sm text-slate-600">
        New here?{' '}
        <Link to="/register" className="font-medium text-brand-700 hover:underline">
          Create an account
        </Link>
      </p>
    </AuthCard>
  );
}