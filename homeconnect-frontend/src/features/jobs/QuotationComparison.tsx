import { Star } from 'lucide-react';
import { useState, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { BusinessBadges } from '@/components/BusinessBadges';
import { Button } from '@/components/Button';
import { StatusBadge } from '@/components/StatusBadge';
import { QUOTATION_STATUS_LABELS, quotationTone } from '@/lib/jobLabels';
import { formatNaira } from '@/lib/money';
import { formatShortDate } from '@/lib/schedule';
import type { QuotationWithBusiness } from '@/types/jobs';

interface Props {
  quotations: QuotationWithBusiness[];
  canDecide: boolean;
  busyId: string | null;
  onAccept: (quotation: QuotationWithBusiness) => void;
  onReject: (quotation: QuotationWithBusiness) => void;
    renderAsk?: (quotation: QuotationWithBusiness) => ReactNode;
}

export function QuotationComparison({ quotations, canDecide, busyId, onAccept, onReject, renderAsk }: Props) {
  const [confirming, setConfirming] = useState<{ id: string; kind: 'accept' | 'reject' } | null>(null);
  

  // "Best" labels only compare quotations that can actually still be accepted.
  const live = quotations.filter((q) => q.status === 'submitted' && !q.expired);
  const lowestTotal = live.length ? Math.min(...live.map((q) => q.totalKobo)) : null;
  const earliestStart = live.length ? live.map((q) => q.proposedStartDate).sort()[0] : null;
  const fastest = live.length ? Math.min(...live.map((q) => q.durationDays)) : null;

  const rows: { label: string; cell: (q: QuotationWithBusiness) => ReactNode }[] = [
    {
      label: 'Total',
      cell: (q) => (
        <div>
          <p className="text-lg font-bold text-slate-900">{formatNaira(q.totalKobo)}</p>
          {live.includes(q) && q.totalKobo === lowestTotal && live.length > 1 && <StatusBadge label="Lowest price" tone="green" />}
        </div>
      ),
    },
    { label: 'Labour', cell: (q) => formatNaira(q.labourKobo) },
    { label: 'Materials', cell: (q) => formatNaira(q.materialsKobo) },
    { label: 'Transport', cell: (q) => formatNaira(q.transportKobo) },
    {
      label: 'Other charges',
      cell: (q) => (q.otherKobo > 0 ? `${formatNaira(q.otherKobo)}${q.otherDescription ? ` (${q.otherDescription})` : ''}` : '—'),
    },
    {
      label: 'Duration',
      cell: (q) => (
        <span>
          {q.durationDays} day{q.durationDays === 1 ? '' : 's'}{' '}
          {live.includes(q) && q.durationDays === fastest && live.length > 1 && <StatusBadge label="Fastest" tone="blue" />}
        </span>
      ),
    },
    {
      label: 'Can start',
      cell: (q) => (
        <span>
          {formatShortDate(q.proposedStartDate)}{' '}
          {live.includes(q) && q.proposedStartDate === earliestStart && live.length > 1 && <StatusBadge label="Earliest" tone="blue" />}
        </span>
      ),
    },
    {
      label: 'Valid until',
      cell: (q) => (q.expired ? <span className="font-medium text-red-600">Expired {formatShortDate(q.validUntil)}</span> : formatShortDate(q.validUntil)),
    },
    { label: 'Notes', cell: (q) => q.notes || '—' },
    { label: 'Terms', cell: (q) => q.terms || '—' },
  ];

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
      <table className="min-w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-slate-200 align-top">
            <th className="sticky left-0 w-28 bg-white p-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">Business</th>
            {quotations.map((q) => (
              <th key={q.id} className="min-w-[220px] p-3 text-left font-normal">
                <Link to={`/professionals/${q.businessId}`} className="font-semibold text-brand-900 hover:underline">
                  {q.businessName}
                </Link>
                <div className="mt-1 space-y-1">
                  <BusinessBadges badges={q.badges.map((badge) => ({ badge }))} />
                  <p className="text-xs text-slate-600">
                    {q.yearsExperience} yr{q.yearsExperience === 1 ? '' : 's'} experience
                    {q.ratingCount > 0 && q.ratingAvg !== null ? (
                      <span className="ml-2 inline-flex items-center gap-0.5">
                        <Star className="h-3 w-3" /> {q.ratingAvg.toFixed(1)} ({q.ratingCount})
                      </span>
                    ) : (
                      ' · No reviews yet'
                    )}
                  </p>
                  {q.status !== 'submitted' && <StatusBadge label={QUOTATION_STATUS_LABELS[q.status]} tone={quotationTone(q.status)} />}
                  {renderAsk?.(q)}
                </div>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row) => (
            <tr key={row.label} className="border-b border-slate-100 align-top">
              <th scope="row" className="sticky left-0 bg-white p-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
                {row.label}
              </th>
              {quotations.map((q) => (
                <td key={q.id} className="p-3 text-slate-800">
                  {row.cell(q)}
                </td>
              ))}
            </tr>
          ))}
          {canDecide && (
            <tr>
              <th scope="row" className="sticky left-0 bg-white p-3" />
              {quotations.map((q) => {
                const open = q.status === 'submitted' && !q.expired;
                const isConfirming = confirming?.id === q.id;
                return (
                  <td key={q.id} className="p-3">
                    {!open ? null : isConfirming ? (
                      <div className="space-y-2">
                        <p className="text-xs text-slate-700">
                          {confirming.kind === 'accept'
                            ? `Book ${q.businessName} for ${formatNaira(q.totalKobo)}?`
                            : `Reject this quotation from ${q.businessName}?`}
                        </p>
                        <div className="flex gap-2">
                          <Button
                            loading={busyId === q.id}
                            variant={confirming.kind === 'accept' ? 'primary' : 'secondary'}
                            onClick={() => (confirming.kind === 'accept' ? onAccept(q) : onReject(q))}
                          >
                            Confirm
                          </Button>
                          <Button variant="secondary" onClick={() => setConfirming(null)}>
                            Back
                          </Button>
                        </div>
                      </div>
                    ) : (
                      <div className="flex gap-2">
                        <Button onClick={() => setConfirming({ id: q.id, kind: 'accept' })}>Accept</Button>
                        <Button variant="secondary" onClick={() => setConfirming({ id: q.id, kind: 'reject' })}>
                          Reject
                        </Button>
                      </div>
                    )}
                  </td>
                );
              })}
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}