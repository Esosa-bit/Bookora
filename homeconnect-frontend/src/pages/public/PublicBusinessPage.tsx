import { useQuery } from '@tanstack/react-query';
import { Building2, Loader2, MapPin, Phone } from 'lucide-react';
import { Link, useParams } from 'react-router-dom';
import { fetchPublicBusiness } from '@/api/business';
import { ApiError, getErrorMessage } from '@/api/client';
import { BusinessBadges } from '@/components/BusinessBadges';
import { COVERAGE_LABELS } from '@/lib/labels';
import { formatNaira } from '@/lib/money';
import { formatPrice, PRICING_TYPE_LABELS } from '@/lib/pricing';
import { WEEKDAY_NAMES, WEEKDAY_ORDER } from '@/lib/schedule';
import { StartChatButton } from '@/features/messages/StartChatButton';
import { useAuth } from '@/hooks/useAuth';

export function PublicBusinessPage() {
  const { id = '' } = useParams();
    const { user } = useAuth();
  const { data, isPending, isError, error } = useQuery({
    queryKey: ['public-business', id],
    queryFn: () => fetchPublicBusiness(id),
    retry: false,
  });

  if (isPending) {
    return (
      <div className="flex justify-center py-24">
        <Loader2 className="h-6 w-6 animate-spin text-brand-600" />
      </div>
    );
  }

  if (isError) {
    const missing = error instanceof ApiError && (error.status === 404 || error.status === 400);
    return (
      <section className="mx-auto max-w-3xl px-4 py-24 text-center">
        <h1 className="text-2xl font-bold text-brand-900">{missing ? 'Business not found' : 'Something went wrong'}</h1>
        <p className="mt-2 text-slate-600">{missing ? 'This profile does not exist or is no longer available.' : getErrorMessage(error)}</p>
        <Link to="/" className="mt-6 inline-block text-sm font-medium text-brand-700 hover:underline">
          Back to home
        </Link>
      </section>
    );
  }

  const wholeStates = data.coverage.filter((area) => area.lgaId === null).map((area) => area.stateName);
  const lgaAreas = data.coverage.filter((area) => area.lgaId !== null);

  return (
    <section className="mx-auto max-w-3xl space-y-6 px-4 py-10">
      <div className="flex items-start gap-4">
        {data.logoUrl ? (
          <img src={data.logoUrl} alt={`${data.businessName} logo`} className="h-20 w-20 rounded-xl object-cover" />
        ) : (
          <div className="flex h-20 w-20 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <Building2 className="h-8 w-8" />
          </div>
        )}
        <div className="space-y-2">
          <h1 className="text-2xl font-bold text-brand-900">{data.businessName}</h1>
          <p className="text-sm text-slate-600">
            {data.businessType === 'registered_company' ? 'Registered company' : 'Individual artisan'} ·{' '}
            {data.yearsExperience} yr{data.yearsExperience === 1 ? '' : 's'} experience
          </p>
          <BusinessBadges badges={data.badges} />
                    {(!user || user.role === 'customer') &&
            (user ? (
              <StartChatButton businessId={data.id} label="Send message" />
            ) : (
              <Link to="/login" className="inline-block text-sm font-medium text-brand-700 hover:underline">
                Log in to send a message
              </Link>
            ))}
        </div>
      </div>

      {data.description && <p className="whitespace-pre-line text-slate-700">{data.description}</p>}
      {data.galleryUrls && data.galleryUrls.length > 0 && (
        <section className="space-y-3">
          <div><h2 className="text-lg font-bold text-brand-900">Portfolio</h2><p className="text-sm text-slate-500">A look at this professional's work.</p></div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            {data.galleryUrls.map((url, index) => (
              <img key={`${url}-${index}`} src={url} alt={`${data.businessName} portfolio work ${index + 1}`} loading="lazy" className="aspect-square w-full rounded-2xl object-cover" />
            ))}
          </div>
        </section>
      )}
            {data.acceptsEmergency && (
        <p className="inline-block rounded-full bg-emerald-50 px-3 py-1 text-sm font-medium text-emerald-700">
          Accepts urgent requests
        </p>
      )}
      {data.ratingCount > 0 && data.ratingAvg !== null && (
        <p className="text-sm text-slate-700">
          Rated {data.ratingAvg.toFixed(1)} from {data.ratingCount} review{data.ratingCount === 1 ? '' : 's'}
        </p>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-slate-900">
            <MapPin className="h-4 w-4 text-brand-600" /> Location
          </h2>
          <p>
            {data.neighbourhood}, {data.lgaName}, {data.stateName}
          </p>
          <p className="mt-2 text-slate-600">{COVERAGE_LABELS[data.coverageScope]}</p>
          {wholeStates.length > 0 && <p className="mt-1 text-slate-600">All of: {wholeStates.join(', ')}</p>}
          {lgaAreas.length > 0 && <p className="mt-1 text-slate-600">LGAs: {lgaAreas.map((a) => a.lgaName).join(', ')}</p>}
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          <h2 className="mb-2 flex items-center gap-2 font-semibold text-slate-900">
            <Phone className="h-4 w-4 text-brand-600" /> Contact and fees
          </h2>
          <p>{data.contactPhone}</p>
          {data.contactEmail && <p>{data.contactEmail}</p>}
          <p className="mt-2 text-slate-600">
            Call-out fee: {data.callOutFeeKobo === null ? 'None listed' : formatNaira(data.callOutFeeKobo)}
          </p>
          <p className="text-slate-600">
            Transport fee: {data.transportFeeKobo === null ? 'None listed' : formatNaira(data.transportFeeKobo)}
          </p>
        </div>
      </div>
            <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
        <h2 className="font-semibold text-slate-900">Services and prices</h2>
        <p className="mb-3 text-xs text-slate-500">
          Prices are estimates. A confirmed price comes from an accepted quotation.
        </p>
        {data.services && data.services.length > 0 ? (
          <ul className="divide-y divide-slate-100">
            {data.services.map((item) => (
              <li key={item.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
                <div>
                  <p className="font-medium text-slate-900">{item.serviceName}</p>
                  <p className="text-xs text-slate-500">
                    {item.categoryName} · {item.materialsIncluded ? 'Materials included' : 'Materials not included'}
                  </p>
                  {item.inspectionFeeKobo !== null && (
                    <p className="text-xs text-slate-600">Inspection fee: {formatNaira(item.inspectionFeeKobo)}</p>
                  )}
                  {item.emergencyFeeKobo !== null && (
                    <p className="text-xs text-slate-600">Emergency call-out: {formatNaira(item.emergencyFeeKobo)}</p>
                  )}
                  {item.notes && <p className="mt-1 text-xs text-slate-600">{item.notes}</p>}
                </div>
                <div className="text-right">
                  <p className="font-semibold text-slate-900">{formatPrice(item)}</p>
                  <p className="text-xs text-slate-500">{PRICING_TYPE_LABELS[item.pricingType]}</p>
                                    <Link
                    to={`/customer/requests/new?businessId=${data.id}&serviceId=${item.serviceId}`}
                    className="mt-2 inline-block rounded-lg bg-brand-700 px-3 py-1.5 text-xs font-semibold text-white hover:bg-brand-800"
                  >
                    Request service
                  </Link>
                </div>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-600">This business has not listed its services yet.</p>
        )}
      </div>

      {data.hours && data.hours.length === 7 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">
          <h2 className="mb-2 font-semibold text-slate-900">Working hours</h2>
          <ul className="grid gap-1 sm:grid-cols-2">
            {WEEKDAY_ORDER.map((weekday) => {
              const row = data.hours?.find((item) => item.weekday === weekday);
              return (
                <li key={weekday} className="flex justify-between text-slate-700">
                  <span>{WEEKDAY_NAMES[weekday]}</span>
                  <span className="text-slate-600">{row?.isOpen ? `${row.openTime} – ${row.closeTime}` : 'Closed'}</span>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}