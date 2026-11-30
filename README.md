# Weather Station

A browser app that shows the current weather like a cheap home weather
station with a segmented LCD. Plain TypeScript + Vite, no UI framework.
Weather data comes from [Open-Meteo](https://open-meteo.com/) (free, no API key).

**Live:** https://westwood846.github.io/weather-station/ (deployed by GitHub Actions on every push to `main`)

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # type-check + production build into dist/
```

Location: `?lat=48.14&lon=11.58` in the URL, else browser geolocation, else
Berlin. Data refreshes every 10 minutes.

The toggle below the device switches between station implementations
(Classic, Advanced); the choice is remembered in `localStorage`.

## macOS desktop widget

`macos/` wraps the app in a small native Mac app (no Xcode project needed, just
the command-line tools). It shows the station in a transparent window on the
desktop: behind all other windows, on every Space, and clicks pass through.

```sh
macos/build.sh             # -> macos/build/Weather Station.app
macos/build.sh --install   # also copy it to ~/Applications
```

The menu bar icon (thermometer) sets the station, size and corner, and turns
on Open at Login (from a script: `open -a "Weather Station" --args --open-at-login`). The app asks for your location once and remembers it.
It bundles a copy of `dist/` and loads it with `?widget`, which hides the page
around the device and lets the window fit itself to the device. To debug the
page: Safari → Develop → this Mac → Weather Station.

## Layout

```
src/
  lcd/            generic segmented-LCD framework (knows nothing about weather)
    component.ts    LcdComponent base class, LcdGroup container
    panel.ts        LcdPanel: the SVG "glass" hosting components
    svg.ts          SVG/shape helpers
    font.ts         seven-segment character map
    components/     SevenSegmentDigit, SegmentDisplay, Colon, SegmentIcon,
                    Label, LabelSet, BarGraph, ColumnChart, CompassRose, Frame
  weather/        Open-Meteo client, location lookup, WMO code mapping
  app/            the stations and their shared icon artwork
    station.ts      Station interface + list of selectable implementations
    classic/        the original screen layout
    advanced/       classic plus a 24-hour history graph that cycles through
                    temperature, humidity, wind speed and pressure
  main.ts         wiring: clock tick, refresh loop
  style.css       casing + LCD look (on/off colors, blinking)
```

## The LCD framework

Everything is drawn as SVG in a fixed coordinate space (the panel's viewBox)
and scales with the page.

- A **segment** is a named SVG element that is either on (dark) or off
  (faintly ghosted). Segments draw in `currentColor`; `style.css` decides how
  `.lcd-seg` and `.lcd-seg.on` look. Segments can also blink.
- **Printed** artwork (frames, captions) is always visible.
- An **`LcdComponent`** owns segments, printed artwork and child components,
  all relative to its own (0, 0). Generic methods: `setSegment(id, on)`,
  `setBlinking(id)`, `showOnly(ids)`, `setAll(on)`, `clear()`.
- **`LcdPanel`** is the root. `panel.add(component, x, y)` places a
  component; `Frame` (and `LcdGroup`) can contain components the same way.

### Adding a reading to the station

Compose existing components in a station's layout, e.g. `src/app/advanced/station.ts`:

```ts
const uv = this.panel.add(new Frame({ width: 200, height: 120, title: 'UV INDEX' }), x, y);
this.uv = uv.add(new SegmentDisplay({ height: 60, digits: 2 }), 20, 40);
// later
this.uv.setNumber(5);
```

Then make the panel larger (or rearrange frames) so it fits.

### Writing a new component

Subclass `LcdComponent`, pass the size to `super`, create shapes in the
constructor and expose domain methods:

```ts
import { LcdComponent, polygon, strokePath } from '../lcd';

export class BatteryIndicator extends LcdComponent {
  constructor() {
    super(40, 20);
    this.addPrint(strokePath('M 0 0 H 36 V 20 H 0 Z M 38 6 V 14', 1.5));
    for (let i = 0; i < 3; i++) {
      this.addSegment(`level${i}`, polygon([[3 + i * 11, 3], [12 + i * 11, 3], [12 + i * 11, 17], [3 + i * 11, 17]]));
    }
  }

  setLevel(n: number): void {
    for (let i = 0; i < 3; i++) this.setSegment(`level${i}`, i < n);
  }
}
```

For pure artwork with on/off parts (new weather symbols, arrows, status
icons) you usually don't need a class: describe it as an `IconDefinition`
(see `src/app/icons.ts`) and use `new SegmentIcon(definition)`.

### Rule: segments never overlap

On real LCD glass every segment is its own electrode, so segments cannot
overlap each other or the printed artwork, and neighbours need a small gap.
To show different pictures in the same spot, split them into segments and
combine those into **symbols**:

```ts
segments: { limb: ..., sunEdge: ..., moonEdge: ..., rays: ... },
symbols: {
  sun:  ['limb', 'sunEdge', 'rays'],
  moon: ['limb', 'moonEdge'],   // shares the left arc with the sun
},
// later
icon.showSymbols('moon', 'cloud');
```

In development builds `reportOverlaps` (from `src/lcd/overlap.ts`) checks
the whole panel at startup and logs any overlapping elements to the browser
console as warnings. `findOverlaps(svg)` returns the same list for use in
tests.
