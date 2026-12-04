import { BadgeCheck } from 'lucide-react';
import { BADGE_LABELS, VERIFICATION_LABELS } from '@/lib/labels';
import type { VerificationStatus } from '@/types/domain';

export function BusinessBadges({ badges }: { badges: { badge: string }[] }) {
  if (badges.length === 0) return null;
  return (
    <ul className="flex flex-wrap gap-2">
      {badges.map((item) => (
        <li
          key={item.badge}
          className="inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-700"
        >
          <BadgeCheck className="h-3.5 w-3.5" />
          {BADGE_LABELS[item.badge] ?? item.badge}
        </li>
      ))}
    </ul>
  );
}

const pillStyles: Record<VerificationStatus, string> = {
  not_submitted: 'bg-slate-100 text-slate-700',
  pending: 'bg-amber-100 text-amber-800',
  verified: 'bg-emerald-100 text-emerald-800',
  rejected: 'bg-red-100 text-red-800',
  suspended: 'bg-red-100 text-red-800',
};

export function VerificationStatusPill({ status }: { status: VerificationStatus }) {
  return (
    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${pillStyles[status]}`}>
      {VERIFICATION_LABELS[status]}
    </span>
  );
}
