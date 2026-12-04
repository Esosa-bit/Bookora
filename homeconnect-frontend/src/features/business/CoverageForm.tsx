import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { toast } from 'sonner';
import { updateCoverage } from '@/api/business';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { useLgas, useStates } from '@/hooks/useLocations';
import { COVERAGE_LABELS } from '@/lib/labels';
import { nairaToKobo } from '@/lib/money';
import type { BusinessProfile, CoverageScope } from '@/types/domain';

const toggle = (list: number[], id: number) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);

/** '' means "no fee". Returns undefined when the text is not a valid amount. */
function parseFee(text: string): number | null | undefined {
  const trimmed = text.trim();
  if (trimmed === '') return null;
  const naira = Number(trimmed);
  if (!Number.isFinite(naira) || naira < 0 || naira > 1_000_000) return undefined;
  return nairaToKobo(naira);
}

export function CoverageForm({ business }: { business: BusinessProfile }) {
  const queryClient = useQueryClient();
  const lgas = useLgas(business.stateId);
  const states = useStates();

  const [scope, setScope] = useState<CoverageScope>(business.coverageScope);
  const [lgaIds, setLgaIds] = useState<number[]>(
    business.coverage.flatMap((area) => (area.lgaId !== null ? [area.lgaId] : [])),
  );
  const [stateIds, setStateIds] = useState<number[]>(
    business.coverage.filter((a) => a.lgaId === null && a.stateId !== business.stateId).map((a) => a.stateId),
  );
  const [callOut, setCallOut] = useState(business.callOutFeeKobo === null ? '' : String(business.callOutFeeKobo / 100));
  const [transport, setTransport] = useState(
    business.transportFeeKobo === null ? '' : String(business.transportFeeKobo / 100),
  );

  const mutation = useMutation({
    mutationFn: updateCoverage,
    onSuccess: () => {
      toast.success('Service coverage saved');
      void queryClient.invalidateQueries({ queryKey: ['business'] });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  function handleSave() {
    const callOutFeeKobo = parseFee(callOut);
    const transportFeeKobo = parseFee(transport);
    if (callOutFeeKobo === undefined || transportFeeKobo === undefined) {
      toast.error('Enter fees as plain naira amounts (up to ₦1,000,000), or leave them blank.');
      return;
    }

    const areas =
      scope === 'multiple_lgas'
        ? lgaIds.filter((id) => id !== business.lgaId).map((lgaId) => ({ stateId: business.stateId, lgaId }))
        : scope === 'multiple_states'
          ? stateIds.map((stateId) => ({ stateId, lgaId: null }))
          : [];

    mutation.mutate({ scope, areas, callOutFeeKobo, transportFeeKobo });
  }

  return (
    <div className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold text-brand-900">Service coverage</h2>
        <p className="text-sm text-slate-600">
          Based in {business.lgaName}, {business.stateName}. Customers in the places you cover will see you first.
        </p>
      </div>

      <fieldset className="space-y-2">
        {(Object.keys(COVERAGE_LABELS) as CoverageScope[]).map((value) => (
          <label key={value} className="flex items-center gap-2 text-sm text-slate-700">
            <input type="radio" name="scope" checked={scope === value} onChange={() => setScope(value)} />
            {COVERAGE_LABELS[value]}
          </label>
        ))}
      </fieldset>

      {scope === 'multiple_lgas' && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Choose the LGAs in {business.stateName} you serve</p>
          <div className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
            {lgas.data?.map((lga) => (
              <label key={lga.id} className="flex items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={lgaIds.includes(lga.id) || lga.id === business.lgaId}
                  disabled={lga.id === business.lgaId}
                  onChange={() => setLgaIds((current) => toggle(current, lga.id))}
                />
                {lga.name}
              </label>
            ))}
          </div>
        </div>
      )}

      {scope === 'multiple_states' && (
        <div>
          <p className="mb-2 text-sm font-medium text-slate-700">Other states you travel to</p>
          <div className="grid max-h-56 grid-cols-2 gap-1 overflow-y-auto rounded-xl border border-slate-200 p-3 sm:grid-cols-3">
            {states.data
              ?.filter((state) => state.id !== business.stateId)
              .map((state) => (
                <label key={state.id} className="flex items-center gap-2 text-sm">
                  <input
                    type="checkbox"
                    checked={stateIds.includes(state.id)}
                    onChange={() => setStateIds((current) => toggle(current, state.id))}
                  />
                  {state.name}
                </label>
              ))}
          </div>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <FormField
          label="Call-out fee, ₦ (optional)"
          inputMode="numeric"
          placeholder="e.g. 3000"
          value={callOut}
          onChange={(event) => setCallOut(event.target.value)}
        />
        <FormField
          label="Transport fee, ₦ (optional)"
          inputMode="numeric"
          placeholder="e.g. 5000"
          value={transport}
          onChange={(event) => setTransport(event.target.value)}
        />
      </div>

      <Button loading={mutation.isPending} onClick={handleSave}>
        Save coverage
      </Button>
    </div>
  );
}