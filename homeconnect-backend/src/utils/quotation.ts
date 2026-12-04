export interface QuotationParts {
  labourKobo: number;
  materialsKobo: number;
  transportKobo: number;
  otherKobo: number;
}

/** The only place a total is ever calculated. The database re-checks it. */
export const quotationTotal = (p: QuotationParts): number =>
  p.labourKobo + p.materialsKobo + p.transportKobo + p.otherKobo;