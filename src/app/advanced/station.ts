import {
  BarGraph,
  Colon,
  CompassRose,
  Frame,
  Label,
  LabelSet,
  LcdPanel,
  SegmentDisplay,
  SegmentIcon,
} from '../../lcd';
import { beaufort, describeWeather, humidityComfort } from '../../weather/conditions';
import type { CurrentWeather } from '../../weather/openMeteo';
import type { Station } from '../station';
import { TREND_ICON, WEATHER_ICON, type WeatherSymbol } from '../icons';

const WEEKDAYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'] as const;
const pad2 = (n: number) => String(n).padStart(2, '0');

/**
 * The advanced weather station's screen layout. Builds the panel from LCD components
 * and maps clock and weather data onto them.
 */
export class AdvancedStation implements Station {
  readonly panel: LcdPanel;

  private readonly weatherIcon: SegmentIcon<WeatherSymbol>;
  private readonly conditions: LabelSet;

  private readonly hours: SegmentDisplay;
  private readonly colon: Colon;
  private readonly minutes: SegmentDisplay;
  private readonly seconds: SegmentDisplay;
  private readonly date: SegmentDisplay;
  private readonly weekday: LabelSet;

  private readonly temperature: SegmentDisplay;
  private readonly temperatureUnit: Label;
  private readonly feelsLike: SegmentDisplay;

  private readonly humidity: SegmentDisplay;
  private readonly humidityUnit: Label;
  private readonly comfort: LabelSet;

  private readonly windDirection: CompassRose;
  private readonly windSpeed: SegmentDisplay;
  private readonly windUnit: Label;
  private readonly windStrength: BarGraph;

  private readonly pressure: SegmentDisplay;
  private readonly pressureUnit: Label;
  private readonly pressureTrend: SegmentIcon;

  constructor(host: Element) {
    this.panel = new LcdPanel(host, { width: 820, height: 560, label: 'Weather station display' });
    const caption = { size: 11, letterSpacing: 1, printed: true };

    // Current conditions symbol
    const sky = this.panel.add(new Frame({ width: 320, height: 210, title: 'WEATHER' }), 16, 16);
    this.weatherIcon = sky.add(new SegmentIcon(WEATHER_ICON), 30, 30);
    this.conditions = sky.add(
      new LabelSet(
        [
          { id: 'clear', text: 'CLEAR' },
          { id: 'cloudy', text: 'CLOUDY' },
          { id: 'fog', text: 'FOG' },
          { id: 'rain', text: 'RAIN' },
          { id: 'snow', text: 'SNOW' },
          { id: 'storm', text: 'STORM' },
        ],
        { size: 10, pitch: 48 },
      ),
      16,
      184,
    );

    // Clock and calendar
    const clock = this.panel.add(new Frame({ width: 458, height: 210, title: 'TIME' }), 346, 16);
    const timeTop = 50;
    const timeHeight = 88;
    const big = { height: timeHeight, digits: 2 };
    this.hours = clock.add(new SegmentDisplay(big), 18, timeTop);
    this.colon = clock.add(new Colon({ height: timeHeight }), 18 + this.hours.width + 8, timeTop);
    this.minutes = clock.add(new SegmentDisplay(big), 18 + this.hours.width + 8 + this.colon.width + 8, timeTop);

    // Date and seconds in a column to the right: date top-aligned and seconds
    // bottom-aligned with the large digits.
    const columnX = 18 + this.hours.width + 8 + this.colon.width + 8 + this.minutes.width + 24;
    const small = 32;
    clock.add(new Label('DATE', caption), columnX, timeTop - 15);
    this.date = clock.add(new SegmentDisplay({ height: small, digits: 4 }), columnX, timeTop);
    this.seconds = clock.add(new SegmentDisplay({ height: small, digits: 2 }), columnX, timeTop + timeHeight - small);
    this.weekday = clock.add(
      new LabelSet(
        WEEKDAYS.slice(1)
          .concat('su')
          .map((id) => ({ id, text: id.toUpperCase() })),
        { size: 18, pitch: 58, letterSpacing: 1 },
      ),
      26,
      172,
    );

    // Outdoor temperature
    const outdoor = this.panel.add(new Frame({ width: 488, height: 170, title: 'OUTDOOR' }), 16, 236);
    this.temperature = outdoor.add(new SegmentDisplay({ height: 100, digits: 4 }), 20, 46);
    this.temperatureUnit = outdoor.add(new Label('°C', { size: 34 }), 344, 42);
    outdoor.add(new Label('FEELS LIKE', caption), 374, 98);
    this.feelsLike = outdoor.add(new SegmentDisplay({ height: 32, digits: 4 }), 370, 116);

    // Relative humidity
    const humid = this.panel.add(new Frame({ width: 290, height: 170, title: 'HUMIDITY' }), 514, 236);
    this.humidity = humid.add(new SegmentDisplay({ height: 100, digits: 2 }), 20, 46);
    this.humidityUnit = humid.add(new Label('%', { size: 34 }), 178, 42);
    this.comfort = humid.add(
      new LabelSet(
        [
          { id: 'dry', text: 'DRY' },
          { id: 'comfort', text: 'COMFORT' },
          { id: 'wet', text: 'WET' },
        ],
        { size: 13, pitch: 20, direction: 'column', letterSpacing: 0.5 },
      ),
      182,
      90,
    );

    // Wind
    const wind = this.panel.add(new Frame({ width: 488, height: 128, title: 'WIND' }), 16, 416);
    this.windDirection = wind.add(new CompassRose({ radius: 38 }), 16, 12);
    this.windSpeed = wind.add(new SegmentDisplay({ height: 64, digits: 3 }), 150, 36);
    this.windUnit = wind.add(new Label('km/h', { size: 18 }), 304, 82);
    this.windStrength = wind.add(new BarGraph({ bars: 12, width: 104, height: 56, gap: 3, rising: true }), 366, 30);
    wind.add(new Label('BEAUFORT', caption), 380, 94);

    // Air pressure
    const air = this.panel.add(new Frame({ width: 290, height: 128, title: 'PRESSURE' }), 514, 416);
    this.pressure = air.add(new SegmentDisplay({ height: 56, digits: 4 }), 16, 44);
    this.pressureUnit = air.add(new Label('hPa', { size: 18 }), 196, 82);
    this.pressureTrend = air.add(new SegmentIcon(TREND_ICON), 240, 38);
  }

