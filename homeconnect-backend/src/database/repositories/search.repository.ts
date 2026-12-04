import { db, type Db } from '../pool';
import type { PricingType } from '../../utils/pricing';
import type { SearchSort } from '../../validators/search.validators';

export interface SearchParams {
  categoryId: number | null;
  serviceId: number | null;
  stateId: number | null;
  lgaId: number | null;
  neighbourhood: string | null;
  budgetMinKobo: number | null;
  budgetMaxKobo: number | null;
  flexibleBudget: boolean;
  /** Highest price allowed for a flexible budget (max + 20%), or null. */
  flexMaxKobo: number | null;
  preferredDate: string | null;
  emergencyOnly: boolean;
  sort: SearchSort;
  limit: number;
  offset: number;
    /** Restricts results to these businesses (used by the Sponsored slot). null = no restriction. */
  onlyBusinessIds: string[] | null;
}

export type BudgetFit = 'none' | 'within' | 'above' | 'quote';

export interface SearchRow {
  id: string;
  businessName: string;
  businessType: 'individual' | 'registered_company';
  logoUrl: string | null;
  yearsExperience: number;
  neighbourhood: string;
  stateName: string;
  lgaName: string;
  verificationStatus: string;
  acceptsEmergency: boolean;
  ratingAvg: number | null;
  ratingCount: number;
  completedJobs: number;
  callOutFeeKobo: number | null;
  transportFeeKobo: number | null;
  travelFeeApplies: boolean;
  locationLevel: 0 | 1 | 2 | 3;
  badges: string[];
  service: {
    id: string;
    serviceId: number;
    name: string;
    categoryName: string;
    pricingType: PricingType;
    priceMinKobo: number | null;
    priceMaxKobo: number | null;
    inspectionFeeKobo: number | null;
    emergencyFeeKobo: number | null;
    materialsIncluded: boolean;
    budgetFit: BudgetFit;
  };
  nextAvailable: string | null;
  availableOnDate: boolean | null;
  score: number;
  total: number;
}

/** Best Match weights. These are fixed numbers from this file, never user input. */
const W = {
  locationPerLevel: 25,
  budgetWithin: 25,
  budgetQuote: 10,
  budgetAbove: 8,
  verified: 20,
  experiencePerYear: 1, // capped at 20 years
  ratingPerStar: 4, // counts only once a business has reviews
  completedJob: 0.2, // capped at 50 jobs
  openOnPreferredDate: 10,
  closedOnPreferredDate: 15,
  sameNeighbourhood: 5,
};

const ORDER_BY: Record<SearchSort, string> = {
  best_match: 'score DESC, years_experience DESC, id',
  lowest_price: '(price_min_kobo IS NULL), price_min_kobo ASC, score DESC, id',
  highest_rated: '(rating_count = 0), rating_avg DESC NULLS LAST, rating_count DESC, score DESC, id',
  most_experienced: 'years_experience DESC, completed_jobs DESC, score DESC, id',
  soonest_available: '(next_available IS NULL), next_available ASC, score DESC, id',
};

