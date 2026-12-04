import { useId } from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { FormField } from '@/components/FormField';
import { SelectField } from '@/components/SelectField';
import { useLgas, useNeighbourhoods, useStates } from '@/hooks/useLocations';

interface LocationFieldsProps {
  stateId: number;
  lgaId: number;
  onLocationChange: (stateId: number, lgaId: number) => void;
  neighbourhoodField: UseFormRegisterReturn;
  neighbourhoodLabel?: string;
  errors: { stateId?: string | undefined; lgaId?: string | undefined; neighbourhood?: string | undefined };
}

export function LocationFields({
  stateId,
  lgaId,
  onLocationChange,
  neighbourhoodField,
  neighbourhoodLabel = 'City or neighbourhood',
  errors,
}: LocationFieldsProps) {
  const states = useStates();
  const lgas = useLgas(stateId);
  const suggestions = useNeighbourhoods(lgaId);
  const listId = useId();

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      <SelectField
        label="State"
        value={stateId || ''}
        error={errors.stateId}
        onChange={(event) => onLocationChange(Number(event.target.value) || 0, 0)}
      >
        <option value="">{states.isPending ? 'Loading states…' : 'Select state'}</option>
        {states.data?.map((state) => (
          <option key={state.id} value={state.id}>
            {state.name}
          </option>
        ))}
      </SelectField>

      <SelectField
        label="Local Government Area"
        value={lgaId || ''}
        disabled={!stateId}
        error={errors.lgaId}
        onChange={(event) => onLocationChange(stateId, Number(event.target.value) || 0)}
      >
        <option value="">{!stateId ? 'Select a state first' : lgas.isPending ? 'Loading LGAs…' : 'Select LGA'}</option>
        {lgas.data?.map((lga) => (
          <option key={lga.id} value={lga.id}>
            {lga.name}
          </option>
        ))}
      </SelectField>

      <div className="sm:col-span-2">
        <FormField
          label={neighbourhoodLabel}
          list={listId}
          placeholder="Type or pick a suggestion"
          autoComplete="off"
          error={errors.neighbourhood}
          {...neighbourhoodField}
        />
        <datalist id={listId}>
          {suggestions.data?.map((item) => (
            <option key={item.id} value={item.name} />
          ))}
        </datalist>
      </div>

      {(states.isError || lgas.isError) && (
        <p className="text-xs text-red-600 sm:col-span-2">Could not load locations. Check your connection and retry.</p>
      )}
    </div>
  );
}