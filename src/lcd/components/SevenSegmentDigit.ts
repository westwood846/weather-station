import { LcdComponent } from '../component';
import { glyphFor } from '../font';
import { polygon, svg } from '../svg';

export interface DigitOptions {
  height: number;
  /** Width of the upright digit body. Default: 0.55 × height. */
  width?: number;
  /** Segment stroke thickness. Default: 0.12 × height. */
  thickness?: number;
  /** Gap between neighbouring segments. Default: 0.15 × thickness. */
  gap?: number;
  /** Italic slant in degrees. Default: 6. */
  slant?: number;
  /** Adds a decimal point segment ("dp") to the lower right. Default: false. */
  decimalPoint?: boolean;
}

export interface DigitMetrics {
  height: number;
  bodyWidth: number;
  thickness: number;
  gap: number;
  slant: number;
  /** Horizontal offset of the top edge caused by the slant. */
  shift: number;
  /** Total width including the slant. */
  width: number;
}

export function digitMetrics(o: DigitOptions): DigitMetrics {
  const height = o.height;
  const bodyWidth = o.width ?? height * 0.55;
  const thickness = o.thickness ?? height * 0.12;
  const gap = o.gap ?? thickness * 0.15;
  const slant = o.slant ?? 6;
  const shift = Math.tan((slant * Math.PI) / 180) * height;
  return { height, bodyWidth, thickness, gap, slant, shift, width: bodyWidth + shift };
}

/** One seven-segment digit with segments "a"–"g" and an optional "dp". */
export class SevenSegmentDigit extends LcdComponent {
  readonly metrics: DigitMetrics;
  private readonly hasDecimalPoint: boolean;

  constructor(options: DigitOptions) {
    const m = digitMetrics(options);
    super(m.width, m.height);
    this.metrics = m;
    this.hasDecimalPoint = options.decimalPoint ?? false;

    const { bodyWidth: w, height: h, thickness: t, gap, slant, shift } = m;
    const body = svg('g', { transform: `translate(${shift} 0) skewX(${-slant})` });
    this.root.append(body);

    // Hexagonal segments with pointed ends, the classic LCD shape.
    const horizontal = (cy: number, x1: number, x2: number) =>
      polygon([
        [x1, cy],
        [x1 + t / 2, cy - t / 2],
        [x2 - t / 2, cy - t / 2],
        [x2, cy],
        [x2 - t / 2, cy + t / 2],
        [x1 + t / 2, cy + t / 2],
      ]);
    const vertical = (cx: number, y1: number, y2: number) =>
      polygon([
        [cx, y1],
        [cx + t / 2, y1 + t / 2],
        [cx + t / 2, y2 - t / 2],
        [cx, y2],
        [cx - t / 2, y2 - t / 2],
        [cx - t / 2, y1 + t / 2],
      ]);

    const left = t / 2;
    const right = w - t / 2;
    const top = t / 2;
    const bottom = h - t / 2;
    const middle = h / 2;

    this.addSegment('a', horizontal(top, left + gap, right - gap), body);
    this.addSegment('b', vertical(right, top + gap, middle - gap), body);
    this.addSegment('c', vertical(right, middle + gap, bottom - gap), body);
    this.addSegment('d', horizontal(bottom, left + gap, right - gap), body);
    this.addSegment('e', vertical(left, middle + gap, bottom - gap), body);
    this.addSegment('f', vertical(left, top + gap, middle - gap), body);
    this.addSegment('g', horizontal(middle, left + gap, right - gap), body);

    if (this.hasDecimalPoint) {
      // Sits in the space between this digit and the next one.
      this.addSegment('dp', svg('rect', { x: w + t * 0.35, y: h - t, width: t, height: t, fill: 'currentColor' }), body);
    }
  }

  /** Shows a character (see SEVEN_SEGMENT_FONT) and optionally the decimal point. */
  show(char: string, decimalPoint = false): void {
    const glyph = glyphFor(char);
    for (const seg of 'abcdefg') this.setSegment(seg, glyph.includes(seg));
    if (this.hasDecimalPoint) this.setSegment('dp', decimalPoint);
  }
}
