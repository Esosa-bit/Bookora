import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  fetchDocumentUrl,
  fetchVerificationDetail,
  fetchVerificationRequests,
  reviewVerification,
} from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { TextAreaField } from '@/components/TextAreaField';
import { BADGE_LABELS, DOC_TYPE_LABELS } from '@/lib/labels';

const AWARDABLE = ['identity_verified', 'business_verified', 'certified_professional'] as const;

function RequestDetail({ id, onReviewed }: { id: string; onReviewed: () => void }) {
  const queryClient = useQueryClient();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admin', 'verification', id],
    queryFn: () => fetchVerificationDetail(id),
  });
  const [badges, setBadges] = useState<string[]>([]);
  const [notes, setNotes] = useState('');

  const review = useMutation({
    mutationFn: (decision: 'approve' | 'reject') => reviewVerification(id, { decision, badges, notes }),
    onSuccess: () => {
      toast.success('Review recorded');
      void queryClient.invalidateQueries({ queryKey: ['admin'] });
      onReviewed();
    },
    onError: (err) => toast.error(getErrorMessage(err)),
  });

  async function openDocument(documentId: string) {
    // Open the tab immediately (inside the click) so pop-up blockers allow it, then point it at the signed link.
    const tab = window.open('about:blank', '_blank');
    try {
      const url = await fetchDocumentUrl(documentId);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      }
    } catch (err) {
      tab?.close();
      toast.error(getErrorMessage(err));
    }
  }

  function decide(decision: 'approve' | 'reject') {
    if (decision === 'approve' && badges.length === 0) {
      toast.error('Select at least one badge to award');
      return;
    }
    if (decision === 'reject' && !notes.trim()) {
      toast.error('Write a reason so the business knows what to fix');
      return;
    }
    review.mutate(decision);
  }

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  const { business, documents, request } = data;
  const isPendingRequest = request.status === 'pending';

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="text-lg font-semibold text-brand-900">{business.businessName}</h2>
        <p className="text-sm text-slate-600">
          {business.businessType === 'registered_company' ? 'Registered company' : 'Individual artisan'} ·{' '}
          {business.lgaName}, {business.stateName}
        </p>
      </div>

      <ul className="divide-y divide-slate-100">
        {documents.map((doc) => (
          <li key={doc.id} className="flex items-center justify-between gap-3 py-2 text-sm">
            <span className="truncate">
              <strong>{DOC_TYPE_LABELS[doc.docType]}</strong>: {doc.originalName}
            </span>
            <button
              className="inline-flex shrink-0 items-center gap-1 font-medium text-brand-700 hover:underline"
              onClick={() => void openDocument(doc.id)}
            >
              View <ExternalLink className="h-3.5 w-3.5" />
            </button>
          </li>
        ))}
      </ul>
      <p className="text-xs text-slate-500">Document links expire after 5 minutes and every view is logged.</p>

      {isPendingRequest ? (
        <>
          <fieldset className="space-y-2">
            <legend className="text-sm font-medium text-slate-700">Badges to award (only what you actually checked)</legend>
            {AWARDABLE.map((badge) => (
              <label key={badge} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={badges.includes(badge)}
                  onChange={() =>
                    setBadges((current) => (current.includes(badge) ? current.filter((b) => b !== badge) : [...current, badge]))
                  }
                />
                {BADGE_LABELS[badge]}
              </label>
            ))}
          </fieldset>
          <TextAreaField label="Notes (required when rejecting)" value={notes} onChange={(e) => setNotes(e.target.value)} />
          <div className="flex gap-2">
            <Button loading={review.isPending} onClick={() => decide('approve')}>
              Approve
            </Button>
            <Button variant="secondary" loading={review.isPending} onClick={() => decide('reject')}>
              Reject
            </Button>
          </div>
        </>
      ) : (
        <p className="text-sm text-slate-600">
          Decision: <strong>{request.status}</strong>
          {request.reviewNotes && ` · ${request.reviewNotes}`}
        </p>
      )}
    </div>
  );
}

export function AdminVerificationRequestsPage() {
  const [status, setStatus] = useState<'pending' | 'approved' | 'rejected'>('pending');
  const [selected, setSelected] = useState<string | null>(null);

  const { data, isPending, isError, error } = useQuery({
    queryKey: ['admin', 'verification-requests', status],
    queryFn: () => fetchVerificationRequests(status),
  });

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Verification requests</h1>

      <div className="flex gap-2">
        {(['pending', 'approved', 'rejected'] as const).map((value) => (
          <button
            key={value}
            onClick={() => {
              setStatus(value);
              setSelected(null);
            }}
            className={`rounded-full px-3 py-1.5 text-sm font-medium capitalize ${
              status === value ? 'bg-brand-700 text-white' : 'bg-white text-slate-700 ring-1 ring-slate-200'
            }`}
          >
            {value}
          </button>
        ))}
      </div>

      {isPending && <Loader2 className="h-5 w-5 animate-spin text-brand-600" />}
      {isError && <p className="text-sm text-red-600">{getErrorMessage(error)}</p>}
      {data && data.length === 0 && <p className="text-sm text-slate-600">Nothing here.</p>}

      <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
        <ul className="space-y-2">
          {data?.map((item) => (
            <li key={item.id}>
              <button
                onClick={() => setSelected(item.id)}
                className={`w-full rounded-xl border p-3 text-left text-sm ${
                  selected === item.id ? 'border-brand-600 bg-brand-50' : 'border-slate-200 bg-white'
                }`}
              >
                <p className="font-semibold text-slate-900">{item.businessName}</p>
                <p className="text-slate-600">
                  {item.ownerName} · {item.stateName}
                </p>
                <p className="text-xs text-slate-500">{item.documentCount} document(s)</p>
              </button>
            </li>
          ))}
        </ul>
        {selected && <RequestDetail key={selected} id={selected} onReviewed={() => setSelected(null)} />}
      </div>
    </section>
  );
}