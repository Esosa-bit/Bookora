import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Building2 } from 'lucide-react';
import { useRef } from 'react';
import { toast } from 'sonner';
import { uploadLogo } from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import type { BusinessProfile } from '@/types/domain';

const MAX_BYTES = 5 * 1024 * 1024;

export function LogoUploader({ business }: { business: BusinessProfile }) {
  const queryClient = useQueryClient();
  const inputRef = useRef<HTMLInputElement>(null);

  const mutation = useMutation({
    mutationFn: uploadLogo,
    onSuccess: () => {
      toast.success('Logo updated');
      void queryClient.invalidateQueries({ queryKey: ['business', 'me'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function handleFile(file: File | undefined) {
    if (!file) return;
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
      toast.error('Logo must be a JPG, PNG or WebP image');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('Logo must be smaller than 5 MB');
      return;
    }
    mutation.mutate(file);
  }

  return (
    <div className="flex items-center gap-4 rounded-2xl border border-slate-200 bg-white p-5">
      {business.logoUrl ? (
        <img src={business.logoUrl} alt={`${business.businessName} logo`} className="h-20 w-20 rounded-xl object-cover" />
      ) : (
        <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
          <Building2 className="h-8 w-8" />
        </div>
      )}
      <div>
        <p className="font-semibold text-slate-900">Business logo</p>
        <p className="mb-2 text-xs text-slate-500">JPG, PNG or WebP, up to 5 MB.</p>
        <input
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="hidden"
          onChange={(event) => {
            handleFile(event.target.files?.[0]);
            event.target.value = ''; // lets the same file be chosen again
          }}
        />
        <Button variant="secondary" loading={mutation.isPending} onClick={() => inputRef.current?.click()}>
          {business.logoUrl ? 'Change logo' : 'Upload logo'}
        </Button>
      </div>
    </div>
  );
}