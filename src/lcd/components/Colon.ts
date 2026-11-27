import { LcdComponent } from '../component';
import { svg } from '../svg';

export interface ColonOptions {
  /** Height of the digits the colon sits between. */
  height: number;
  /** Dot size. Default: 0.12 × height (matches the default digit thickness). */
  thickness?: number;
  /** Italic slant in degrees, should match the digits. Default: 6. */
  slant?: number;
}

/** A clock colon, one segment called "colon". */
export class Colon extends LcdComponent {
  constructor(options: ColonOptions) {
    const t = options.thickness ?? options.height * 0.12;
    const tan = Math.tan(((options.slant ?? 6) * Math.PI) / 180);
    const h = options.height;
    super(t + tan * h, h);

    const dot = (cy: number) =>
      svg('rect', { x: tan * (h - cy), y: cy - t / 2, width: t, height: t, fill: 'currentColor' });
    this.addSegment('colon', svg('g', {}, dot(h * 0.3), dot(h * 0.7)));
  }

  setOn(on: boolean): void {
    this.setSegment('colon', on);
  }
}
