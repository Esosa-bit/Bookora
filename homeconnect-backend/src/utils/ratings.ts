export const TOP_RATED_MIN_REVIEWS = 5;
export const TOP_RATED_MIN_AVERAGE = 4.5;

/** The only rule for the Top Rated badge. Applied automatically. Nobody can grant it by hand. */
export const qualifiesAsTopRated = (average: number | null, count: number): boolean =>
  average !== null && count >= TOP_RATED_MIN_REVIEWS && average >= TOP_RATED_MIN_AVERAGE;