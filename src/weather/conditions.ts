import type { WeatherSymbol } from '../app/icons';

export type ConditionLabel = 'clear' | 'cloudy' | 'fog' | 'rain' | 'snow' | 'storm';

export interface ConditionDisplay {
  symbols: WeatherSymbol[];
  labels: ConditionLabel[];
}

/** Maps a WMO weather code (as used by Open-Meteo) to icon symbols and labels. */
export function describeWeather(code: number, isDay: boolean): ConditionDisplay {
  const sky: WeatherSymbol = isDay ? 'sun' : 'moon';

  switch (code) {
    case 0:
    case 1:
      return { symbols: [sky], labels: ['clear'] };
    case 2:
      return { symbols: [sky, 'cloud'], labels: ['clear', 'cloudy'] };
    case 3:
      return { symbols: ['cloud'], labels: ['cloudy'] };
    case 45:
    case 48:
      return { symbols: ['cloud', 'fog'], labels: ['fog'] };
    case 51:
    case 53:
    case 55:
      return { symbols: ['cloud', 'drizzle'], labels: ['rain'] };
    case 56:
    case 57:
      return { symbols: ['cloud', 'drizzle', 'sleet'], labels: ['rain', 'snow'] };
    case 61:
    case 63:
    case 65:
      return { symbols: ['cloud', 'rain'], labels: ['rain'] };
    case 66:
    case 67:
      return { symbols: ['cloud', 'rain', 'snow'], labels: ['rain', 'snow'] };
    case 71:
    case 73:
    case 75:
    case 77:
      return { symbols: ['cloud', 'snow'], labels: ['snow'] };
    case 80:
    case 81:
    case 82:
      return { symbols: [sky, 'cloud', 'rain'], labels: ['rain'] };
    case 85:
    case 86:
      return { symbols: [sky, 'cloud', 'snow'], labels: ['snow'] };
    case 95:
      return { symbols: ['cloud', 'lightning', 'rain'], labels: ['storm', 'rain'] };
    case 96:
    case 99:
      return { symbols: ['cloud', 'lightning', 'rain', 'snow'], labels: ['storm'] };
    default:
      return { symbols: [], labels: [] };
  }
}

/** Beaufort number 0–12 for a wind speed in km/h. */
export function beaufort(kmh: number): number {
  const limits = [1, 6, 12, 20, 29, 39, 50, 62, 75, 89, 103, 118];
  return limits.filter((limit) => kmh >= limit).length;
}

export type Comfort = 'dry' | 'comfort' | 'wet';

export function humidityComfort(percent: number): Comfort {
  if (percent < 30) return 'dry';
  if (percent > 60) return 'wet';
  return 'comfort';
}
