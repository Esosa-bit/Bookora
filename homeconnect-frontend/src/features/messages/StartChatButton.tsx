import { useMutation } from '@tanstack/react-query';
import { MessageCircle } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { toast } from 'sonner';
import { getErrorMessage } from '@/api/client';
import { startAboutRequest, startWithBusiness } from '@/api/messages';
import { Button } from '@/components/Button';
import { useAuth } from '@/hooks/useAuth';

interface StartChatButtonProps {
  /** For customers: the business to message. */
  businessId?: string;
  /** Ties the conversation to a request (a question before accepting). Required for businesses. */
  requestId?: string;
  label: string;
  variant?: 'primary' | 'secondary';
}

export function StartChatButton({ businessId, requestId, label, variant = 'secondary' }: StartChatButtonProps) {
  const { user } = useAuth();
  const navigate = useNavigate();

  const mutation = useMutation({
    mutationFn: async (): Promise<string> => {
      if (user?.role === 'customer' && businessId) return startWithBusiness(businessId, requestId);
      if (user?.role === 'business' && requestId) return startAboutRequest(requestId);
      throw new Error('Not available');
    },
    onSuccess: (conversationId) => {
      const suffix = requestId ? `?request=${requestId}` : '';
      navigate(`/${user?.role}/messages/${conversationId}${suffix}`);
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const allowed = (user?.role === 'customer' && Boolean(businessId)) || (user?.role === 'business' && Boolean(requestId));
  if (!allowed) return null;

  return (
    <Button variant={variant} loading={mutation.isPending} onClick={() => mutation.mutate()}>
      <MessageCircle className="h-4 w-4" /> {label}
    </Button>
  );
}