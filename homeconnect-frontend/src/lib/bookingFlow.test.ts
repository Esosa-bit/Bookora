import { describe, expect, it } from 'vitest';
import { BUSINESS_NEXT, canCancelBooking } from './bookingFlow';

describe('booking flow helpers', () => {
  it('offers the optional "assign" step only from confirmed', () => {
    expect(BUSINESS_NEXT.confirmed).toContain('professional_assigned');
    expect(BUSINESS_NEXT.on_the_way).not.toContain('professional_assigned');
  });
  it('never offers the business a way to confirm for the customer', () => {
    expect(BUSINESS_NEXT.work_completed).toEqual([]);
  });
  it('stops offering cancellation once the professional is on the way', () => {
    expect(canCancelBooking('confirmed')).toBe(true);
    expect(canCancelBooking('on_the_way')).toBe(false);
  });
});