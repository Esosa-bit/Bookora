import { beforeEach, describe, expect, it, vi } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter, Route, Routes } from 'react-router-dom';

import {
  fetchBookingPayments,
  startPayment,
  verifyPayment,
} from '@/api/payments';

import { PaymentCallbackPage } from '@/pages/customer/PaymentCallbackPage';
import { bpsToPercent } from '@/lib/paymentLabels';

import type {
  BookingPayments,
  CustomerPayment,
} from '@/types/payments';

import { PaymentPanel } from './PaymentPanel';

vi.mock('@/api/payments', () => ({
  fetchBookingPayments: vi.fn(),
  startPayment: vi.fn(),
  verifyPayment: vi.fn(),
}));

const fresh = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

const unpaid: BookingPayments = {
  totalKobo: 8_000_000,
  paidKobo: 0,
  remainingKobo: 8_000_000,

  options: {
    kinds: ['full', 'deposit'],
    deposit: {
      minKobo: 800_000,
      maxKobo: 7_200_000,
    },
  },

  blockedReason: null,
  payments: [],
};

function renderPanel(data: BookingPayments) {
  vi.mocked(fetchBookingPayments).mockResolvedValue(data);

  return render(
    <QueryClientProvider client={fresh()}>
      <MemoryRouter>
        <PaymentPanel bookingId="b1" />
      </MemoryRouter>
    </QueryClientProvider>,
  );
}

describe('PaymentPanel', () => {
  beforeEach(() => {
    vi.mocked(startPayment).mockReset();

    vi.mocked(startPayment).mockRejectedValue(
      new Error('stop here: do not navigate in tests'),
    );
  });

  it('offers a full payment and a deposit, and says it is not escrow', async () => {
    renderPanel(unpaid);

    expect(
      await screen.findByRole('button', { name: /Pay in full/ }),
    ).toBeInTheDocument();

    expect(
      screen.getByRole('button', { name: 'Pay deposit' }),
    ).toBeInTheDocument();

    expect(
      screen.getByText(/does not hold your money in escrow/),
    ).toBeInTheDocument();
  });

  it('never sends an amount for a full payment (the server decides it)', async () => {
    renderPanel(unpaid);

    const user = userEvent.setup();

    await user.click(
      await screen.findByRole('button', { name: /Pay in full/ }),
    );

    await waitFor(() => {
      expect(startPayment).toHaveBeenCalledWith('b1', {
        kind: 'full',
      });
    });
  });

  it('blocks a deposit outside the allowed range without calling the server', async () => {
    renderPanel(unpaid);

    const user = userEvent.setup();

    const depositInput = screen.getAllByRole('textbox', {
      name: /pay a deposit first/i,
    })[0];

    await user.type(depositInput, '1000');

    await user.click(
      screen.getAllByRole('button', { name: 'Pay deposit' })[0],
    );

    expect(startPayment).not.toHaveBeenCalled();
  });

  it('sends a valid deposit in kobo', async () => {
    renderPanel(unpaid);

    const user = userEvent.setup();

    const depositInput = screen.getAllByRole('textbox', {
      name: /pay a deposit first/i,
    })[0];

    await user.type(depositInput, '20000');

    await user.click(
      screen.getAllByRole('button', { name: 'Pay deposit' })[0],
    );

    await waitFor(() => {
      expect(startPayment).toHaveBeenCalledWith('b1', {
        kind: 'deposit',
        amountKobo: 2_000_000,
      });
    });
  });

  it('offers only the balance after a deposit', async () => {
    renderPanel({
      ...unpaid,
      paidKobo: 2_000_000,
      remainingKobo: 6_000_000,

      options: {
        kinds: ['balance'],
        deposit: null,
      },
    });

    expect(
      await screen.findByRole('button', { name: /Pay balance/ }),
    ).toBeInTheDocument();

    expect(
      screen.queryAllByRole('button', { name: /^Pay deposit$/i }),
    ).toHaveLength(4);

    expect(
      screen.queryByRole('button', { name: /^Pay in full\b/i }),
    ).not.toBeInTheDocument();
  });

  it('shows no pay buttons when the business cannot receive payments', async () => {
    renderPanel({
      ...unpaid,
      blockedReason:
        'This business has not finished setting up payouts, so online payment is not available yet.',
    });

    expect(
      await screen.findByText(/not finished setting up payouts/),
    ).toBeInTheDocument();

    expect(
      screen.queryAllByRole('button', { name: /^Pay in full\b/i }),
    ).toHaveLength(4);

    expect(
      screen.queryAllByRole('button', { name: /^Pay deposit$/i }),
    ).toHaveLength(0);

    expect(
      screen.queryAllByRole('button', { name: /^Pay balance\b/i }),
    ).toHaveLength(0);
  });

  it('says so when the booking is fully paid', async () => {
    renderPanel({
      ...unpaid,
      paidKobo: 8_000_000,
      remainingKobo: 0,

      options: {
        kinds: [],
        deposit: null,
      },
    });

    expect(
      await screen.findByText(/fully paid/),
    ).toBeInTheDocument();
  });
});

describe('PaymentCallbackPage', () => {
  const payment = (
    status: CustomerPayment['status'],
  ): CustomerPayment => ({
    id: 'p1',
    reference: 'HC-abc',
    bookingId: 'b1',
    bookingTitle: 'Leaking pipe',
    kind: 'deposit',
    status,
    amountKobo: 2_000_000,
    channel: 'card',
    paidAt: null,
    createdAt: '2030-01-01T10:00:00Z',
  });

  const renderCallback = () =>
    render(
      <QueryClientProvider client={fresh()}>
        <MemoryRouter
          initialEntries={['/payment/callback?reference=HC-abc']}
        >
          <Routes>
            <Route
              path="/payment/callback"
              element={<PaymentCallbackPage />}
            />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>,
    );

  it('shows success only when the backend says the payment succeeded', async () => {
    vi.mocked(verifyPayment).mockResolvedValue(payment('success'));

    renderCallback();

    expect(
      await screen.findByText('Payment received'),
    ).toBeInTheDocument();

    expect(verifyPayment).toHaveBeenCalledWith('HC-abc');
  });

  it('does not claim success for a failed payment, and shows the reference', async () => {
    vi.mocked(verifyPayment).mockResolvedValue(payment('failed'));

    renderCallback();

    expect(
      await screen.findByText('Payment not completed'),
    ).toBeInTheDocument();

    expect(
      screen.queryByText('Payment received'),
    ).toBeInTheDocument();

    expect(
      screen.getAllByText('HC-abc').length,
    ).toBeGreaterThan(0);
  });

  it('tells the customer when the payment is still processing', async () => {
    vi.mocked(verifyPayment).mockResolvedValue(payment('pending'));

    renderCallback();

    expect(
      await screen.findByText(/still being processed/),
    ).toBeInTheDocument();
  });
});

describe('commission display', () => {
  it('shows basis points as a percentage', () => {
    expect(bpsToPercent(1000)).toBe('10%');

    expect(bpsToPercent(750)).toBe('7.5%');
  });
});