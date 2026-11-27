import './style.css';
import { WeatherStation } from './app/station';
import { reportOverlaps } from './lcd';
import { resolveLocation } from './weather/location';
import { fetchCurrentWeather } from './weather/openMeteo';

const REFRESH_MS = 10 * 60_000;

const host = document.querySelector('#screen');
if (!host) throw new Error('Missing #screen element');
const station = new WeatherStation(host);

if (import.meta.env.DEV) {
  // Segment LCDs can't have overlapping segments; catch layout mistakes early.
  reportOverlaps(station.panel.element);
}

async function start(): Promise<void> {
  await station.selfTest(1500);

  const tick = () => station.showTime(new Date());
  tick();
  setInterval(tick, 250);

  station.showNoData();
  const location = await resolveLocation();

  let lastUpdate = 0;
  let hasData = false;
  let inFlight = false;

  const refresh = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      station.showWeather(await fetchCurrentWeather(location));
      hasData = true;
      lastUpdate = Date.now();
    } catch (error) {
      console.error(error);
      if (!hasData) station.showError();
    } finally {
      inFlight = false;
    }
  };

  await refresh();
  setInterval(refresh, REFRESH_MS);
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - lastUpdate > REFRESH_MS) void refresh();
  });
}

void start();
