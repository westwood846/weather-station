import {
  BarGraph,
  Colon,
  ColumnChart,
  CompassRose,
  Frame,
  Label,
  LabelSet,
  LcdPanel,
  SegmentDisplay,
  SegmentIcon,
} from '../../lcd';
import { beaufort, describeWeather, humidityComfort } from '../../weather/conditions';
import { HISTORY_HOURS, type CurrentWeather, type WeatherHistory } from '../../weather/openMeteo';
import type { Station } from '../station';
import { TREND_ICON, WEATHER_ICON, type WeatherSymbol } from '../icons';
import { HISTORY_QUANTITIES, scaleSeries } from './history';

const WEEKDAYS = ['su', 'mo', 'tu', 'we', 'th', 'fr', 'sa'] as const;
const pad2 = (n: number) => String(n).padStart(2, '0');

/** How long the history graph shows each quantity. */
const HISTORY_CYCLE_MS = 5000;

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

  private readonly historyChart: ColumnChart;
  private readonly historyHigh: SegmentDisplay;
  private readonly historyLow: SegmentDisplay;
  private readonly historyQuantity: LabelSet;
  private history: WeatherHistory | null = null;
  private historyIndex = 0;

  constructor(host: Element) {
    this.panel = new LcdPanel(host, { width: 820, height: 768, label: 'Weather station display' });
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

    // 24-hour history, cycling through the quantities. Scale limits on the
    // left, one column per hour, the shown quantity on the right.
    const past = this.panel.add(new Frame({ width: 788, height: 198, title: 'HISTORY 24H' }), 16, 554);
    const chartTop = 40;
    const chartHeight = 120;
    const scaleDigits = { height: 28, digits: 4 };
    this.historyHigh = past.add(new SegmentDisplay(scaleDigits), 16, chartTop);
    this.historyLow = past.add(new SegmentDisplay(scaleDigits), 16, chartTop + chartHeight - scaleDigits.height);

    const chartX = 128;
    const chartWidth = 500;
    const columnGap = 4;
    this.historyChart = past.add(
      new ColumnChart({ columns: HISTORY_HOURS, levels: 10, width: chartWidth, height: chartHeight, columnGap }),
      chartX,
      chartTop,
    );

    // Hour marks under the columns: column i is (HISTORY_HOURS - 1 - i) hours ago.
    const pitch = (chartWidth + columnGap) / HISTORY_HOURS;
    for (const hoursAgo of [18, 12, 6, 0]) {
      const label = new Label(hoursAgo === 0 ? 'NOW' : `-${hoursAgo}H`, caption);
      const center = chartX + (HISTORY_HOURS - 1 - hoursAgo) * pitch + (pitch - columnGap) / 2;
      past.add(label, center - label.width / 2, chartTop + chartHeight + 12);
    }

    this.historyQuantity = past.add(
      new LabelSet(
        [
          { id: 'temperature', text: 'TEMP °C' },
          { id: 'humidity', text: 'HUMIDITY %' },
          { id: 'windSpeed', text: 'WIND km/h' },
          { id: 'pressure', text: 'PRESSURE hPa' },
        ],
        { size: 14, pitch: 34, direction: 'column', letterSpacing: 0.5 },
      ),
      652,
      chartTop + 4,
    );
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

    const index = Math.floor(now.getTime() / HISTORY_CYCLE_MS) % HISTORY_QUANTITIES.length;
    if (index !== this.historyIndex || !this.historyQuantity.isOn(HISTORY_QUANTITIES[index].id)) {
      this.historyIndex = index;
      this.showHistory();
    }
  }

  /** Draws the current quantity of the history graph, or an empty graph without data. */
  private showHistory(): void {
    const quantity = HISTORY_QUANTITIES[this.historyIndex].id;
    this.historyQuantity.select(quantity);
    const scaled = this.history && scaleSeries(this.history, quantity, this.historyChart.levels);
    this.historyChart.setHeights(scaled?.heights ?? []);
    this.historyHigh.setNumber(scaled?.high);
    this.historyLow.setNumber(scaled?.low);
  }

  /** Dashes everywhere: shown before the first reading arrives. */
  showNoData(): void {
    this.temperature.setText('--.-');
    this.feelsLike.setText('--.-');
    this.humidity.setText('--');
    this.windSpeed.setText('--');
    this.pressure.setText('----');
    for (const unit of [this.temperatureUnit, this.humidityUnit, this.windUnit, this.pressureUnit]) unit.setOn(true);
    this.history = null;
    this.showHistory();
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

    this.history = w.history;
    this.showHistory();

    this.panel.setLabel(
      `Temperature ${w.temperature.toFixed(1)} °C, feels like ${w.apparentTemperature.toFixed(1)} °C, ` +
        `humidity ${Math.round(w.humidity)} %, wind ${Math.round(w.windSpeed)} km/h, ` +
        `pressure ${Math.round(w.pressure)} hPa`,
    );
  }
}
