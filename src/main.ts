import './style.css';
import { STATION_VARIANTS, type Station, type StationVariant } from './app/station';
import { reportOverlaps } from './lcd';
import { resolveLocation } from './weather/location';
import { fetchCurrentWeather } from './weather/openMeteo';

const REFRESH_MS = 10 * 60_000;
const VARIANT_KEY = 'weather-station:variant';

const params = new URLSearchParams(window.location.search);
/** `?widget`: embedded in the macOS desktop widget (see macos/), no page chrome around the device. */
const widgetMode = params.has('widget');
if (widgetMode) document.documentElement.classList.add('widget');

const host = document.querySelector('#screen');
const switcher = document.querySelector('#station-switch');
if (!host || !switcher) throw new Error('Missing #screen or #station-switch element');

let variant = loadVariant();
let station = mount(variant);
/** Re-applies the current readings, so a newly mounted station shows the same data. */
let showReadings: ((s: Station) => void) | null = null;

function mount(v: StationVariant): Station {
  host!.replaceChildren();
  const s = v.create(host!);
  // Lets the CSS size the device so the whole panel fits the window height.
  const { width, height } = s.panel.element.viewBox.baseVal;
  document.documentElement.style.setProperty('--panel-aspect', String(width / height));
  if (import.meta.env.DEV) {
    // Segment LCDs can't have overlapping segments; catch layout mistakes early.
    reportOverlaps(s.panel.element);
  }
  return s;
}

/** `?station=<id>` wins over the choice remembered in this browser. */
function loadVariant(): StationVariant {
  let id = params.get('station');
  if (id === null) {
    try {
      id = localStorage.getItem(VARIANT_KEY);
    } catch {
      // Storage unavailable: use the default.
    }
  }
  return STATION_VARIANTS.find((v) => v.id === id) ?? STATION_VARIANTS[0];
}

function selectVariant(v: StationVariant): void {
  if (v === variant) return;
  variant = v;
  try {
    // The widget keeps its own setting; don't change the browser's.
    if (!widgetMode) localStorage.setItem(VARIANT_KEY, v.id);
  } catch {
    // Not persisted; the choice still applies until reload.
  }
  station = mount(v);
  station.showTime(new Date());
  showReadings?.(station);
  renderSwitcher();
}

const buttons = STATION_VARIANTS.map((v) => {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = v.name;
  button.addEventListener('click', () => selectVariant(v));
  return button;
});
switcher.append(...buttons);

function renderSwitcher(): void {
  STATION_VARIANTS.forEach((v, i) => buttons[i].setAttribute('aria-pressed', String(v === variant)));
}
renderSwitcher();

if (widgetMode) {
  // Hooks for the native widget: it switches stations without a reload and
  // sizes its window to the device.
  const bridge = window as unknown as {
    weatherStation?: { select(id: string): void };
    webkit?: { messageHandlers?: { widgetSize?: { postMessage(size: { width: number; height: number }): void } } };
  };
  bridge.weatherStation = {
    select(id) {
      const v = STATION_VARIANTS.find((candidate) => candidate.id === id);
      if (v) selectVariant(v);
    },
  };
  const device = document.querySelector('.device');
  if (device) {
    new ResizeObserver(() => {
      const { width, height } = device.getBoundingClientRect();
      bridge.webkit?.messageHandlers?.widgetSize?.postMessage({ width, height });
    }).observe(device);
  }
}

async function start(): Promise<void> {
  await station.selfTest(1500);

  const tick = () => station.showTime(new Date());
  tick();
  setInterval(tick, 250);

  showReadings = (s) => s.showNoData();
  showReadings(station);
  const location = await resolveLocation();

  let lastUpdate = 0;
  let hasData = false;
  let inFlight = false;

  const refresh = async () => {
    if (inFlight) return;
    inFlight = true;
    try {
      const weather = await fetchCurrentWeather(location);
      showReadings = (s) => s.showWeather(weather);
      showReadings(station);
      hasData = true;
      lastUpdate = Date.now();
    } catch (error) {
      console.error(error);
      if (!hasData) {
        showReadings = (s) => s.showError();
        showReadings(station);
      }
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
