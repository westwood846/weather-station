import { LcdGroup } from '../component';
import { approxTextWidth, svg, textElement } from '../svg';

export interface FrameOptions {
  width: number;
  height: number;
  /** Caption shown in a dark tab in the top-left corner. */
  title?: string;
  /** Corner radius. Default: 10. */
  radius?: number;
  /** Line width. Default: 2. */
  stroke?: number;
  /** Default: 13. */
  titleSize?: number;
}

/**
 * A printed box that groups related readings. It is also a container: use
 * `add` to place components relative to its top-left corner.
 */
export class Frame extends LcdGroup {
  constructor(options: FrameOptions) {
    super(options.width, options.height);
    const r = options.radius ?? 10;
    const s = options.stroke ?? 2;

    this.addPrint(
      svg('rect', {
        x: s / 2,
        y: s / 2,
        width: options.width - s,
        height: options.height - s,
        rx: r,
        fill: 'none',
        stroke: 'currentColor',
        'stroke-width': s,
      }),
    );

    if (options.title) {
      const style = { size: options.titleSize ?? 13, letterSpacing: 1.5 };
      const tabHeight = style.size + 9;
      const tabWidth = approxTextWidth(options.title, style) + r + 8;
      this.addPrint(
        svg('path', {
          d: `M 0 ${tabHeight} V ${r} A ${r} ${r} 0 0 1 ${r} 0 H ${tabWidth + tabHeight * 0.7} L ${tabWidth} ${tabHeight} Z`,
          fill: 'currentColor',
        }),
      );
      const caption = textElement(options.title, r, (tabHeight - style.size) / 2, style);
      caption.classList.add('lcd-knockout');
      this.addPrint(caption);
    }
  }
}
