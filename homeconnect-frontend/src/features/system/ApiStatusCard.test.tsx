import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ApiStatusCard } from './ApiStatusCard';
import { fetchHealth } from '@/api/health';
import { ApiError } from '@/api/client';

vi.mock('@/api/health', () => ({ fetchHealth: vi.fn() }));

function renderCard() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <ApiStatusCard />
    </QueryClientProvider>,
  );
}

describe('ApiStatusCard', () => {
  it('shows the online state when the API responds', async () => {
    vi.mocked(fetchHealth).mockResolvedValue({
      status: 'ok',
      service: 'homeconnect-api',
      environment: 'test',
      timestamp: new Date().toISOString(),
    });

    renderCard();

    expect(await screen.findByText('API is online')).toBeInTheDocument();
  });

  it('shows a readable error when the API is unreachable', async () => {
    vi.mocked(fetchHealth).mockRejectedValue(
      new ApiError(0, 'NETWORK_ERROR', 'Unable to reach the server. Check your connection.'),
    );

    renderCard();

    expect(await screen.findByText(/Unable to reach the server/)).toBeInTheDocument();
  });
});