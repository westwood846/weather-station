import type { Coordinates } from './openMeteo';

/** Used when no location is given and geolocation is unavailable or denied. */
export const FALLBACK_LOCATION: Coordinates = { latitude: 52.52, longitude: 13.41 }; // Berlin

/**
 * Where to show the weather for, in order of preference:
 * 1. `?lat=..&lon=..` in the page URL
 * 2. the browser's geolocation
 * 3. FALLBACK_LOCATION
 */
export function resolveLocation(): Promise<Coordinates> {
  const params = new URLSearchParams(window.location.search);
  const latitude = Number.parseFloat(params.get('lat') ?? '');
  const longitude = Number.parseFloat(params.get('lon') ?? '');
  if (Number.isFinite(latitude) && Number.isFinite(longitude)) {
    return Promise.resolve({ latitude, longitude });
  }

  if (!('geolocation' in navigator)) return Promise.resolve(FALLBACK_LOCATION);

  return new Promise((resolve) => {
    navigator.geolocation.getCurrentPosition(
      (pos) => resolve({ latitude: pos.coords.latitude, longitude: pos.coords.longitude }),
      () => resolve(FALLBACK_LOCATION),
      { timeout: 10_000, maximumAge: 30 * 60_000 },
    );
  });
}
