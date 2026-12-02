type Point = { label: string; value: number };

/** A smooth path through the points that never overshoots them (monotone cubic, Fritsch–Carlson). */
function smoothPath(xs: number[], ys: number[]): string {
  const n = xs.length;
  if (n < 2) return n ? `M${xs[0]} ${ys[0]}` : "";
  const slope = xs.slice(1).map((x, index) => (ys[index + 1] - ys[index]) / (x - xs[index]));
  const tangent = xs.map((_, index) => {
    if (index === 0) return slope[0];
    if (index === n - 1) return slope[n - 2];
    const [before, after] = [slope[index - 1], slope[index]];
    return before * after <= 0 ? 0 : (before + after) / 2;
  });
  let d = `M${xs[0].toFixed(2)} ${ys[0].toFixed(2)}`;
  for (let index = 0; index < n - 1; index++) {
    const third = (xs[index + 1] - xs[index]) / 3;
    const c1 = [xs[index] + third, ys[index] + tangent[index] * third];
    const c2 = [xs[index + 1] - third, ys[index + 1] - tangent[index + 1] * third];
    d += ` C${c1[0].toFixed(2)} ${c1[1].toFixed(2)} ${c2[0].toFixed(2)} ${c2[1].toFixed(2)} ${xs[index + 1].toFixed(2)} ${ys[index + 1].toFixed(2)}`;
  }
  return d;
}

/**
 * A line chart drawn with SVG, no chart library (spec 2026-10-29 §3). The line is drawn in a stretched 100×100 box so it
 * fills any width; the dots and labels are HTML laid over it at the same percentages, so they stay round and readable on
 * a phone. The scale fits the values to the nearest ten and labels its ticks. The figure carries its own label and a
 * visually hidden table, so the numbers are readable without seeing the line.
 */
export function Sparkline({
  points, label, min, max, height = 240, fill = false,
}: {
  points: Point[];
  label: string;
  min?: number;
  max?: number;
  height?: number;
  /** Grows to the height its card is given (the card a flex column), never below `height`. */
  fill?: boolean;
}) {
  const values = points.map(point => point.value);
  const low = min ?? Math.max(0, Math.floor((Math.min(...values) - 5) / 10) * 10);
  const high = max ?? Math.min(100, Math.ceil((Math.max(...values) + 5) / 10) * 10);
  const step = high - low > 40 ? 20 : 10;
  const ticks = Array.from({ length: Math.floor((high - low) / step) + 1 }, (_, index) => low + index * step);
  const x = (index: number) => (index * 100) / Math.max(1, points.length - 1);
  const y = (value: number) => (1 - (value - low) / Math.max(1, high - low)) * 100;
  const xs = points.map((_, index) => x(index));
  const ys = points.map(point => y(point.value));
  const line = smoothPath(xs, ys);
  const area = points.length ? `${line} L100 100 L0 100 Z` : "";
  const lastIndex = points.length - 1;

  return (
    <figure className={fill ? "flex flex-1 flex-col" : undefined}>
      <div className={`relative ${fill ? "flex-1" : ""}`} style={fill ? { minHeight: height } : { height }}>
        {/* The plot: a left gutter for the scale, a bottom one for the months. */}
        <div className="absolute bottom-7 left-9 right-3 top-4">
          {ticks.map(tick => (
            <div key={tick} aria-hidden className="absolute inset-x-0 border-t border-marino/[0.07]" style={{ top: `${y(tick)}%` }}>
              <span className="absolute -left-9 -translate-y-1/2 text-[11px] tabular-nums text-marino/65">{tick}</span>
            </div>
          ))}
          <svg role="img" aria-label={label} viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 h-full w-full overflow-visible">
            <path d={area} className="fill-cielo/15" />
            <path
              d={line}
              className="fill-none stroke-marino"
              strokeWidth={2}
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {points.map((point, index) => {
            const last = index === lastIndex;
            return (
              <span key={point.label} aria-hidden>
                <span
                  className={`absolute -translate-x-1/2 -translate-y-1/2 rounded-full ${
                    last ? "h-3 w-3 bg-marino ring-4 ring-cielo/35" : "h-2 w-2 border-2 border-marino bg-white"
                  }`}
                  style={{ left: `${x(index)}%`, top: `${y(point.value)}%` }}
                />
                {last && (
                  <span
                    className="absolute -translate-x-1/2 -translate-y-full rounded-full bg-marino px-2 py-0.5 font-heading text-xs font-medium tabular-nums text-white"
                    style={{ left: `${x(index)}%`, top: `calc(${y(point.value)}% - 12px)` }}
                  >
                    {point.value}
                  </span>
                )}
                <span
                  className={`absolute top-full mt-2.5 -translate-x-1/2 text-[11px] ${last ? "font-semibold text-marino" : "text-marino/65"}`}
                  style={{ left: `${x(index)}%` }}
                >
                  {point.label}
                </span>
              </span>
            );
          })}
        </div>
      </div>
      <table className="sr-only">
        <caption>{label}</caption>
        <tbody>
          {points.map(point => (
            <tr key={point.label}>
              <th scope="row">{point.label}</th>
              <td>{point.value}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </figure>
  );
}

/**
 * The gauge's half circle, small: a score out of 100 drawn as the arc a list row can carry next to its number. It is
 * decoration beside the figure, so it is hidden from assistive technology.
 */
export function ScoreArc({ score }: { score: number | null }) {
  const value = score === null ? 0 : Math.min(100, Math.max(0, score));
  // A half circle of radius 10 is 31.4 long; the dash shows the share of it the score covers.
  const length = Math.PI * 10;
  return (
    <svg aria-hidden viewBox="0 0 24 14" className="h-3.5 w-6 shrink-0">
      <path d="M2 12 A10 10 0 0 1 22 12" className="fill-none stroke-marino/10" strokeWidth={3} strokeLinecap="round" />
      {score !== null && (
        <path
          d="M2 12 A10 10 0 0 1 22 12"
          className="fill-none stroke-cielo"
          strokeWidth={3}
          strokeLinecap="round"
          strokeDasharray={`${(value / 100) * length} ${length}`}
        />
      )}
    </svg>
  );
}

/** A horizontal progress bar with a visible label. */
export function Progress({ value, label }: { value: number; label: string }) {
  const pct = Math.round(Math.min(100, Math.max(0, value)));
  return (
    <div>
      <div className="flex justify-between text-sm text-marino/75">
        <span>{label}</span>
        <span className="font-semibold tabular-nums text-marino">{pct}%</span>
      </div>
      <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="mt-3 h-2 rounded-full bg-marino/[0.08]">
        <div className="h-2 rounded-full bg-marino transition-[width] duration-500 ease-out motion-reduce:transition-none" style={{ width: `${pct}%` }} />
      </div>
    </div>
  );
}
