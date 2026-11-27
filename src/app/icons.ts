import { type IconDefinition, arcDegrees, arcPath, compassAngle, polarPoint } from '../lcd';

const STROKE = 3.5;

function sunRays(cx: number, cy: number, inner: number, outer: number): string {
  return Array.from({ length: 8 }, (_, i) => {
    const [x1, y1] = polarPoint(cx, cy, inner, i * 45);
    const [x2, y2] = polarPoint(cx, cy, outer, i * 45);
    return `M ${x1} ${y1} L ${x2} ${y2}`;
  }).join(' ');
}

function snowflake(cx: number, cy: number, r: number): string {
  return [0, 60, 120]
    .map((deg) => {
      const [x1, y1] = polarPoint(cx, cy, r, deg);
      const [x2, y2] = polarPoint(cx, cy, r, deg + 180);
      return `M ${x1} ${y1} L ${x2} ${y2}`;
    })
    .join(' ');
}

/**
 * Sun and moon share one disc, split into three arcs that meet at two
 * junctions on the right side:
 *
 *   limb      the left part of the circle        (sun + moon)
 *   sunEdge   the right part of the circle       (sun)
 *   moonEdge  an arc curving into the disc       (moon: limb + moonEdge = crescent)
 *
 * Arc ends stop short of the junctions so neighbouring segments never touch.
 * At the crescent tips limb and moonEdge meet at an acute angle, so moonEdge
 * keeps a larger distance there.
 */
function skyDisc(cx: number, cy: number, r: number) {
  const junction = 25; // compass angle of the upper junction; the lower one mirrors it
  const innerRadius = r * 0.92;
  const outerGap = arcDegrees(3, r);

  // The inner arc passes through both junctions and bulges to the left.
  const [jx, jy] = polarPoint(cx, cy, r, junction);
  const halfChord = cy - jy;
  const icx = jx + Math.sqrt(innerRadius ** 2 - halfChord ** 2);
  const upper = compassAngle(icx, cy, jx, jy);
  const lower = compassAngle(icx, cy, jx, cy + halfChord);
  const innerGap = arcDegrees(9, innerRadius);

  return {
    limb: arcPath(cx, cy, r, 180 - junction + outerGap, 360 + junction - outerGap),
    sunEdge: arcPath(cx, cy, r, junction + outerGap, 180 - junction - outerGap),
    moonEdge: arcPath(icx, cy, innerRadius, lower + innerGap, upper - innerGap),
  };
}

const disc = skyDisc(50, 48, 21);
const drop = (x: number) => ({ d: `M ${x} 100 l -6 16`, stroke: STROKE });

/** Weather symbol. 260 × 150, no two segments overlap. */
export const WEATHER_ICON = {
  width: 260,
  height: 150,
  segments: {
    limb: { d: disc.limb, stroke: STROKE },
    sunEdge: { d: disc.sunEdge, stroke: STROKE },
    moonEdge: { d: disc.moonEdge, stroke: STROKE },
    rays: { d: sunRays(50, 48, 30, 40), stroke: STROKE },
    cloud: {
      d: 'M 127 89 A 20 20 0 0 1 124 50 A 30 30 0 0 1 177 34 A 28 28 0 0 1 234 49 A 20 20 0 0 1 247 89 Z',
      stroke: 4,
    },
    drop1: drop(140),
    drop2: drop(165),
    drop3: drop(222),
    drop4: drop(247),
    flake1: { d: snowflake(152, 134, 8), stroke: 3 },
    flake2: { d: snowflake(234, 134, 8), stroke: 3 },
    bolt: { d: 'M 192 98 L 176 124 L 187 124 L 180 146 L 202 116 L 190 116 L 198 98 Z' },
    fog: { d: 'M 14 106 H 92 M 24 119 H 102 M 14 132 H 92', stroke: STROKE },
  },
  symbols: {
    sun: ['limb', 'sunEdge', 'rays'],
    moon: ['limb', 'moonEdge'],
    cloud: ['cloud'],
    drizzle: ['drop2', 'drop3'],
    rain: ['drop1', 'drop2', 'drop3', 'drop4'],
    sleet: ['flake1'],
    snow: ['flake1', 'flake2'],
    lightning: ['bolt'],
    fog: ['fog'],
  },
} as const satisfies IconDefinition;

export type WeatherSymbol = keyof typeof WEATHER_ICON.symbols;


/** Pressure trend arrows "rising", "steady", "falling" stacked vertically. 40 × 72. */
export const TREND_ICON: IconDefinition = {
  width: 40,
  height: 72,
  segments: {
    rising: { d: 'M 6 20 L 32 6 M 21 4 L 33 5.5 L 28 16', stroke: 3.5 },
    steady: { d: 'M 4 36 H 34 M 26 28 L 34 36 L 26 44', stroke: 3.5 },
    falling: { d: 'M 6 52 L 32 66 M 21 68 L 33 66.5 L 28 56', stroke: 3.5 },
  },
};
