import { db, type Db } from '../pool';

export interface PayoutDto {
  subaccountCode: string | null;
  bankCode: string | null;
  bankName: string | null;
  accountName: string | null;
  accountLast4: string | null;
  updatedAt: Date | null;
}

export async function getPayout(businessId: string, d: Db = db): Promise<PayoutDto | null> {
  const result = await d.query<PayoutDto>(
    `SELECT paystack_subaccount_code AS "subaccountCode", payout_bank_code AS "bankCode",
            payout_bank_name AS "bankName", payout_account_name AS "accountName",
            payout_account_last4 AS "accountLast4", payout_updated_at AS "updatedAt"
     FROM businesses WHERE id = $1`,
    [businessId],
  );
  return result.rows[0] ?? null;
}

export async function savePayout(
  businessId: string,
  p: { subaccountCode: string; bankCode: string; bankName: string; accountName: string; accountLast4: string },
  d: Db = db,
): Promise<void> {
  await d.query(
    `UPDATE businesses
     SET paystack_subaccount_code = $2, payout_bank_code = $3, payout_bank_name = $4,
         payout_account_name = $5, payout_account_last4 = $6, payout_updated_at = NOW(), updated_at = NOW()
     WHERE id = $1`,
    [businessId, p.subaccountCode, p.bankCode, p.bankName, p.accountName, p.accountLast4],
  );
}