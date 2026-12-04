import { formatNaira } from '@/lib/money';
import type { QuotationParts } from '@/types/jobs';

export function QuotationBreakdown({ parts }: { parts: QuotationParts }) {
  const rows: [string, number][] = [
    ['Labour', parts.labourKobo],
    ['Materials', parts.materialsKobo],
    ['Transport / call-out', parts.transportKobo],
    [parts.otherDescription ? `Other: ${parts.otherDescription}` : 'Other charges', parts.otherKobo],
  ];
  return (
    <dl className="space-y-1 text-sm">
      {rows.map(([label, value]) => (
        <div key={label} className="flex justify-between gap-4">
          <dt className="text-slate-600">{label}</dt>
          <dd className="font-medium text-slate-900">{formatNaira(value)}</dd>
        </div>
      ))}
      <div className="flex justify-between gap-4 border-t border-slate-200 pt-2 text-base">
        <dt className="font-semibold text-slate-900">Total</dt>
        <dd className="font-bold text-slate-900">{formatNaira(parts.totalKobo)}</dd>
      </div>
    </dl>
  );
}