/*
 Parameters
  $1 category   $2 service   $3 state   $4 lga   $5 budget min   $6 budget max
  $7 flexible ceiling   $8 flexible?   $9 preferred date   $10 emergency only
  $11 neighbourhood   $12 limit   $13 offset
*/
const sql = (sort: SearchSort): string => `
WITH matching_services AS (
  SELECT bs.business_id, bs.id AS bs_id, bs.service_id, s.name AS service_name, c.name AS category_name,
         bs.pricing_type, bs.price_min_kobo, bs.price_max_kobo, bs.inspection_fee_kobo,
         bs.emergency_fee_kobo, bs.materials_included,
         CASE
           WHEN $5::bigint IS NULL AND $6::bigint IS NULL THEN 'none'
           WHEN bs.pricing_type = 'quote' THEN 'quote'
           WHEN bs.price_min_kobo <= COALESCE($6::bigint, bs.price_min_kobo)
                AND (bs.price_max_kobo IS NULL OR bs.price_max_kobo >= COALESCE($5::bigint, 0)) THEN 'within'
           WHEN $8::boolean AND $7::bigint IS NOT NULL AND bs.price_min_kobo <= $7::bigint
                AND (bs.price_max_kobo IS NULL OR bs.price_max_kobo >= COALESCE($5::bigint, 0)) THEN 'above'
           ELSE 'outside'
         END AS budget_fit
  FROM business_services bs
  JOIN services s ON s.id = bs.service_id AND s.is_active
  JOIN service_categories c ON c.id = s.category_id AND c.is_active
  WHERE bs.is_active
    AND ($1::int IS NULL OR s.category_id = $1::int)
    AND ($2::int IS NULL OR bs.service_id = $2::int)
),
best_service AS (
  -- one row per business: its best-fitting matching service
  SELECT DISTINCT ON (business_id) *
  FROM matching_services
  WHERE budget_fit IN ('none', 'within', 'above') OR (budget_fit = 'quote' AND $8::boolean)
  ORDER BY business_id,
           CASE budget_fit WHEN 'within' THEN 0 WHEN 'none' THEN 0 WHEN 'above' THEN 1 ELSE 2 END,
           price_min_kobo NULLS LAST, bs_id
),
candidates AS (
  SELECT b.id, b.business_name, b.business_type, b.logo_url, b.years_experience, b.neighbourhood,
         b.verification_status, b.accepts_emergency, b.rating_avg, b.rating_count, b.completed_jobs,
         b.call_out_fee_kobo, b.transport_fee_kobo, st.name AS state_name, l.name AS lga_name,
         CASE
           WHEN $3::int IS NULL THEN 0
           WHEN $4::int IS NOT NULL AND b.lga_id = $4::int THEN 3
           WHEN $4::int IS NOT NULL AND EXISTS (
                  SELECT 1 FROM business_coverage_areas c WHERE c.business_id = b.id AND c.lga_id = $4::int) THEN 2
           ELSE 1
         END AS location_level,
         CASE
           WHEN $4::int IS NOT NULL THEN b.lga_id <> $4::int
           WHEN $3::int IS NOT NULL THEN b.state_id <> $3::int
           ELSE FALSE
         END AS travel_fee_applies,
         s.bs_id, s.service_id, s.service_name, s.category_name, s.pricing_type, s.price_min_kobo,
         s.price_max_kobo, s.inspection_fee_kobo, s.emergency_fee_kobo, s.materials_included, s.budget_fit
  FROM best_service s
  JOIN businesses b ON b.id = s.business_id
  JOIN users u ON u.id = b.user_id AND u.status = 'active'
  JOIN states st ON st.id = b.state_id
  JOIN lgas l ON l.id = b.lga_id
  WHERE ($3::int IS NULL OR EXISTS (
          SELECT 1 FROM business_coverage_areas c
          WHERE c.business_id = b.id AND c.state_id = $3::int
            AND ($4::int IS NULL OR c.lga_id IS NULL OR c.lga_id = $4::int)))
        AND (NOT $10::boolean OR b.accepts_emergency)
    AND ($14::uuid[] IS NULL OR b.id = ANY($14::uuid[]))
),
availability AS (
  SELECT cd.*,
         EXISTS (SELECT 1 FROM business_hours h WHERE h.business_id = cd.id AND h.is_open) AS has_hours,
         (SELECT MIN(g.day::date)
            FROM generate_series(
                   date_trunc('day', NOW() AT TIME ZONE 'Africa/Lagos'),
                   date_trunc('day', NOW() AT TIME ZONE 'Africa/Lagos') + INTERVAL '59 days',
                   INTERVAL '1 day') AS g(day)
           WHERE EXISTS (SELECT 1 FROM business_hours h
                         WHERE h.business_id = cd.id AND h.is_open AND h.weekday = EXTRACT(DOW FROM g.day)::int)
             AND NOT EXISTS (SELECT 1 FROM business_unavailable_dates u
                             WHERE u.business_id = cd.id AND u.unavailable_on = g.day::date)) AS next_available,
         CASE WHEN $9::date IS NULL THEN NULL
              ELSE (EXISTS (SELECT 1 FROM business_hours h
                            WHERE h.business_id = cd.id AND h.is_open AND h.weekday = EXTRACT(DOW FROM $9::date)::int)
                    AND NOT EXISTS (SELECT 1 FROM business_unavailable_dates u
                                    WHERE u.business_id = cd.id AND u.unavailable_on = $9::date))
         END AS raw_available
  FROM candidates cd
),
ranked AS (
  SELECT a.*,
         CASE WHEN $9::date IS NULL OR NOT a.has_hours THEN NULL ELSE a.raw_available END AS available_on_date,
         (
           ${W.locationPerLevel} * a.location_level
           + CASE a.budget_fit WHEN 'within' THEN ${W.budgetWithin} WHEN 'quote' THEN ${W.budgetQuote}
                               WHEN 'above' THEN ${W.budgetAbove} ELSE 0 END
           + CASE WHEN a.verification_status = 'verified' THEN ${W.verified} ELSE 0 END
           + LEAST(a.years_experience, 20) * ${W.experiencePerYear}
           + CASE WHEN a.rating_count > 0 THEN COALESCE(a.rating_avg, 0) * ${W.ratingPerStar} ELSE 0 END
           + LEAST(a.completed_jobs, 50) * ${W.completedJob}
           + CASE WHEN $9::date IS NOT NULL AND a.has_hours
                  THEN CASE WHEN a.raw_available THEN ${W.openOnPreferredDate} ELSE -${W.closedOnPreferredDate} END
                  ELSE 0 END
           + CASE WHEN $11::text IS NOT NULL AND lower(a.neighbourhood) = lower($11::text)
                  THEN ${W.sameNeighbourhood} ELSE 0 END
         )::float8 AS score
  FROM availability a
)
SELECT id, business_name AS "businessName", business_type AS "businessType", logo_url AS "logoUrl",
       years_experience AS "yearsExperience", neighbourhood, state_name AS "stateName", lga_name AS "lgaName",
       verification_status AS "verificationStatus", accepts_emergency AS "acceptsEmergency",
       rating_avg::float8 AS "ratingAvg", rating_count AS "ratingCount", completed_jobs AS "completedJobs",
       call_out_fee_kobo::float8 AS "callOutFeeKobo", transport_fee_kobo::float8 AS "transportFeeKobo",
       travel_fee_applies AS "travelFeeApplies", location_level AS "locationLevel",
       (SELECT COALESCE(json_agg(bb.badge ORDER BY bb.awarded_at), '[]'::json)
          FROM business_badges bb WHERE bb.business_id = ranked.id) AS badges,
       json_build_object(
         'id', bs_id, 'serviceId', service_id, 'name', service_name, 'categoryName', category_name,
         'pricingType', pricing_type, 'priceMinKobo', price_min_kobo, 'priceMaxKobo', price_max_kobo,
         'inspectionFeeKobo', inspection_fee_kobo, 'emergencyFeeKobo', emergency_fee_kobo,
         'materialsIncluded', materials_included, 'budgetFit', budget_fit
       ) AS service,
       next_available::text AS "nextAvailable", available_on_date AS "availableOnDate", score,
       COUNT(*) OVER()::int AS total
FROM ranked
ORDER BY ${ORDER_BY[sort]}
LIMIT $12::int OFFSET $13::int`;

export async function searchBusinesses(p: SearchParams, d: Db = db): Promise<SearchRow[]> {
  const result = await d.query<SearchRow>(sql(p.sort), [
    p.categoryId,
    p.serviceId,
    p.stateId,
    p.lgaId,
    p.budgetMinKobo,
    p.budgetMaxKobo,
    p.flexMaxKobo,
    p.flexibleBudget,
    p.preferredDate,
    p.emergencyOnly,
    p.neighbourhood,
    p.limit,
    p.offset,
    p.onlyBusinessIds,
  ]);
  return result.rows;
}