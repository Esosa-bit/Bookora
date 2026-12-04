interface BarChartProps {
  data: { label: string; value: number }[];
  /** Describes the chart for screen readers. */
  label: string;
  format?: (value: number) => string;
}

export function BarChart({ data, label, format = String }: BarChartProps) {
  const max = Math.max(1, ...data.map((point) => point.value));
  const total = data.reduce((sum, point) => sum + point.value, 0);

  return (
    <figure>
      <div role="img" aria-label={`${label}. Total ${format(total)}, highest day ${format(max === 1 && total === 0 ? 0 : max)}.`} className="flex h-40 items-end gap-0.5">
        {data.map((point) => (
          <div
            key={point.label}
            title={`${point.label}: ${format(point.value)}`}
            data-testid="bar"
            style={{ height: `${(point.value / max) * 100}%` }}
            className={`min-h-[2px] flex-1 rounded-t ${point.value > 0 ? 'bg-brand-500' : 'bg-slate-200'}`}
          />
        ))}
      </div>
      <figcaption className="mt-1 flex justify-between text-[10px] text-slate-500">
        <span>{data[0]?.label}</span>
        <span>{data[data.length - 1]?.label}</span>
      </figcaption>
    </figure>
  );
}