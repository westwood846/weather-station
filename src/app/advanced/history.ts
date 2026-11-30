import type { WeatherHistory } from '../../weather/openMeteo';

export type HistoryQuantity = 'temperature' | 'humidity' | 'windSpeed' | 'pressure';

interface ScaleRule {
  /** Fixed bottom of the scale; otherwise the series minimum. */
  min?: number;
  /** Fixed top of the scale; otherwise the series maximum. */
  max?: number;
  /** Smallest range shown, so a flat series doesn't fill the chart with noise. */
  minSpan: number;
  /** Scale limits are rounded outwards to multiples of this. */
  step: number;
}

/** The order the history graph cycles through, with how each one is scaled. */
export const HISTORY_QUANTITIES: readonly { id: HistoryQuantity; scale: ScaleRule }[] = [
  { id: 'temperature', scale: { minSpan: 6, step: 1 } },
  { id: 'humidity', scale: { min: 0, max: 100, minSpan: 100, step: 10 } },
  { id: 'windSpeed', scale: { min: 0, minSpan: 10, step: 5 } },
  { id: 'pressure', scale: { minSpan: 10, step: 1 } },
];

export interface ScaledSeries {
  /** Bottom and top of the scale, in the quantity's unit. */
  low: number;
  high: number;
  /** Lit levels per column, 1..levels; null where there is no value. */
  heights: (number | null)[];
}

/** Maps one series of the history onto a column chart with `levels` levels. */
export function scaleSeries(history: WeatherHistory, quantity: HistoryQuantity, levels: number): ScaledSeries | null {
  const series = history[quantity];
  const values = series.filter((v): v is number => typeof v === 'number');
  if (values.length === 0) return null;

  const rule = HISTORY_QUANTITIES.find((q) => q.id === quantity)!.scale;
  let low = rule.min ?? Math.floor(Math.min(...values) / rule.step) * rule.step;
  let high = rule.max ?? Math.ceil(Math.max(...values) / rule.step) * rule.step;

  const missing = rule.minSpan - (high - low);
  if (missing > 0) {
    if (rule.min !== undefined) high += missing;
    else if (rule.max !== undefined) low -= missing;
    else {
      low -= Math.floor(missing / 2 / rule.step) * rule.step;
      high = low + rule.minSpan;
    }
  }

  // Even the lowest value lights one level, so it reads differently from "no data".
  const heights = series.map((v) =>
    typeof v === 'number' ? 1 + Math.round(((v - low) / (high - low)) * (levels - 1)) : null,
  );
  return { low, high, heights };
}
