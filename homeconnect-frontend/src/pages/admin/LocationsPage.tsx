import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2 } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import {
  addNeighbourhood, fetchLgasAdmin, fetchNeighbourhoodsAdmin, fetchStatesAdmin, removeNeighbourhood, setLgaActive, setStateActive,
} from '@/api/admin';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';

export function AdminLocationsPage() {
  const queryClient = useQueryClient();
  const [stateId, setStateId] = useState<number | null>(null);
  const [lgaId, setLgaId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const states = useQuery({ queryKey: ['admin', 'states'], queryFn: fetchStatesAdmin });
  const lgas = useQuery({ queryKey: ['admin', 'lgas', stateId], queryFn: () => fetchLgasAdmin(stateId as number), enabled: stateId !== null });
  const places = useQuery({ queryKey: ['admin', 'neighbourhoods', lgaId], queryFn: () => fetchNeighbourhoodsAdmin(lgaId as number), enabled: lgaId !== null });

  const invalidateLocations = () => {
    void queryClient.invalidateQueries({ queryKey: ['admin', 'states'] });
    void queryClient.invalidateQueries({ queryKey: ['admin', 'lgas'] });
    void queryClient.invalidateQueries({ queryKey: ['states'] });
    void queryClient.invalidateQueries({ queryKey: ['lgas'] });
  };
  const toggleState = useMutation({ mutationFn: (v: { id: number; on: boolean }) => setStateActive(v.id, v.on), onSuccess: invalidateLocations, onError });
  const toggleLga = useMutation({ mutationFn: (v: { id: number; on: boolean }) => setLgaActive(v.id, v.on), onSuccess: invalidateLocations, onError });
  const add = useMutation({
    mutationFn: () => addNeighbourhood(lgaId as number, name.trim()),
    onSuccess: () => { toast.success('Neighbourhood added'); setName(''); void queryClient.invalidateQueries({ queryKey: ['admin', 'neighbourhoods', lgaId] }); void queryClient.invalidateQueries({ queryKey: ['neighbourhoods'] }); },
    onError,
  });
  const remove = useMutation({
    mutationFn: removeNeighbourhood,
    onSuccess: () => { void queryClient.invalidateQueries({ queryKey: ['admin', 'neighbourhoods', lgaId] }); void queryClient.invalidateQueries({ queryKey: ['neighbourhoods'] }); },
    onError,
  });

  return (
    <section className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-brand-900">Nigerian locations</h1>
        <p className="text-sm text-slate-600">All 36 states, the FCT and their LGAs are loaded. Turn a place off to hide it from new sign-ups and searches, and manage neighbourhood suggestions.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">States</h2>
          {states.isPending && <Loader2 className="h-4 w-4 animate-spin" />}
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-sm">
            {states.data?.map((state) => (
              <li key={state.id} className={`flex items-center justify-between gap-2 py-1.5 ${stateId === state.id ? 'font-semibold text-brand-800' : ''}`}>
                <button className="text-left hover:underline" onClick={() => { setStateId(state.id); setLgaId(null); }}>
                  {state.name} <span className="text-xs font-normal text-slate-500">({state.lgaCount} LGAs, {state.businessCount} businesses)</span>
                </button>
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={state.isActive} onChange={(event) => toggleState.mutate({ id: state.id, on: event.target.checked })} aria-label={`${state.name} active`} />
                  on
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-2 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">Local Government Areas</h2>
          {stateId === null && <p className="text-xs text-slate-500">Choose a state.</p>}
          {lgas.isPending && stateId !== null && <Loader2 className="h-4 w-4 animate-spin" />}
          <ul className="max-h-96 divide-y divide-slate-100 overflow-y-auto text-sm">
            {lgas.data?.map((lga) => (
              <li key={lga.id} className={`flex items-center justify-between gap-2 py-1.5 ${lgaId === lga.id ? 'font-semibold text-brand-800' : ''}`}>
                <button className="text-left hover:underline" onClick={() => setLgaId(lga.id)}>
                  {lga.name} <span className="text-xs font-normal text-slate-500">({lga.neighbourhoodCount})</span>
                </button>
                <label className="flex items-center gap-1 text-xs">
                  <input type="checkbox" checked={lga.isActive} onChange={(event) => toggleLga.mutate({ id: lga.id, on: event.target.checked })} aria-label={`${lga.name} active`} />
                  on
                </label>
              </li>
            ))}
          </ul>
        </div>

        <div className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4">
          <h2 className="text-sm font-semibold text-slate-900">Neighbourhood suggestions</h2>
          {lgaId === null && <p className="text-xs text-slate-500">Choose an LGA. People can still type any neighbourhood.</p>}
          {lgaId !== null && (
            <>
              <div className="flex gap-2">
                <input value={name} onChange={(event) => setName(event.target.value)} placeholder="New neighbourhood" aria-label="New neighbourhood" className="flex-1 rounded-xl border border-slate-300 px-3 py-2 text-sm" />
                <Button loading={add.isPending} disabled={name.trim().length < 2} onClick={() => add.mutate()}>Add</Button>
              </div>
              <ul className="max-h-72 divide-y divide-slate-100 overflow-y-auto text-sm">
                {places.data?.length === 0 && <li className="py-2 text-xs text-slate-500">None yet.</li>}
                {places.data?.map((place) => (
                  <li key={place.id} className="flex items-center justify-between py-1.5">
                    {place.name}
                    <button className="text-xs text-red-600 hover:underline" onClick={() => remove.mutate(place.id)}>Remove</button>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </div>
    </section>
  );
}