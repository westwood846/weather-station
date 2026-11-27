import { LcdComponent } from '../component';
import { circlePath, fillPath, round, strokePath, svg, textElement } from '../svg';

export interface CompassRoseOptions {
  /** Outer radius of the sector ring. */
  radius: number;
  /** Width of the sector ring. Default: 0.4 × radius. */
  ringWidth?: number;
  /** Number of direction sectors. Default: 16. */
  sectors?: number;
  /** Gap between sectors in degrees. Default: 4. */
  gapDegrees?: number;
}

/**
 * A ring of direction sectors with printed N/E/S/W letters. Segments are
 * "s0" (north) to "s{n-1}", clockwise.
 */
export class CompassRose extends LcdComponent {
  readonly sectors: number;

  constructor(options: CompassRoseOptions) {
    const r = options.radius;
    const labelSize = r * 0.3;
    const padding = labelSize * 1.5;
    const size = 2 * (r + padding);
    super(size, size);

    this.sectors = options.sectors ?? 16;
    const inner = r - (options.ringWidth ?? r * 0.4);
    const gap = options.gapDegrees ?? 4;
    const step = 360 / this.sectors;
    const c = size / 2;

    const point = (deg: number, radius: number) => {
      const a = (deg * Math.PI) / 180;
      return `${round(c + radius * Math.sin(a))} ${round(c - radius * Math.cos(a))}`;
    };

    for (let i = 0; i < this.sectors; i++) {
      const a0 = i * step - step / 2 + gap / 2;
      const a1 = i * step + step / 2 - gap / 2;
      const d = [
        `M ${point(a0, r)}`,
        `A ${r} ${r} 0 0 1 ${point(a1, r)}`,
        `L ${point(a1, inner)}`,
        `A ${inner} ${inner} 0 0 0 ${point(a0, inner)}`,
        'Z',
      ].join(' ');
      this.addSegment(`s${i}`, fillPath(d));
    }

    this.addPrint(strokePath(circlePath(c, c, inner - 4), 1.5));
    this.addPrint(fillPath(circlePath(c, c, 2.5)));
    const labels = svg('g');
    (['N', 'E', 'S', 'W'] as const).forEach((letter, i) => {
      const a = (i * 90 * Math.PI) / 180;
      const dist = r + padding * 0.55;
      const x = c + dist * Math.sin(a);
      const y = c - dist * Math.cos(a) - labelSize / 2;
      labels.append(textElement(letter, x, y, { size: labelSize }, 'middle'));
    });
    this.addPrint(labels);
  }

  /** Lights the sector containing the direction in degrees; null clears. */
  setDirection(degrees: number | null): void {
    if (degrees == null || !Number.isFinite(degrees)) {
      this.showOnly([]);
      return;
    }
    const normalized = ((degrees % 360) + 360) % 360;
    this.showOnly([`s${Math.round(normalized / (360 / this.sectors)) % this.sectors}`]);
  }
}
