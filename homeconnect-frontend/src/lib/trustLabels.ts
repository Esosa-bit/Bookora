import type { Tone } from '@/lib/jobLabels';
import type { DisputeStatus, Outcome } from '@/types/trust';

export const DISPUTE_CATEGORY_LABELS: Record<string, string> = {
  no_show: 'Professional did not arrive',
  poor_work: 'Poor or incomplete work',
  incorrect_charges: 'Incorrect charges',
  property_damage: 'Damage to property',
  payment_issue: 'Payment problem',
  misleading_info: 'Misleading information',
  other: 'Something else',
};

export const DISPUTE_STATUS_LABELS: Record<DisputeStatus, string> = {
  open: 'Open',
  under_review: 'Under review',
  resolved: 'Resolved',
};

export const disputeTone = (status: DisputeStatus): Tone => (status === 'open' ? 'amber' : status === 'under_review' ? 'blue' : 'green');

export const OUTCOME_LABELS: Record<Outcome, string> = {
  customer_favoured: 'Decided in the customer\'s favour',
  business_favoured: 'Decided in the business\'s favour',
  shared: 'Shared outcome',
  no_action: 'No action needed',
};

/** The percentage of `total` that `count` is, for the rating bars. */
export const percentOf = (count: number, total: number): number => (total > 0 ? Math.round((count / total) * 100) : 0);