import { useMutation } from '@tanstack/react-query';
import { MailWarning } from 'lucide-react';
import { toast } from 'sonner';
import { resendVerificationRequest } from '@/api/auth';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { useAuth } from '@/hooks/useAuth';

const titles = {
  customer: 'Customer dashboard',
  business: 'Business dashboard',
  admin: 'Admin dashboard',
} as const;

export function RolePlaceholderPage() {
  const { user } = useAuth();
  const resend = useMutation({
    mutationFn: resendVerificationRequest,
    onSuccess: () => toast.success('Verification email sent.'),
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  if (!user) return null;

  return (
    <section className="mx-auto max-w-3xl px-4 py-12">
      <h1 className="text-2xl font-bold text-brand-900">{titles[user.role]}</h1>
      <p className="mt-2 text-slate-600">
        Signed in as <strong>{user.fullName}</strong> ({user.email}) · role: <strong>{user.role}</strong>
      </p>

      {!user.emailVerified && (
        <div className="mt-6 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-2 text-sm text-amber-900">
            <MailWarning className="h-4 w-4 shrink-0" /> Your email isn't verified yet.
          </p>
          <Button variant="secondary" loading={resend.isPending} onClick={() => resend.mutate()}>
            Resend verification email
          </Button>
        </div>
      )}
    </section>
  );
}