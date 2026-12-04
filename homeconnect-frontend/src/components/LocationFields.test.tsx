import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { LocationFields } from './LocationFields';

vi.mock('@/api/locations', () => ({
  fetchStates: vi.fn().mockResolvedValue([
    { id: 1, code: 'LA', name: 'Lagos' },
    { id: 2, code: 'ED', name: 'Edo' },
  ]),
  fetchLgas: vi.fn(async (stateId: number) =>
    stateId === 1
      ? [{ id: 10, stateId: 1, name: 'Ikeja' }]
      : [{ id: 20, stateId: 2, name: 'Oredo' }],
  ),
  fetchNeighbourhoods: vi.fn().mockResolvedValue([]),
}));

function Harness() {
  const [stateId, setStateId] = useState(0);
  const [lgaId, setLgaId] = useState(0);
  return (
    <LocationFields
      stateId={stateId}
      lgaId={lgaId}
      onLocationChange={(s, l) => {
        setStateId(s);
        setLgaId(l);
      }}
      neighbourhoodField={{ name: 'neighbourhood', onChange: async () => {}, onBlur: async () => {}, ref: () => {} }}
      errors={{}}
    />
  );
}

function renderHarness() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <Harness />
    </QueryClientProvider>,
  );
}

describe('LocationFields', () => {
  it('only shows LGAs that belong to the selected state', async () => {
    renderHarness();
    const user = userEvent.setup();

    await screen.findByRole('option', { name: 'Lagos' });
    await user.selectOptions(screen.getByLabelText('State'), 'Lagos');
    expect(await screen.findByRole('option', { name: 'Ikeja' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Oredo' })).not.toBeInTheDocument();

    await user.selectOptions(screen.getByLabelText('State'), 'Edo');
    expect(await screen.findByRole('option', { name: 'Oredo' })).toBeInTheDocument();
    expect(screen.queryByRole('option', { name: 'Ikeja' })).not.toBeInTheDocument();
  });

  it('keeps the LGA dropdown disabled until a state is chosen', async () => {
    renderHarness();
    expect(screen.getByLabelText('Local Government Area')).toBeDisabled();
  });
});