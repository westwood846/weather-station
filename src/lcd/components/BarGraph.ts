import { LcdComponent } from '../component';
import { svg } from '../svg';

export interface BarGraphOptions {
  bars: number;
  width: number;
  height: number;
  /** Space between bars. Default: 3. */
  gap?: number;
  /** Bars grow in height from left to right. Default: false. */
  rising?: boolean;
  /** Height of the first bar when rising. Default: 0.2 × height. */
  minHeight?: number;
}

/** A level meter. Segments are "bar0" (left) to "bar{n-1}". */
export class BarGraph extends LcdComponent {
  readonly bars: number;

  constructor(options: BarGraphOptions) {
    super(options.width, options.height);
    this.bars = options.bars;

    const gap = options.gap ?? 3;
    const barWidth = (options.width - gap * (options.bars - 1)) / options.bars;
    const minHeight = options.minHeight ?? options.height * 0.2;

    for (let i = 0; i < options.bars; i++) {
      const h = options.rising
        ? minHeight + ((options.height - minHeight) * i) / Math.max(1, options.bars - 1)
        : options.height;
      this.addSegment(
        `bar${i}`,
        svg('rect', { x: i * (barWidth + gap), y: options.height - h, width: barWidth, height: h, fill: 'currentColor' }),
      );
    }
  }

  /** Lights the first `count` bars. */
  setLevel(count: number): void {
    for (let i = 0; i < this.bars; i++) this.setSegment(`bar${i}`, i < count);
  }

  /** Lights a share of the bars, 0..1. */
  setFraction(fraction: number): void {
    this.setLevel(Math.round(Math.min(1, Math.max(0, fraction)) * this.bars));
  }
}