  /** Lights every segment for a moment, like a real device at power-on. */
  async selfTest(durationMs: number): Promise<void> {
    this.panel.setAll(true);
    await new Promise((resolve) => setTimeout(resolve, durationMs));
    this.panel.clear();
  }

  showTime(now: Date): void {
    this.hours.setText(pad2(now.getHours()));
    this.minutes.setText(pad2(now.getMinutes()));
    this.seconds.setText(pad2(now.getSeconds()));
    this.colon.setOn(now.getMilliseconds() < 500);
    this.date.setText(`${pad2(now.getDate())}.${pad2(now.getMonth() + 1)}`);
    this.weekday.select(WEEKDAYS[now.getDay()]);
  }

  /** Dashes everywhere: shown before the first reading arrives. */
  showNoData(): void {
    this.temperature.setText('--.-');
    this.feelsLike.setText('--.-');
    this.humidity.setText('--');
    this.windSpeed.setText('--');
    this.pressure.setText('----');
    for (const unit of [this.temperatureUnit, this.humidityUnit, this.windUnit, this.pressureUnit]) unit.setOn(true);
  }

  showError(): void {
    this.showNoData();
    this.temperature.setText('Err');
  }

  showWeather(w: CurrentWeather): void {
    const condition = describeWeather(w.weatherCode, w.isDay);
    this.weatherIcon.showSymbols(...condition.symbols);
    this.conditions.select(...condition.labels);

    this.temperature.setNumber(w.temperature, 1);
    this.feelsLike.setNumber(w.apparentTemperature, 1);
    this.temperatureUnit.setOn(true);

    this.humidity.setNumber(Math.min(99, w.humidity));
    this.humidityUnit.setOn(true);
    this.comfort.select(humidityComfort(w.humidity));

    this.windDirection.setDirection(w.windSpeed >= 1 ? w.windDirection : null);
    this.windSpeed.setNumber(w.windSpeed);
    this.windUnit.setOn(true);
    this.windStrength.setLevel(beaufort(w.windSpeed));

    this.pressure.setNumber(w.pressure);
    this.pressureUnit.setOn(true);
    this.pressureTrend.showOnly(w.pressureTrend ? [w.pressureTrend] : []);

    this.panel.setLabel(
      `Temperature ${w.temperature.toFixed(1)} °C, feels like ${w.apparentTemperature.toFixed(1)} °C, ` +
        `humidity ${Math.round(w.humidity)} %, wind ${Math.round(w.windSpeed)} km/h, ` +
        `pressure ${Math.round(w.pressure)} hPa`,
    );
  }
}
