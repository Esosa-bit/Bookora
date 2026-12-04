import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Loader2, X } from 'lucide-react';
import { useState } from 'react';
import { toast } from 'sonner';
import { addUnavailableDate, fetchAvailability, removeUnavailableDate, saveAvailability } from '@/api/businessManage';
import { getErrorMessage } from '@/api/client';
import { Button } from '@/components/Button';
import { FormField } from '@/components/FormField';
import { formatShortDate, todayInLagos, WEEKDAY_NAMES, WEEKDAY_ORDER } from '@/lib/schedule';
import type { AvailabilityState, HoursRow } from '@/types/catalog';

const QUERY_KEY = ['business', 'availability'];

/** Shown until the business saves its own hours: Monday to Saturday, 8am to 5pm. */
const defaultHours = (): HoursRow[] =>
  [0, 1, 2, 3, 4, 5, 6].map((weekday) => ({
    weekday,
    isOpen: weekday !== 0,
    openTime: weekday !== 0 ? '08:00' : null,
    closeTime: weekday !== 0 ? '17:00' : null,
  }));

function HoursEditor({ initial }: { initial: AvailabilityState }) {
  const queryClient = useQueryClient();
  const hasSaved = initial.hours.length === 7;
  const [hours, setHours] = useState<HoursRow[]>(hasSaved ? initial.hours : defaultHours());
  const [acceptsEmergency, setAcceptsEmergency] = useState(initial.acceptsEmergency);

  const save = useMutation({
    mutationFn: saveAvailability,
    onSuccess: () => {
      toast.success('Availability saved');
      void queryClient.invalidateQueries({ queryKey: QUERY_KEY });
    },
    onError: (error) => toast.error(getErrorMessage(error)),
  });

  const update = (weekday: number, patch: Partial<HoursRow>) =>
    setHours((current) => current.map((row) => (row.weekday === weekday ? { ...row, ...patch } : row)));

  function handleSave() {
    for (const row of hours) {
      if (row.isOpen && (!row.openTime || !row.closeTime || row.closeTime <= row.openTime)) {
        toast.error(`${WEEKDAY_NAMES[row.weekday]}: closing time must be after opening time.`);
        return;
      }
    }
    save.mutate({ acceptsEmergency, hours });
  }

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold text-brand-900">Working hours</h2>
        {!hasSaved && (
          <p className="text-xs text-amber-700">
            These are suggested hours and are not saved yet. Adjust them and press Save so customers can see them.
          </p>
        )}
      </div>

      <ul className="divide-y divide-slate-100">
        {WEEKDAY_ORDER.map((weekday) => {
          const row = hours.find((item) => item.weekday === weekday);
          if (!row) return null;
          return (
            <li key={weekday} className="flex flex-wrap items-center gap-3 py-2 text-sm">
              <label className="flex w-36 items-center gap-2 font-medium text-slate-800">
                <input
                  type="checkbox"
                  checked={row.isOpen}
                  onChange={(event) =>
                    update(weekday, {
                      isOpen: event.target.checked,
                      openTime: event.target.checked ? (row.openTime ?? '08:00') : null,
                      closeTime: event.target.checked ? (row.closeTime ?? '17:00') : null,
                    })
                  }
                />
                {WEEKDAY_NAMES[weekday]}
              </label>
              {row.isOpen ? (
                <span className="flex items-center gap-2">
                  <input
                    type="time"
                    aria-label={`${WEEKDAY_NAMES[weekday]} opening time`}
                    value={row.openTime ?? ''}
                    onChange={(event) => update(weekday, { openTime: event.target.value })}
                    className="rounded-lg border border-slate-300 px-2 py-1"
                  />
                  to
                  <input
                    type="time"
                    aria-label={`${WEEKDAY_NAMES[weekday]} closing time`}
                    value={row.closeTime ?? ''}
                    onChange={(event) => update(weekday, { closeTime: event.target.value })}
                    className="rounded-lg border border-slate-300 px-2 py-1"
                  />
                </span>
              ) : (
                <span className="text-slate-500">Closed</span>
              )}
            </li>
          );
        })}
      </ul>

      <label className="flex items-center gap-2 text-sm text-slate-700">
        <input type="checkbox" checked={acceptsEmergency} onChange={(event) => setAcceptsEmergency(event.target.checked)} />
        I accept urgent appointment requests
      </label>

      <Button loading={save.isPending} onClick={handleSave}>
        Save availability
      </Button>
    </div>
  );
}

function UnavailableDates({ dates }: { dates: AvailabilityState['unavailableDates'] }) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState('');
  const [reason, setReason] = useState('');

  const onSuccess = (state: AvailabilityState) => queryClient.setQueryData(QUERY_KEY, state);
  const onError = (error: unknown) => toast.error(getErrorMessage(error));

  const add = useMutation({
    mutationFn: addUnavailableDate,
    onSuccess: (state) => {
      onSuccess(state);
      toast.success('Date blocked');
      setDate('');
      setReason('');
    },
    onError,
  });
  const remove = useMutation({ mutationFn: removeUnavailableDate, onSuccess, onError });

  return (
    <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5">
      <div>
        <h2 className="font-semibold text-brand-900">Days you are not available</h2>
        <p className="text-xs text-slate-500">Holidays, travel or full schedules. Customers will see you as unavailable on these dates.</p>
      </div>

      <div className="grid items-end gap-3 sm:grid-cols-[auto_1fr_auto]">
        <FormField label="Date" type="date" min={todayInLagos()} value={date} onChange={(event) => setDate(event.target.value)} />
        <FormField
          label="Reason (optional)"
          value={reason}
          maxLength={120}
          onChange={(event) => setReason(event.target.value)}
        />
        <Button disabled={!date} loading={add.isPending} onClick={() => add.mutate({ date, reason })}>
          Block date
        </Button>
      </div>

      {dates.length === 0 ? (
        <p className="text-sm text-slate-500">No blocked dates.</p>
      ) : (
        <ul className="divide-y divide-slate-100">
          {dates.map((item) => (
            <li key={item.id} className="flex items-center justify-between py-2 text-sm">
              <span>
                <strong>{formatShortDate(item.date)}</strong>
                {item.reason && <span className="text-slate-600"> · {item.reason}</span>}
              </span>
              <button
                aria-label={`Unblock ${item.date}`}
                className="text-slate-400 hover:text-red-600"
                disabled={remove.isPending}
                onClick={() => remove.mutate(item.id)}
              >
                <X className="h-4 w-4" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

export function AvailabilityPage() {
  const { data, isPending, isError, error } = useQuery({ queryKey: QUERY_KEY, queryFn: fetchAvailability });

  if (isPending) return <Loader2 className="h-5 w-5 animate-spin text-brand-600" />;
  if (isError) return <p className="text-sm text-red-600">{getErrorMessage(error)}</p>;

  return (
    <section className="space-y-6">
      <h1 className="text-2xl font-bold text-brand-900">Availability</h1>
      <HoursEditor initial={data} />
      <UnavailableDates dates={data.unavailableDates} />
    </section>
  );
}