export const nairaToKobo = (naira: number): number => Math.round(naira * 100);

export const formatNaira = (kobo: number): string =>
  new Intl.NumberFormat('en-NG', { style: 'currency', currency: 'NGN', maximumFractionDigits: 0 }).format(kobo / 100);
/** Form text in naira ("2500") to kobo. Blank means "none". */
export const toKobo = (text: string): number | null => (text.trim() === '' ? null : nairaToKobo(Number(text)));