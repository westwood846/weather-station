import type { LcdPanel } from '../lcd';
import type { CurrentWeather } from '../weather/openMeteo';
import { AdvancedStation } from './advanced/station';
import { ClassicStation } from './classic/station';

/** What main.ts needs from a weather station implementation. */
export interface Station {
  readonly panel: LcdPanel;
  /** Lights every segment for a moment, like a real device at power-on. */
  selfTest(durationMs: number): Promise<void>;
  showTime(now: Date): void;
  /** Shown before the first reading arrives. */
  showNoData(): void;
  showError(): void;
  showWeather(weather: CurrentWeather): void;
}

export interface StationVariant {
  id: string;
  name: string;
  create(host: Element): Station;
}

/** The selectable implementations; the first one is the default. */
export const STATION_VARIANTS: readonly StationVariant[] = [
  { id: 'classic', name: 'Classic', create: (host) => new ClassicStation(host) },
  { id: 'advanced', name: 'Advanced', create: (host) => new AdvancedStation(host) },
];
