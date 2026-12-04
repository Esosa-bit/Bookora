/** How far above a customer's maximum a "flexible" search may reach (20%). */
export const FLEXIBLE_BUDGET_MARGIN = 0.2;

/** The highest price shown for a flexible budget, or null when strict or no maximum was given. */
export function flexibleCeiling(maxKobo: number | null, flexible: boolean): number | null {
  if (!flexible || maxKobo === null) return null;
  return Math.round(maxKobo * (1 + FLEXIBLE_BUDGET_MARGIN));
}