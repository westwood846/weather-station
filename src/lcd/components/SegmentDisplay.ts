import { LcdComponent } from '../component';
import { type DigitOptions, SevenSegmentDigit, digitMetrics } from './SevenSegmentDigit';

export interface SegmentDisplayOptions extends Omit<DigitOptions, 'decimalPoint'> {
  digits: number;
  /** Space between digits. Default: 1.6 × thickness. */
  spacing?: number;
  /**
   * Which digits get a decimal point: true for all, false for none, or a list
   * of digit indices. Default: all but the last digit.
   */
  decimalPoints?: boolean | readonly number[];
}

interface Cell {
  char: string;
  dp: boolean;
}

/** A row of seven-segment digits that shows short texts and numbers. */
export class SegmentDisplay extends LcdComponent {
  readonly digits: readonly SevenSegmentDigit[];

  constructor(options: SegmentDisplayOptions) {
    const m = digitMetrics(options);
    const spacing = options.spacing ?? m.thickness * 1.6;
    const count = options.digits;
    super(count * m.width + (count - 1) * spacing, m.height);

    const dp = options.decimalPoints;
    const hasDecimalPoint = (i: number) =>
      dp === undefined ? i < count - 1 : typeof dp === 'boolean' ? dp : dp.includes(i);

    const digits: SevenSegmentDigit[] = [];
    for (let i = 0; i < count; i++) {
      const digit = new SevenSegmentDigit({ ...options, decimalPoint: hasDecimalPoint(i) });
      digits.push(this.addChild(digit, i * (m.width + spacing), 0));
    }
    this.digits = digits;
  }

  /**
   * Shows a text. A "." or "," lights the decimal point of the preceding
   * character instead of taking a digit of its own. Text that does not fit is
   * shown as dashes.
   */
  setText(text: string, align: 'left' | 'right' = 'right'): void {
    const cells: Cell[] = [];
    for (const char of text) {
      const last = cells.at(-1);
      if (char === '.' || char === ',') {
        if (last && !last.dp) last.dp = true;
        else cells.push({ char: ' ', dp: true });
      } else {
        cells.push({ char, dp: false });
      }
    }

    const n = this.digits.length;
    if (cells.length > n) {
      this.setText('-'.repeat(n));
      return;
    }
    const padding: Cell[] = Array.from({ length: n - cells.length }, () => ({ char: ' ', dp: false }));
    const all = align === 'right' ? [...padding, ...cells] : [...cells, ...padding];
    all.forEach((cell, i) => this.digits[i].show(cell.char, cell.dp));
  }

  /** Shows a number with a fixed number of decimals; null shows dashes. */
  setNumber(value: number | null | undefined, decimals = 0): void {
    if (value == null || !Number.isFinite(value)) {
      this.setText('-'.repeat(this.digits.length));
      return;
    }
    let text = value.toFixed(decimals);
    if (/^-0(\.0*)?$/.test(text)) text = text.slice(1); // no "-0.0"
    this.setText(text);
  }
}
