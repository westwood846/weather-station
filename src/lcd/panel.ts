import { LcdComponent, LcdGroup } from './component';
import { svg } from './svg';

export interface LcdPanelOptions {
  /** Size of the panel's coordinate space (the SVG viewBox). */
  width: number;
  height: number;
  /** Accessible description of the panel. */
  label?: string;
}

let panelCount = 0;

/**
 * The LCD glass: an SVG element that hosts components. It scales to the width
 * of its container; all positions are given in panel units.
 */
export class LcdPanel {
  readonly element: SVGSVGElement;
  private readonly content: LcdGroup;

  constructor(host: Element, options: LcdPanelOptions) {
    const { width, height } = options;
    const shadowId = `lcd-shadow-${++panelCount}`;

    this.element = svg('svg', {
      viewBox: `0 0 ${width} ${height}`,
      class: 'lcd-panel',
      role: 'img',
      'aria-label': options.label ?? 'LCD display',
    });

    // The liquid crystal layer sits slightly above the reflector, so active
    // segments cast a faint shadow. Off segments are so light that theirs is
    // invisible.
    this.element.append(
      svg(
        'defs',
        {},
        svg(
          'filter',
          { id: shadowId, x: '-5%', y: '-5%', width: '110%', height: '110%' },
          svg('feDropShadow', {
            dx: 1.6,
            dy: 2.2,
            stdDeviation: 0.8,
            'flood-color': '#000',
            'flood-opacity': 0.22,
          }),
        ),
      ),
    );

    this.content = new LcdGroup(width, height);
    this.content.root.setAttribute('filter', `url(#${shadowId})`);
    this.element.append(this.content.root);
    host.append(this.element);
  }

  add<C extends LcdComponent>(component: C, x: number, y: number, scale = 1): C {
    return this.content.add(component, x, y, scale);
  }

  setLabel(label: string): void {
    this.element.setAttribute('aria-label', label);
  }

  setAll(on: boolean): void {
    this.content.setAll(on);
  }

  clear(): void {
    this.content.clear();
  }
}
