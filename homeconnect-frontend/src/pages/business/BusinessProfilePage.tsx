import { useQuery } from '@tanstack/react-query';
import { ExternalLink, Loader2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { fetchOwnBusiness } from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { BusinessBadges, VerificationStatusPill } from '@/components/BusinessBadges';
import { BusinessProfileForm } from '@/features/business/BusinessProfileForm';
import { CoverageForm } from '@/features/business/CoverageForm';
import { LogoUploader } from '@/features/business/LogoUploader';

export function BusinessProfilePage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: ['business', 'me'], queryFn: fetchOwnBusiness });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  return (
    <section className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-brand-900">Business profile</h1>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <VerificationStatusPill status={data.verificationStatus} />
            <BusinessBadges badges={data.badges} />
          </div>
        </div>
        <Link
          to={`/professionals/${data.id}`}
          className="inline-flex items-center gap-1 text-sm font-medium text-brand-700 hover:underline"
        >
          View public profile <ExternalLink className="h-3.5 w-3.5" />
        </Link>
      </div>

      <LogoUploader business={data} />
      <BusinessProfileForm business={data} />
      {/* key: if the location (and so the coverage) changes, the form restarts from the saved values */}
      <CoverageForm key={`${data.stateId}-${data.lgaId}-${data.coverageScope}`} business={data} />
    </section>
  );
}