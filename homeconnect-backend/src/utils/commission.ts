/** Commission on an amount: whole kobo, rounded to the nearest kobo. 1000 bps = 10%. */
export const commissionOn = (amountKobo: number, rateBps: number): number =>
  Math.round((amountKobo * rateBps) / 10_000);

/**
 * Commission for ONE payment, worked out cumulatively. Because each payment is
 * (commission on everything paid so far) minus (commission on what was paid before),
 * the parts of a deposit + balance always add up to exactly the commission on the total.
 */
export function commissionForPayment(rateBps: number, paidBeforeKobo: number, amountKobo: number): number {
  return commissionOn(paidBeforeKobo + amountKobo, rateBps) - commissionOn(paidBeforeKobo, rateBps);
}