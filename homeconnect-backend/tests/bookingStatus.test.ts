import { describe, expect, it } from 'vitest';
import { canBusinessMove, canCancel, canCustomerConfirm, nextStatuses } from '../src/utils/bookingStatus';

describe('booking state machine', () => {
  it('lets the business move forward one valid step at a time', () => {
    expect(canBusinessMove('quotation_accepted', 'confirmed')).toBe(true);
    expect(canBusinessMove('confirmed', 'on_the_way')).toBe(true); // assigning a professional is optional
    expect(canBusinessMove('confirmed', 'professional_assigned')).toBe(true);
    expect(canBusinessMove('work_started', 'work_completed')).toBe(true);
  });

  it('blocks skipping ahead, going backwards, and repeating', () => {
    expect(canBusinessMove('quotation_accepted', 'work_started')).toBe(false);
    expect(canBusinessMove('on_the_way', 'confirmed')).toBe(false);
    expect(canBusinessMove('confirmed', 'confirmed')).toBe(false);
  });

  it('never lets the business confirm completion for the customer', () => {
    expect(canBusinessMove('work_completed', 'customer_confirmed')).toBe(false);
    expect(nextStatuses('work_completed')).toEqual([]);
  });

  it('does not let a finished or cancelled booking move again', () => {
    expect(nextStatuses('customer_confirmed')).toEqual([]);
    expect(nextStatuses('cancelled')).toEqual([]);
  });

  it('only allows cancelling before the professional is on the way', () => {
    expect(canCancel('quotation_accepted')).toBe(true);
    expect(canCancel('professional_assigned')).toBe(true);
    expect(canCancel('on_the_way')).toBe(false);
    expect(canCancel('work_completed')).toBe(false);
  });

  it('lets the customer confirm only completed work', () => {
    expect(canCustomerConfirm('work_completed')).toBe(true);
    expect(canCustomerConfirm('in_progress')).toBe(false);
  });
});