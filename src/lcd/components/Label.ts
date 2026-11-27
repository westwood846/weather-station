import { LcdComponent } from '../component';
import { type TextStyle, approxTextWidth, textElement } from '../svg';

export interface LabelOptions extends TextStyle {
  /** Printed labels are always visible and have no segments. Default: false. */
  printed?: boolean;
}

/** A text such as a unit ("hPa") or caption. Switchable unless printed. */
export class Label extends LcdComponent {
  constructor(text: string, options: LabelOptions) {
    super(approxTextWidth(text, options), options.size);
    const el = textElement(text, 0, 0, options);
    if (options.printed) this.addPrint(el);
    else this.addSegment('text', el);
  }

  setOn(on: boolean): void {
    this.setSegment('text', on);
  }
}

export interface LabelSetItem {
  id: string;
  text: string;
}

export interface LabelSetOptions extends TextStyle {
  /** Default: "row". */
  direction?: 'row' | 'column';
  /** Distance between label centres (row) or baselines (column). */
  pitch: number;
}

/**
 * A group of switchable text labels, one segment per item, e.g. the days of
 * the week. In a row each label is centred in a slot of `pitch` width; in a
 * column labels are left-aligned.
 */
export class LabelSet extends LcdComponent {
  constructor(items: readonly LabelSetItem[], options: LabelSetOptions) {
    const row = (options.direction ?? 'row') === 'row';
    const width = row
      ? items.length * options.pitch
      : Math.max(...items.map((item) => approxTextWidth(item.text, options)));
    const height = row ? options.size : (items.length - 1) * options.pitch + options.size;
    super(width, height);

    items.forEach((item, i) => {
      const el = row
        ? textElement(item.text, (i + 0.5) * options.pitch, 0, options, 'middle')
        : textElement(item.text, 0, i * options.pitch, options, 'start');
      this.addSegment(item.id, el);
    });
  }

  /** Lights the given labels, all others go dark. */
  select(...ids: string[]): void {
    this.showOnly(ids);
  }
}
