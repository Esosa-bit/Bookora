import { describe, expect, it, vi } from 'vitest';
import { render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { BookingTimeline } from './BookingTimeline';
import { QuotationComparison } from './QuotationComparison';
import type { QuotationWithBusiness } from '@/types/jobs';

const quote = (over: Partial<QuotationWithBusiness>): QuotationWithBusiness => ({
  id: 'q1', requestId: 'r1', businessId: 'b1', status: 'submitted',
  labourKobo: 3_000_000, materialsKobo: 1_000_000, transportKobo: 0, otherKobo: 0, otherDescription: null, totalKobo: 4_000_000,
  durationDays: 3, proposedStartDate: '2999-01-10', validUntil: '2999-02-01', notes: null, terms: null, expired: false,
  createdAt: '', updatedAt: '', businessName: 'Ade Plumbing', logoUrl: null, verificationStatus: 'not_submitted',
  yearsExperience: 4, ratingAvg: null, ratingCount: 0, completedJobs: 0, badges: [], ...over,
});

describe('QuotationComparison', () => {
  const cheap = quote({ id: 'a', businessName: 'Cheap Co', totalKobo: 3_000_000, durationDays: 5 });
  const fast = quote({ id: 'b', businessName: 'Fast Co', totalKobo: 5_000_000, durationDays: 1, proposedStartDate: '2999-01-05' });
  const old = quote({ id: 'c', businessName: 'Old Co', totalKobo: 1_000_000, expired: true });

  const renderIt = (onAccept = vi.fn()) =>
    render(
      <MemoryRouter>
        <QuotationComparison quotations={[cheap, fast, old]} canDecide busyId={null} onAccept={onAccept} onReject={vi.fn()} />
      </MemoryRouter>,
    );

  it('labels the best live quotation by price, speed and start date', () => {
    renderIt();
    expect(screen.getByText('Lowest price')).toBeInTheDocument();
    expect(screen.getByText('Fastest')).toBeInTheDocument();
    expect(screen.getByText('Earliest')).toBeInTheDocument();
  });

  it('never labels an expired quotation as the lowest price, and cannot accept it', () => {
    renderIt();
    expect(screen.getAllByRole('button', { name: 'Accept' })).toHaveLength(2); // Cheap Co and Fast Co only
    expect(screen.getByText(/Expired/)).toBeInTheDocument();
  });

  it('asks for confirmation before accepting', async () => {
    const onAccept = vi.fn();
    renderIt(onAccept);
    const user = userEvent.setup();

    await user.click(screen.getAllByRole('button', { name: 'Accept' })[0]!);
    expect(onAccept).not.toHaveBeenCalled();
    expect(screen.getByText(/Book Cheap Co for/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Confirm' }));
    expect(onAccept).toHaveBeenCalledOnce();
  });
});

describe('BookingTimeline', () => {
  const at = '2030-01-01T10:00:00Z';
  const history = [
    { status: 'quotation_accepted', note: null, createdAt: at, changedByName: 'Ada' },
    { status: 'confirmed', note: null, createdAt: at, changedByName: 'Biz' },
    { status: 'on_the_way', note: 'Leaving now', createdAt: at, changedByName: 'Biz' },
  ];

  it('marks a skipped optional step and shows the next one', () => {
    render(<BookingTimeline requestCreatedAt={at} quotationReceivedAt={at} history={history} status="on_the_way" />);
    const assigned = screen.getByText('Professional Assigned').closest('li') as HTMLElement;
    expect(within(assigned).getByText('(skipped)')).toBeInTheDocument();
    expect(screen.getByText('Work Started').closest('li')).toHaveAttribute('aria-current', 'step');
    expect(screen.getByText('Leaving now')).toBeInTheDocument();
  });

  it('shows the cancellation and its reason', () => {
    render(
      <BookingTimeline requestCreatedAt={at} quotationReceivedAt={at} history={history.slice(0, 1)} status="cancelled" cancelReason="Changed my mind" />,
    );
    expect(screen.getByText('Booking cancelled')).toBeInTheDocument();
    expect(screen.getByText('Changed my mind')).toBeInTheDocument();
  });
});