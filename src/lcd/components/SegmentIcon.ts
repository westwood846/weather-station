import { LcdComponent } from '../component';
import { fillPath, strokePath, svg } from '../svg';

/** One shape of an icon: filled by default, outlined when `stroke` is set. */
export interface IconShape {
  d: string;
  stroke?: number;
}

/**
 * A custom-drawn icon made of named segments, like the weather symbols on a
 * real station's glass. A segment may consist of several shapes.
 *
 * Like on real LCD glass, segments must not overlap. To draw different
 * pictures in the same spot, split them into segments and define *symbols*:
 * named sets of segments. A segment can belong to several symbols (e.g. the
 * left half of a disc is part of both a sun and a crescent moon).
 */
export interface IconDefinition<Symbol extends string = string> {
  width: number;
  height: number;
  segments: Readonly<Record<string, IconShape | readonly IconShape[]>>;
  symbols?: Readonly<Record<Symbol, readonly string[]>>;
}

export class SegmentIcon<Symbol extends string = string> extends LcdComponent {
  private readonly symbols: Readonly<Partial<Record<Symbol, readonly string[]>>>;

  constructor(definition: IconDefinition<Symbol>) {
    super(definition.width, definition.height);
    for (const [id, shapes] of Object.entries(definition.segments)) {
      const list: readonly IconShape[] = Array.isArray(shapes) ? shapes : [shapes as IconShape];
      const elements = list.map((s) => (s.stroke ? strokePath(s.d, s.stroke) : fillPath(s.d)));
      this.addSegment(id, elements.length === 1 ? elements[0] : svg('g', {}, ...elements));
    }

    const symbols: Partial<Record<Symbol, readonly string[]>> = definition.symbols ?? {};
    this.symbols = symbols;
    for (const [name, ids] of Object.entries<readonly string[] | undefined>(symbols)) {
      if (!ids) continue;
      const unknown = ids.filter((id) => !(id in definition.segments));
      if (unknown.length) throw new Error(`SegmentIcon: symbol "${name}" uses unknown segments ${unknown.join(', ')}`);
    }
  }

  /** Lights the segments of the given symbols, all others go dark. */
  showSymbols(...names: Symbol[]): void {
    this.showOnly(
      names.flatMap((name) => {
        const ids = this.symbols[name];
        if (!ids) throw new Error(`SegmentIcon: no symbol "${name}"`);
        return ids;
      }),
    );
  }
}
