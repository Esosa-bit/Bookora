import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileText, Loader2, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  deleteVerificationDocument,
  fetchVerification,
  submitVerification,
  uploadVerificationDocument,
} from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { BusinessBadges, VerificationStatusPill } from '@/components/BusinessBadges';
import { Button } from '@/components/Button';
import { SelectField } from '@/components/SelectField';
import { TextAreaField } from '@/components/TextAreaField';
import { DOC_TYPE_LABELS, type DocType } from '@/lib/labels';
import type { VerificationState } from '@/types/domain';

const MAX_BYTES = 5 * 1024 * 1024;
const ALLOWED = ['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

export function BusinessVerificationPage() {
  const queryClient = useQueryClient();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['business', 'verification'],
    queryFn: fetchVerification,
  });

  const [docType, setDocType] = useState<DocType>('government_id');
  const [file, setFile] = useState<File | null>(null);
  const [inputKey, setInputKey] = useState(0);
  const [note, setNote] = useState('');

  const refresh = () => queryClient.invalidateQueries({ queryKey: ['business'] });
  const onError = (err: unknown) => toast.error(getErrorMessage(err));

  const upload = useMutation({
    mutationFn: (chosen: File) => uploadVerificationDocument(chosen, docType),
    onSuccess: () => {
      toast.success('Document uploaded');
      setFile(null);
      setInputKey((key) => key + 1);
      void refresh();
    },
    onError,
  });

  const remove = useMutation({
    mutationFn: deleteVerificationDocument,
    onSuccess: () => {
      toast.success('Document removed');
      void refresh();
    },
    onError,
  });

  const submit = useMutation({
    mutationFn: () => submitVerification(note),
    onSuccess: () => {
      toast.success('Submitted for review. We will check your documents.');
      void refresh();
    },
    onError,
  });

  function handleUpload() {
    if (!file) return;
    if (!ALLOWED.includes(file.type)) {
      toast.error('Use a JPG, PNG, WebP or PDF file');
      return;
    }
    if (file.size > MAX_BYTES) {
      toast.error('File must be smaller than 5 MB');
      return;
    }
    upload.mutate(file);
  }

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  const state: VerificationState = data;
  const locked = state.verificationStatus === 'pending' || state.verificationStatus === 'suspended';
  const canSubmit = !locked && state.documents.length > 0;

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Verification</h1>
        <p className="mt-1 text-sm text-slate-600">
          Verified businesses earn customer trust. Badges are awarded only after our team reviews your documents.
        </p>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <VerificationStatusPill status={state.verificationStatus} />
          <BusinessBadges badges={state.badges} />
        </div>
      </div>

      {state.verificationStatus === 'rejected' && state.request?.reviewNotes && (
        <div className="rounded-xl bg-red-50 p-4 text-sm text-red-800">
          <p className="font-semibold">Your last request was not approved.</p>
          <p className="mt-1">{state.request.reviewNotes}</p>
          <p className="mt-1">Upload corrected documents below and submit again.</p>
        </div>
      )}
      {state.verificationStatus === 'pending' && (
        <p className="rounded-xl bg-amber-50 p-4 text-sm text-amber-900">
          Your documents are being reviewed. You cannot change them until a decision is made.
        </p>
      )}

      <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-semibold text-brand-900">Upload documents</h2>
        <p className="text-xs text-slate-500">
          A government-issued ID is required.
          {state.businessType === 'registered_company' && ' Registered companies must also upload their CAC registration.'}{' '}
          Files are stored privately. JPG, PNG, WebP or PDF, up to 5 MB each.
        </p>

        <div className="grid items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
          <SelectField
            label="Document type"
            value={docType}
            disabled={locked}
            onChange={(event) => setDocType(event.target.value as DocType)}
          >
            {(Object.keys(DOC_TYPE_LABELS) as DocType[]).map((type) => (
              <option key={type} value={type}>
                {DOC_TYPE_LABELS[type]}
              </option>
            ))}
          </SelectField>
          <div>
            <label className="mb-1 block text-sm font-medium text-slate-700">File</label>
            <input
              key={inputKey}
              type="file"
              accept="image/jpeg,image/png,image/webp,application/pdf"
              disabled={locked}
              onChange={(event) => setFile(event.target.files?.[0] ?? null)}
              className="block w-full text-sm text-slate-600 file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-sm file:font-medium file:text-brand-700"
            />
          </div>
          <Button disabled={!file || locked} loading={upload.isPending} onClick={handleUpload}>
            Upload
          </Button>
        </div>

        {state.documents.length === 0 ? (
          <p className="text-sm text-slate-500">No documents uploaded yet.</p>
        ) : (
          <ul className="divide-y divide-slate-100">
            {state.documents.map((doc) => (
              <li key={doc.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span className="flex min-w-0 items-center gap-2">
                  <FileText className="h-4 w-4 shrink-0 text-slate-400" />
                  <span className="truncate">
                    <strong>{DOC_TYPE_LABELS[doc.docType]}</strong>: {doc.originalName}
                  </span>
                </span>
                {state.request?.status === 'draft' && (
                  <button
                    aria-label={`Remove ${doc.originalName}`}
                    className="text-red-600 hover:text-red-700"
                    disabled={remove.isPending}
                    onClick={() => remove.mutate(doc.id)}
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {!locked && (
        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
          <TextAreaField
            label="Note for the reviewer (optional)"
            value={note}
            maxLength={1000}
            onChange={(event) => setNote(event.target.value)}
          />
          <Button disabled={!canSubmit} loading={submit.isPending} onClick={() => submit.mutate()}>
            Submit for review
          </Button>
          {!canSubmit && <p className="text-xs text-slate-500">Upload at least one document to submit.</p>}
        </div>
      )}
    </section>
  );
}