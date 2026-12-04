import { BadgeCheck, Building2, CalendarClock, MapPin, Siren, Star } from 'lucide-react';
import { Link } from 'react-router-dom';
import { BusinessBadges } from '@/components/BusinessBadges';
import { formatNaira } from '@/lib/money';
import { formatPrice } from '@/lib/pricing';
import { formatShortDate } from '@/lib/schedule';
import type { LocationMatch, SearchResult } from '@/types/catalog';

function locationText(match: LocationMatch, searchedByLga: boolean): string | null {
  if (match === 'home') return 'Based in your LGA';
  if (match === 'covers_lga') return 'Covers your LGA';
  if (match === 'covers_state') return searchedByLga ? 'Covers your whole state' : 'Serves this state';
  return null;
}

function Chip({ children, tone = 'slate' }: { children: React.ReactNode; tone?: 'slate' | 'green' | 'amber' | 'blue' }) {
  const tones = {
    slate: 'bg-slate-100 text-slate-700',
    green: 'bg-emerald-50 text-emerald-700',
    amber: 'bg-amber-50 text-amber-800',
    blue: 'bg-brand-50 text-brand-800',
  };
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>{children}</span>;
}

export function BusinessResultCard({ result, searchedByLga }: { result: SearchResult; searchedByLga: boolean }) {
  const { service } = result;
  const where = locationText(result.locationMatch, searchedByLga);

  return (
    <li className="rounded-2xl border border-slate-200 bg-white p-5">
      <div className="flex items-start gap-4">
        {result.logoUrl ? (
          <img src={result.logoUrl} alt="" className="h-16 w-16 shrink-0 rounded-xl object-cover" />
        ) : (
          <div className="flex h-16 w-16 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Building2 className="h-7 w-7" />
          </div>
        )}

        <div className="min-w-0 flex-1 space-y-2">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div>
              <Link to={`/professionals/${result.id}`} className="text-lg font-semibold text-brand-900 hover:underline">
                {result.businessName}
              </Link>
              <p className="flex items-center gap-1 text-sm text-slate-600">
                <MapPin className="h-3.5 w-3.5" />
                {result.neighbourhood}, {result.lgaName}, {result.stateName}
              </p>
            </div>
            <div className="text-right">
              <p className="text-lg font-bold text-slate-900">{formatPrice(service)}</p>
              <p className="text-xs text-slate-500">Estimated price, not a confirmed quotation</p>
            </div>
          </div>

          <p className="text-sm text-slate-700">
            <strong>{service.name}</strong> · {service.categoryName}
            {service.materialsIncluded ? ' · materials included' : ''}
          </p>

          <BusinessBadges badges={result.badges.map((badge) => ({ badge }))} />

          <div className="flex flex-wrap gap-2">
            {where && <Chip tone="blue">{where}</Chip>}
            {service.budgetFit === 'above' && <Chip tone="amber">Above your budget</Chip>}
            {service.budgetFit === 'quote' && <Chip tone="amber">Price on request</Chip>}
            {result.acceptsEmergency && (
              <Chip tone="green">
                <Siren className="h-3 w-3" /> Urgent availability
              </Chip>
            )}
            <Chip>{result.yearsExperience} yr{result.yearsExperience === 1 ? '' : 's'} experience</Chip>
            {result.ratingCount > 0 && result.ratingAvg !== null ? (
              <Chip>
                <Star className="h-3 w-3" /> {result.ratingAvg.toFixed(1)} ({result.ratingCount})
              </Chip>
            ) : (
              <Chip>No reviews yet</Chip>
            )}
            {result.verificationStatus === 'verified' && (
              <Chip tone="green">
                <BadgeCheck className="h-3 w-3" /> Verified
              </Chip>
            )}
          </div>

          <div className="space-y-0.5 text-xs text-slate-600">
            {service.inspectionFeeKobo !== null && <p>Inspection fee: {formatNaira(service.inspectionFeeKobo)}</p>}
            {result.callOutFeeKobo !== null && <p>Call-out fee: {formatNaira(result.callOutFeeKobo)}</p>}
            {result.travelFeeApplies && result.transportFeeKobo !== null && (
              <p>Transport to you may add {formatNaira(result.transportFeeKobo)}</p>
            )}
            {result.travelFeeApplies && result.transportFeeKobo === null && (
              <p>Based outside your LGA. Ask about transport costs.</p>
            )}
          </div>

          {(result.nextAvailable || result.availableOnDate === false) && (
            <p className="flex items-center gap-1 text-xs text-slate-600">
              <CalendarClock className="h-3.5 w-3.5" />
              {result.availableOnDate === false
                ? 'Not available on your preferred date. '
                : result.availableOnDate === true
                  ? 'Available on your preferred date. '
                  : ''}
              {result.nextAvailable && `Next available: ${formatShortDate(result.nextAvailable)}`}
            </p>
          )}
                    <Link
            to={`/customer/requests/new?businessId=${result.id}&serviceId=${service.serviceId}`}
            className="inline-block rounded-xl bg-brand-700 px-4 py-2 text-xs font-semibold text-white hover:bg-brand-800"
          >
            Request service
          </Link>
        </div>
      </div>
    </li>
  );
}