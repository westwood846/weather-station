export interface Coordinates {
  latitude: number;
  longitude: number;
}

export type PressureTrend = 'rising' | 'steady' | 'falling';

export interface CurrentWeather {
  time: Date;
  /** °C */
  temperature: number;
  /** °C */
  apparentTemperature: number;
  /** % */
  humidity: number;
  /** WMO weather interpretation code. */
  weatherCode: number;
  isDay: boolean;
  /** km/h, 10 m above ground. */
  windSpeed: number;
  /** Degrees the wind is coming from, 0 = north. */
  windDirection: number;
  /** hPa, reduced to mean sea level. */
  pressure: number;
  /** Change over the last three hours, null if unknown. */
  pressureTrend: PressureTrend | null;
}

interface OpenMeteoResponse {
  current: {
    /** Unix seconds. */
    time: number;
    temperature_2m: number;
    apparent_temperature: number;
    relative_humidity_2m: number;
    weather_code: number;
    is_day: number;
    wind_speed_10m: number;
    wind_direction_10m: number;
    pressure_msl: number;
  };
  hourly?: {
    pressure_msl?: (number | null)[];
  };
}

const CURRENT_VARIABLES = [
  'temperature_2m',
  'apparent_temperature',
  'relative_humidity_2m',
  'weather_code',
  'is_day',
  'wind_speed_10m',
  'wind_direction_10m',
  'pressure_msl',
];

/** Fetches current conditions from the free Open-Meteo API (no key needed). */
export async function fetchCurrentWeather(where: Coordinates, signal?: AbortSignal): Promise<CurrentWeather> {
  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: where.latitude.toFixed(3),
    longitude: where.longitude.toFixed(3),
    current: CURRENT_VARIABLES.join(','),
    hourly: 'pressure_msl',
    past_hours: '3',
    forecast_hours: '1',
    wind_speed_unit: 'kmh',
    timeformat: 'unixtime',
  }).toString();

  const response = await fetch(url, { signal });
  if (!response.ok) throw new Error(`Open-Meteo request failed: HTTP ${response.status}`);
  const data = (await response.json()) as OpenMeteoResponse;
  const c = data.current;

  return {
    time: new Date(c.time * 1000),
    temperature: c.temperature_2m,
    apparentTemperature: c.apparent_temperature,
    humidity: c.relative_humidity_2m,
    weatherCode: c.weather_code,
    isDay: c.is_day === 1,
    windSpeed: c.wind_speed_10m,
    windDirection: c.wind_direction_10m,
    pressure: c.pressure_msl,
    pressureTrend: pressureTrend(data.hourly?.pressure_msl),
  };
}

function pressureTrend(series: (number | null)[] | undefined): PressureTrend | null {
  const values = (series ?? []).filter((v): v is number => typeof v === 'number');
  if (values.length < 2) return null;
  const delta = values[values.length - 1] - values[0];
  if (delta > 1) return 'rising';
  if (delta < -1) return 'falling';
  return 'steady';
}
