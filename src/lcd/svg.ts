const SVG_NS = 'http://www.w3.org/2000/svg';

export type Attrs = Record<string, string | number | undefined>;

/** Creates an SVG element with the given attributes and children. */
export function svg<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Attrs = {},
  ...children: (Node | string)[]
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [name, value] of Object.entries(attrs)) {
    if (value !== undefined) el.setAttribute(name, String(value));
  }
  el.append(...children);
  return el;
}

export type Point = readonly [number, number];

/** A filled polygon drawn in the current segment color. */
export function polygon(points: readonly Point[]): SVGPolygonElement {
  return svg('polygon', {
    points: points.map(([x, y]) => `${round(x)},${round(y)}`).join(' '),
    fill: 'currentColor',
  });
}

/** A filled shape from SVG path data. */
export function fillPath(d: string): SVGPathElement {
  return svg('path', { d, fill: 'currentColor' });
}

/** An outlined shape from SVG path data, with round caps and joins. */
export function strokePath(d: string, width: number): SVGPathElement {
  return svg('path', {
    d,
    fill: 'none',
    stroke: 'currentColor',
    'stroke-width': width,
    'stroke-linecap': 'round',
    'stroke-linejoin': 'round',
  });
}

/** SVG path data for a full circle. */
export function circlePath(cx: number, cy: number, r: number): string {
  return `M ${cx - r} ${cy} a ${r} ${r} 0 1 0 ${2 * r} 0 a ${r} ${r} 0 1 0 ${-2 * r} 0 Z`;
}

/** A point at a compass angle (degrees, 0 = up, clockwise) on a circle. */
export function polarPoint(cx: number, cy: number, r: number, degrees: number): [number, number] {
  const a = (degrees * Math.PI) / 180;
  return [cx + r * Math.sin(a), cy - r * Math.cos(a)];
}

/** Compass angle (degrees, 0 = up, clockwise) from (cx, cy) to (x, y), in 0..360. */
export function compassAngle(cx: number, cy: number, x: number, y: number): number {
  const deg = (Math.atan2(x - cx, cy - y) * 180) / Math.PI;
  return (deg + 360) % 360;
}

/** SVG path data for a circular arc, drawn clockwise from one compass angle to another. */
export function arcPath(cx: number, cy: number, r: number, fromDegrees: number, toDegrees: number): string {
  const sweep = (((toDegrees - fromDegrees) % 360) + 360) % 360;
  const [x1, y1] = polarPoint(cx, cy, r, fromDegrees);
  const [x2, y2] = polarPoint(cx, cy, r, toDegrees);
  return `M ${round(x1)} ${round(y1)} A ${r} ${r} 0 ${sweep > 180 ? 1 : 0} 1 ${round(x2)} ${round(y2)}`;
}

/** The angle in degrees that an arc of the given length spans on a circle. */
export function arcDegrees(length: number, radius: number): number {
  return (length / radius) * (180 / Math.PI);
}

export interface TextStyle {
  /** Font size in panel units. */
  size: number;
  weight?: number;
  letterSpacing?: number;
}

/** A text element whose baseline sits so that the text roughly spans y..y+size. */
export function textElement(
  content: string,
  x: number,
  y: number,
  style: TextStyle,
  anchor: 'start' | 'middle' | 'end' = 'start',
): SVGTextElement {
  return svg(
    'text',
    {
      x,
      y: y + style.size * 0.82,
      class: 'lcd-text',
      'font-size': style.size,
      'font-weight': style.weight ?? 700,
      'letter-spacing': style.letterSpacing,
      'text-anchor': anchor,
      fill: 'currentColor',
    },
    content,
  );
}

/**
 * Estimated rendered width of a text. Good enough for laying out short
 * uppercase labels; avoids measuring text before it is in the document.
 */
export function approxTextWidth(content: string, style: TextStyle): number {
  return content.length * style.size * 0.66 + Math.max(0, content.length - 1) * (style.letterSpacing ?? 0);
}

export function round(n: number): number {
  return Math.round(n * 100) / 100;
}
