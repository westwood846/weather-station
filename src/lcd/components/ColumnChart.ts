import { LcdComponent } from '../component';
import { svg } from '../svg';

export interface ColumnChartOptions {
  columns: number;
  /** Stacked segments per column. */
  levels: number;
  width: number;
  height: number;
  /** Space between columns. Default: 3. */
  columnGap?: number;
  /** Space between the stacked segments of a column. Default: 2. */
  levelGap?: number;
}

/**
 * A grid of stacked blocks for a bar chart, like the history graph of a home
 * weather station. Segments are "c{column}l{level}"; column 0 is on the left,
 * level 0 at the bottom.
 */
export class ColumnChart extends LcdComponent {
  readonly columns: number;
  readonly levels: number;

  constructor(options: ColumnChartOptions) {
    super(options.width, options.height);
    this.columns = options.columns;
    this.levels = options.levels;

    const columnGap = options.columnGap ?? 3;
    const levelGap = options.levelGap ?? 2;
    const columnWidth = (options.width - columnGap * (options.columns - 1)) / options.columns;
    const levelHeight = (options.height - levelGap * (options.levels - 1)) / options.levels;

    for (let c = 0; c < options.columns; c++) {
      for (let l = 0; l < options.levels; l++) {
        this.addSegment(
          `c${c}l${l}`,
          svg('rect', {
            x: c * (columnWidth + columnGap),
            y: options.height - (l + 1) * levelHeight - l * levelGap,
            width: columnWidth,
            height: levelHeight,
            fill: 'currentColor',
          }),
        );
      }
    }
  }

  /** Lights the bottom `heights[i]` levels of column i; null or missing leaves it dark. */
  setHeights(heights: readonly (number | null)[]): void {
    for (let c = 0; c < this.columns; c++) {
      const h = heights[c] ?? 0;
      for (let l = 0; l < this.levels; l++) this.setSegment(`c${c}l${l}`, l < h);
    }
  }
}
