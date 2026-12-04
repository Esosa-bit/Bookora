import { useState, type FormEvent } from 'react';
import { toast } from 'sonner';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { useCatalog } from '@/hooks/useCatalog';
import { useLgas, useStates } from '@/hooks/useLocations';
import { todayInLagos } from '@/lib/schedule';
import { emptyFilters, type Filters } from '@/lib/searchParams';

interface SearchFiltersProps {
  initial: Filters;
  onApply: (filters: Filters) => void;
}

export function SearchFilters({ initial, onApply }: SearchFiltersProps) {
  const [draft, setDraft] = useState<Filters>(initial);
  const catalog = useCatalog();
  const states = useStates();
  const lgas = useLgas(Number(draft.stateId) || 0);

  const set = (patch: Partial<Filters>) => setDraft((current) => ({ ...current, ...patch }));
  const services = catalog.data?.find((category) => String(category.id) === draft.categoryId)?.services ?? [];

  function submit(event: FormEvent) {
    event.preventDefault();
    const min = Number(draft.budgetMin);
    const max = Number(draft.budgetMax);
    if (draft.budgetMin && draft.budgetMax && min > max) {
      toast.error('Your maximum budget is lower than your minimum.');
      return;
    }
    onApply({ ...draft, page: '1' });
  }

  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5" noValidate>
      <div className="grid gap-4 sm:grid-cols-2">
        <SelectField
          label="Service category"
          value={draft.categoryId}
          onChange={(event) => set({ categoryId: event.target.value, serviceId: '' })}
        >
          <option value="">All categories</option>
          {catalog.data?.map((category) => (
            <option key={category.id} value={category.id}>
              {category.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Specific service"
          value={draft.serviceId}
          disabled={!draft.categoryId}
          onChange={(event) => set({ serviceId: event.target.value })}
        >
          <option value="">{draft.categoryId ? 'Any service' : 'Choose a category first'}</option>
          {services.map((service) => (
            <option key={service.id} value={service.id}>
              {service.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="State"
          value={draft.stateId}
          onChange={(event) => set({ stateId: event.target.value, lgaId: '' })}
        >
          <option value="">Anywhere in Nigeria</option>
          {states.data?.map((state) => (
            <option key={state.id} value={state.id}>
              {state.name}
            </option>
          ))}
        </SelectField>

        <SelectField
          label="Local Government Area"
          value={draft.lgaId}
          disabled={!draft.stateId}
          onChange={(event) => set({ lgaId: event.target.value })}
        >
          <option value="">{draft.stateId ? 'Any LGA' : 'Choose a state first'}</option>
          {lgas.data?.map((lga) => (
            <option key={lga.id} value={lga.id}>
              {lga.name}
            </option>
          ))}
        </SelectField>

        <FormField
          label="Neighbourhood (optional)"
          value={draft.neighbourhood}
          placeholder="e.g. Allen Avenue"
          onChange={(event) => set({ neighbourhood: event.target.value })}
        />
        <FormField
          label="Preferred date (optional)"
          type="date"
          min={todayInLagos()}
          value={draft.date}
          onChange={(event) => set({ date: event.target.value })}
        />

        <FormField
          label="Minimum budget (₦)"
          type="number"
          min={0}
          step={1000}
          inputMode="numeric"
          value={draft.budgetMin}
          onChange={(event) => set({ budgetMin: event.target.value })}
        />
        <FormField
          label="Maximum budget (₦)"
          type="number"
          min={0}
          step={1000}
          inputMode="numeric"
          value={draft.budgetMax}
          onChange={(event) => set({ budgetMax: event.target.value })}
        />
      </div>

      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-slate-700">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={draft.flexible === 'true'}
            onChange={(event) => set({ flexible: event.target.checked ? 'true' : '' })}
          />
          My budget is flexible (show up to 20% above)
        </label>
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={draft.emergency === 'true'}
            onChange={(event) => set({ emergency: event.target.checked ? 'true' : '' })}
          />
          Urgent appointments only
        </label>
      </div>

      <div className="flex gap-2">
        <Button type="submit">Search</Button>
        <Button type="button" variant="secondary" onClick={() => onApply({ ...emptyFilters(), sort: draft.sort })}>
          Clear
        </Button>
      </div>
    </form>
  );
}