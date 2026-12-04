export interface CatalogService {
  id: number;
  name: string;
}

export interface CatalogCategory {
  id: number;
  slug: string;
  name: string;
  description: string | null;
  icon: string | null;
  services: CatalogService[];
}

export type PricingType = 'fixed' | 'range' | 'starting' | 'quote';

export interface PriceInfo {
  pricingType: PricingType;
  priceMinKobo: number | null;
  priceMaxKobo: number | null;
}

export interface BusinessServiceItem extends PriceInfo {
  id: string;
  serviceId: number;
  serviceName: string;
  categoryId: number;
  categoryName: string;
  inspectionFeeKobo: number | null;
  emergencyFeeKobo: number | null;
  materialsIncluded: boolean;
  notes: string | null;
  isActive: boolean;
}

export interface HoursRow {
  weekday: number; // 0 = Sunday
  isOpen: boolean;
  openTime: string | null;
  closeTime: string | null;
}

export interface UnavailableDate {
  id: string;
  date: string;
  reason: string | null;
}

export interface AvailabilityState {
  acceptsEmergency: boolean;
  hours: HoursRow[];
  unavailableDates: UnavailableDate[];
}

export type SearchSort = 'best_match' | 'lowest_price' | 'highest_rated' | 'most_experienced' | 'soonest_available';
export type BudgetFit = 'none' | 'within' | 'above' | 'quote';
export type LocationMatch = 'any' | 'covers_state' | 'covers_lga' | 'home';

export interface SearchResult {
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
  locationMatch: LocationMatch;
  badges: string[];
  service: PriceInfo & {
    id: string;
    serviceId: number;
    name: string;
    categoryName: string;
    inspectionFeeKobo: number | null;
    emergencyFeeKobo: number | null;
    materialsIncluded: boolean;
    budgetFit: BudgetFit;
  };
  nextAvailable: string | null;
  availableOnDate: boolean | null;
}

export interface SearchMeta {
  page: number;
  pageSize: number;
  total: number;
  totalPages: number;
}