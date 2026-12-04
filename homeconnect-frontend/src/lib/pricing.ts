import { formatNaira } from '@/lib/money';
import type { PriceInfo, PricingType } from '@/types/catalog';

export const PRICING_TYPE_LABELS: Record<PricingType, string> = {
  fixed: 'Fixed price',
  range: 'Estimated range',
  starting: 'Starting price',
  quote: 'Quotation only',
};

export function formatPrice(price: PriceInfo): string {
  const { pricingType, priceMinKobo, priceMaxKobo } = price;
  if (pricingType === 'quote' || priceMinKobo === null) return 'Price on request';
  if (pricingType === 'starting') return `From ${formatNaira(priceMinKobo)}`;
  if (pricingType === 'range' && priceMaxKobo !== null) {
    return `${formatNaira(priceMinKobo)} – ${formatNaira(priceMaxKobo)}`;
  }
  return formatNaira(priceMinKobo);
}