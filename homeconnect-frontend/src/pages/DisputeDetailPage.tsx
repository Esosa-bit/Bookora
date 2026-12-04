import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { ExternalLink, FileText, Loader2, Paperclip } from 'lucide-react';
import { useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { toast } from 'sonner';
import { assignDispute, fetchDispute, fetchEvidenceUrl, postDisputeMessage, resolveDispute, uploadDisputeEvidence } from '@/api/disputes';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { StatusBadge } from '@/components/StatusBadge';
import { TextAreaField } from '@/components/TextAreaField';
import { DISPUTE_CATEGORY_LABELS, DISPUTE_STATUS_LABELS, disputeTone, OUTCOME_LABELS } from '@/lib/trustLabels';
import type { DisputeFull, Outcome } from '@/types/trust';

type Role = 'customer' | 'business' | 'admin';
const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export function DisputeDetailPage({ role }: { role: Role }) {
  const { id = '' } = useParams();
  const queryClient = useQueryClient();
  const queryKey = ['disputes', role, id];
  const fileInput = useRef<HTMLInputElement>(null);
  const [message, setMessage] = useState('');
  const [outcome, setOutcome] = useState<Outcome>('shared');
  const [resolution, setResolution] = useState('');

  const { data, isPending, isError, error } = useQuery({ queryKey, queryFn: () => fetchDispute(role, id), retry: false });

  const onFull = (full: DisputeFull) => queryClient.setQueryData(queryKey, full);
  const onError = (err: unknown) => toast.error(getErrorMessage(err));
  const refresh = () => queryClient.invalidateQueries({ queryKey: ['disputes'] });

  const send = useMutation({
    mutationFn: () => postDisputeMessage(role, id, message.trim()),
    onSuccess: (full) => {
      setMessage('');
      onFull(full);
    },
    onError,
  });
  const upload = useMutation({
    mutationFn: (file: File) => uploadDisputeEvidence(id, file),
    onSuccess: (full) => {
      toast.success('File added');
      onFull(full);
    },
    onError,
  });
  const take = useMutation({
    mutationFn: () => assignDispute(id),
    onSuccess: () => {
      toast.success('You are now reviewing this dispute');
      void refresh();
    },
    onError,
  });
  const decide = useMutation({
    mutationFn: () => resolveDispute(id, { outcome, resolution: resolution.trim() }),
    onSuccess: () => {
      toast.success('Decision recorded');
      void refresh();
    },
    onError,
  });

  async function openEvidence(evidenceId: string) {
    // Open the tab inside the click so pop-up blockers allow it, then point it at the short-lived link.
    const tab = window.open('about:blank', '_blank');
    try {
      const url = await fetchEvidenceUrl(role, id, evidenceId);
      if (tab) {
        tab.opener = null;
        tab.location.href = url;
      }
    } catch (err) {
      tab?.close();
      onError(err);
    }
  }

  function chooseFile(file: File | undefined) {
    if (!file) return;
    if (!ALLOWED.includes(file.type)) return void toast.error('Use a JPG, PNG, WebP or PDF file');
    if (file.size > MAX_BYTES) return void toast.error('Files must be smaller than 5 MB');
    upload.mutate(file);
  }

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) {
    return (
      <div className="space-y-2">
        <p className="text-sm text-red-600">{getErrorMessage(error)}</p>
        <Link to={`/${role}/disputes`} className="text-sm font-medium text-brand-700 hover:underline">
          Back to disputes
        </Link>
      </div>
    );
  }

  const { dispute, messages, evidence } = data;
  const resolved = dispute.status === 'resolved';
  const isAdmin = role === 'admin';

  return (
    <section className="space-y-6">
      <Link to={`/${role}/disputes`} className="text-sm font-medium text-brand-700 hover:underline">
        ← Disputes
      </Link>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-bold text-brand-900">{dispute.bookingTitle}</h1>
            <p className="text-sm text-slate-600">
              {DISPUTE_CATEGORY_LABELS[dispute.category] ?? dispute.category} · opened by the {dispute.openerRole}
            </p>
            <p className="text-xs text-slate-500">
              {dispute.customerName} and {dispute.businessName}
            </p>
          </div>
          <StatusBadge label={DISPUTE_STATUS_LABELS[dispute.status]} tone={disputeTone(dispute.status)} />
        </div>
        <p className="whitespace-pre-line text-slate-700">{dispute.description}</p>
        {dispute.assignedToName && <p className="text-xs text-slate-500">Being reviewed by {dispute.assignedToName}</p>}
      </div>

      {resolved && dispute.outcome && (
        <div className="space-y-1 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
          <p className="font-semibold">{OUTCOME_LABELS[dispute.outcome]}</p>
          <p className="whitespace-pre-line">{dispute.resolution}</p>
          <p className="text-xs">A decision records what our team concluded. Any refund is handled separately and is never automatic.</p>
        </div>
      )}

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold text-brand-900">Evidence</h2>
          {!isAdmin && !resolved && (
            <>
              <input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp,application/pdf" className="hidden" onChange={(e) => { chooseFile(e.target.files?.[0]); e.target.value = ''; }} />
              <Button variant="secondary" loading={upload.isPending} onClick={() => fileInput.current?.click()}>
                <Paperclip className="h-4 w-4" /> Add a photo or PDF
              </Button>
            </>
          )}
        </div>
        {evidence.length === 0 ? (
          <p className="text-sm text-slate-500">No files yet. Files are private and only the two sides and our team can open them.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm">
            {evidence.map((file) => (
              <li key={file.id} className="flex items-center justify-between gap-3 py-2">
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate">{file.originalName}</span>
                  <span className="shrink-0 text-xs text-slate-500">by {file.uploadedByName}</span>
                </span>
                <button className="inline-flex items-center gap-1 font-medium text-brand-700 hover:underline" onClick={() => void openEvidence(file.id)}>
                  View <ExternalLink className="h-3.5 w-3.5" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-brand-900">Conversation</h2>
        {messages.length === 0 && <p className="text-sm text-slate-500">No messages yet.</p>}
        <ul className="space-y-3">
          {messages.map((item) => (
            <li key={item.id} className={`rounded-xl p-3 text-sm ${item.authorRole === 'admin' ? 'bg-brand-50' : 'bg-slate-50'}`}>
              <p className="text-xs font-semibold text-slate-700">
                {item.authorName} <span className="font-normal text-slate-500">· {new Date(item.createdAt).toLocaleString('en-NG', { dateStyle: 'medium', timeStyle: 'short' })}</span>
              </p>
              <p className="whitespace-pre-line text-slate-800">{item.body}</p>
            </li>
          ))}
        </ul>
        {!resolved && (
          <div className="space-y-2">
            <TextAreaField label="Add a message" rows={3} value={message} maxLength={2000} onChange={(event) => setMessage(event.target.value)} />
            <Button loading={send.isPending} disabled={!message.trim()} onClick={() => send.mutate()}>
              Send message
            </Button>
          </div>
        )}
      </div>

      {isAdmin && !resolved && (
        <div className="space-y-4 rounded-2xl border border-brand-200 bg-brand-50/50 p-5">
          <h2 className="font-semibold text-brand-900">Admin actions</h2>
          {dispute.status === 'open' && (
            <Button loading={take.isPending} onClick={() => take.mutate()}>
              Take this dispute
            </Button>
          )}
          <div className="space-y-3">
            <SelectField label="Decision" value={outcome} onChange={(event) => setOutcome(event.target.value as Outcome)}>
              {(Object.keys(OUTCOME_LABELS) as Outcome[]).map((value) => (
                <option key={value} value={value}>
                  {OUTCOME_LABELS[value]}
                </option>
              ))}
            </SelectField>
            <TextAreaField label="Explain the decision (both sides will read this)" value={resolution} onChange={(event) => setResolution(event.target.value)} />
            <Button
              loading={decide.isPending}
              onClick={() => (resolution.trim().length < 10 ? toast.error('Explain the decision in at least 10 characters.') : decide.mutate())}
            >
              Record decision
            </Button>
            <p className="text-xs text-slate-600">
              Recording a decision does not move money. To refund, use{' '}
              <Link to="/admin/payments" className="font-medium text-brand-700 underline">
                Payments and commission
              </Link>
              .
            </p>
          </div>
        </div>
      )}
    </section>
  );
}