import { useQuery } from '@tanstack/react-query';
import { CheckCircle2, Loader2, XCircle } from 'lucide-react';
import { Link, useSearchParams } from 'react-router-dom';
import { verifyEmailRequest } from '@/api/auth';
import { getErrorMessage } from '@/api/client';
import { AuthCard } from '@/features/auth/AuthCard';
import { useAuth } from '@/hooks/useAuth';

export function VerifyEmailPage() {
  const [params] = useSearchParams();
  const token = params.get('token');
  const { user, reloadUser } = useAuth();

  // useQuery (not an effect) so React StrictMode can't consume the one-time token twice.
  const { isPending, isError, error } = useQuery({
    queryKey: ['verify-email', token],
    queryFn: async () => {
      await verifyEmailRequest(token ?? '');
      if (user) await reloadUser().catch(() => undefined);
      return true;
    },
    enabled: Boolean(token),
    retry: false,
    staleTime: Infinity,
  });

  return (
    <AuthCard title="Email verification">
      {!token && (
        <p className="flex items-center gap-2 text-sm text-red-600">
          <XCircle className="h-4 w-4" /> This verification link is missing its token.
        </p>
      )}
      {token && isPending && (
        <p className="flex items-center gap-2 text-sm text-slate-600">
          <Loader2 className="h-4 w-4 animate-spin" /> Verifying…
        </p>
      )}
      {token && isError && (
        <p className="flex items-start gap-2 text-sm text-red-600">
          <XCircle className="mt-0.5 h-4 w-4 shrink-0" /> {getErrorMessage(error)}
        </p>
      )}
      {token && !isPending && !isError && (
        <p className="flex items-center gap-2 text-sm font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" /> Your email has been verified.
        </p>
      )}
      <Link to="/" className="mt-6 inline-block text-sm font-medium text-brand-700 hover:underline">
        Continue to Bookora
      </Link>
    </AuthCard>
  );
}