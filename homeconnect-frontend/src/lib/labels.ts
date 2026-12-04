export const DOC_TYPE_LABELS = {
  government_id: 'Government-issued ID',
  business_registration: 'Business registration (CAC)',
  professional_certificate: 'Professional certificate',
  work_sample: 'Work sample',
  other: 'Other supporting document',
} as const;
export type DocType = keyof typeof DOC_TYPE_LABELS;

export const BADGE_LABELS: Record<string, string> = {
  identity_verified: 'Identity Verified',
  business_verified: 'Business Verified',
  certified_professional: 'Certified Professional',
  top_rated: 'Top Rated',
};

export const VERIFICATION_LABELS = {
  not_submitted: 'Not submitted',
  pending: 'Pending review',
  verified: 'Verified',
  rejected: 'Rejected',
  suspended: 'Suspended',
} as const;

export const COVERAGE_LABELS = {
  local: 'Only my immediate location (LGA)',
  multiple_lgas: 'Several LGAs in my state',
  entire_state: 'My entire state',
  multiple_states: 'My state and other states (I travel)',
} as const;