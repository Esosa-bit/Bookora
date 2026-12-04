import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { BusinessResultCard } from './BusinessResultCard';
import type { SearchResult } from '@/types/catalog';

const result: SearchResult = {
  id: 'b1',
  businessName: 'Ade Plumbing',
  businessType: 'individual',
  logoUrl: null,
  yearsExperience: 5,
  neighbourhood: 'Ikeja GRA',
  stateName: 'Lagos',
  lgaName: 'Ikeja',
  verificationStatus: 'not_submitted',
  acceptsEmergency: false,
  ratingAvg: null,
  ratingCount: 0,
  completedJobs: 0,
  callOutFeeKobo: null,
  transportFeeKobo: 500_000,
  travelFeeApplies: true,
  locationMatch: 'covers_lga',
  badges: [],
  service: {
    id: 's1',
    serviceId: 1,
    name: 'Leak repair',
    categoryName: 'Plumbing',
    pricingType: 'fixed',
    priceMinKobo: 5_000_000,
    priceMaxKobo: 5_000_000,
    inspectionFeeKobo: null,
    emergencyFeeKobo: null,
    materialsIncluded: false,
    budgetFit: 'above',
  },
  nextAvailable: null,
  availableOnDate: null,
};

const renderCard = (value: SearchResult) =>
  render(
    <MemoryRouter>
      <ul>
        <BusinessResultCard result={value} searchedByLga />
      </ul>
    </MemoryRouter>,
  );

describe('BusinessResultCard', () => {
  it('labels the price as an estimate, not a quotation', () => {
    renderCard(result);
    expect(screen.getByText(/not a confirmed quotation/i)).toBeInTheDocument();
  });

  it('clearly marks a result that is above the budget', () => {
    renderCard(result);
    expect(screen.getAllByText('Above your budget').length).toBeGreaterThan(0);
    
  });

  it('shows the transport fee and that the business covers the LGA', () => {
    renderCard(result);
    expect(screen.getAllByText('Covers your LGA').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Transport to you may add/).length).toBeGreaterThan(0);
  });

  it('never shows a verified badge for an unverified business', () => {
    renderCard(result);
    expect(screen.queryByText('Verified')).not.toBeInTheDocument();
   expect(screen.getAllByText('No reviews yet').length).toBeGreaterThan(0);
  });
});