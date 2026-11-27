import { svg } from './svg';

/**
 * Base class for everything drawn on the LCD.
 *
 * A component owns an SVG group (`root`) in its own coordinate space, starting
 * at (0, 0) and spanning `width` x `height`. It can contain:
 *
 * - **Segments**: named, individually switchable elements. On segments are
 *   drawn dark, off segments stay faintly visible ("ghosting"), like on real
 *   LCD glass. Each segment is one SVG element (or group) that draws itself in
 *   `currentColor`, so the stylesheet controls the on/off look.
 * - **Printed artwork**: always visible (frames, captions).
 * - **Child components**, positioned inside this one.
 *
 * Subclasses build their shapes in the constructor using `addSegment`,
 * `addPrint` and `addChild`, and expose domain methods (`setNumber`,
 * `setDirection`, ...) built on top of `setSegment` / `showOnly`.
 */
export abstract class LcdComponent {
  readonly root: SVGGElement = svg('g');
  private readonly segments = new Map<string, SVGElement>();
  private readonly children: LcdComponent[] = [];

  protected constructor(
    readonly width: number,
    readonly height: number,
  ) {
    this.root.dataset.component = new.target.name;
  }

  /** Positions this component inside its parent. */
  moveTo(x: number, y: number, scale = 1): this {
    const s = scale === 1 ? '' : ` scale(${scale})`;
    this.root.setAttribute('transform', `translate(${x} ${y})${s}`);
    return this;
  }

  /** Ids of this component's own segments (not those of its children). */
  get segmentIds(): string[] {
    return [...this.segments.keys()];
  }

  isOn(id: string): boolean {
    return this.lookup(id).classList.contains('on');
  }

  setSegment(id: string, on = true): void {
    const el = this.lookup(id);
    el.classList.toggle('on', on);
    if (!on) el.classList.remove('blink');
  }

  /** Blinking segments are on and flash at 1 Hz. */
  setBlinking(id: string, blinking = true): void {
    const el = this.lookup(id);
    el.classList.toggle('blink', blinking);
    if (blinking) el.classList.add('on');
  }

  /** Turns on exactly the given segments of this component, all others off. */
  showOnly(ids: Iterable<string>): void {
    const wanted = new Set(ids);
    for (const id of wanted) this.lookup(id);
    for (const [id, el] of this.segments) {
      el.classList.toggle('on', wanted.has(id));
      el.classList.remove('blink');
    }
  }

  /** Switches every segment of this component and all its children. */
  setAll(on: boolean): void {
    for (const id of this.segments.keys()) this.setSegment(id, on);
    for (const child of this.children) child.setAll(on);
  }

  clear(): void {
    this.setAll(false);
  }

  /** Registers a switchable segment. It starts switched off. */
  protected addSegment<T extends SVGElement>(id: string, el: T, parent: Element = this.root): T {
    if (this.segments.has(id)) throw new Error(`${this.constructor.name}: duplicate segment "${id}"`);
    el.classList.add('lcd-seg');
    el.dataset.segment = id;
    this.segments.set(id, el);
    parent.append(el);
    return el;
  }

  /** Adds artwork that is always visible. */
  protected addPrint<T extends SVGElement>(el: T, parent: Element = this.root): T {
    el.classList.add('lcd-print');
    parent.append(el);
    return el;
  }

  protected addChild<C extends LcdComponent>(child: C, x: number, y: number, scale = 1): C {
    child.moveTo(x, y, scale);
    this.root.append(child.root);
    this.children.push(child);
    return child;
  }

  private lookup(id: string): SVGElement {
    const el = this.segments.get(id);
    if (!el) throw new Error(`${this.constructor.name}: no segment "${id}"`);
    return el;
  }
}

/** A plain container for laying out other components. */
export class LcdGroup extends LcdComponent {
  constructor(width: number, height: number) {
    super(width, height);
  }

  add<C extends LcdComponent>(child: C, x: number, y: number, scale = 1): C {
    return this.addChild(child, x, y, scale);
  }
}
