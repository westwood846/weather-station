/**
 * Development check for the one physical rule of segment LCDs: segments
 * cannot overlap each other or the printed artwork, because each one is a
 * separate electrode on the glass.
 */

export interface Overlap {
  a: string;
  b: string;
  /** A panel coordinate where both elements are drawn. */
  x: number;
  y: number;
}

interface Box {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

interface Item {
  el: SVGGraphicsElement;
  printed: boolean;
  box: Box;
  contains: (x: number, y: number) => boolean;
}

/**
 * Finds overlapping elements by sampling a grid (every `step` panel units)
 * wherever two bounding boxes intersect. Printed artwork may overlap other
 * printed artwork (a frame and its title tab), but not segments.
 */
export function findOverlaps(panel: SVGSVGElement, step = 0.75): Overlap[] {
  const items: Item[] = [...panel.querySelectorAll<SVGGraphicsElement>('.lcd-seg, .lcd-print')].map((el) => ({
    el,
    printed: el.classList.contains('lcd-print'),
    box: boxInPanel(el),
    contains: hitTester(el),
  }));

  const overlaps: Overlap[] = [];
  for (let i = 0; i < items.length; i++) {
    for (let j = i + 1; j < items.length; j++) {
      const [a, b] = [items[i], items[j]];
      if (a.printed && b.printed) continue;
      const hit = firstCommonPoint(a, b, step);
      if (hit) overlaps.push({ a: describe(a.el), b: describe(b.el), ...hit });
    }
  }
  return overlaps;
}

/** Logs overlaps to the console; meant to run once in development builds. */
export function reportOverlaps(panel: SVGSVGElement): void {
  const overlaps = findOverlaps(panel);
  if (overlaps.length === 0) {
    console.info('[lcd] no overlapping segments');
    return;
  }
  console.warn(`[lcd] ${overlaps.length} overlapping segment(s):`);
  for (const o of overlaps) console.warn(`  ${o.a}  ×  ${o.b}  at (${o.x.toFixed(1)}, ${o.y.toFixed(1)})`);
}

function firstCommonPoint(a: Item, b: Item, step: number): { x: number; y: number } | null {
  const x1 = Math.max(a.box.x1, b.box.x1);
  const y1 = Math.max(a.box.y1, b.box.y1);
  const x2 = Math.min(a.box.x2, b.box.x2);
  const y2 = Math.min(a.box.y2, b.box.y2);
  if (x1 > x2 || y1 > y2) return null;
  for (let y = y1; y <= y2; y += step) {
    for (let x = x1; x <= x2; x += step) {
      if (a.contains(x, y) && b.contains(x, y)) return { x, y };
    }
  }
  return null;
}

function boxInPanel(el: SVGGraphicsElement): Box {
  const b = el.getBBox({ stroke: true });
  const m = el.getCTM() ?? new DOMMatrix();
  const corners = [
    new DOMPoint(b.x, b.y),
    new DOMPoint(b.x + b.width, b.y),
    new DOMPoint(b.x, b.y + b.height),
    new DOMPoint(b.x + b.width, b.y + b.height),
  ].map((p) => p.matrixTransform(m));
  const xs = corners.map((p) => p.x);
  const ys = corners.map((p) => p.y);
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) };
}

/** A point test in panel coordinates covering all shapes inside an element. */
function hitTester(el: SVGGraphicsElement): (x: number, y: number) => boolean {
  const shapes = [el, ...el.querySelectorAll<SVGGraphicsElement>('*')].filter(
    (s) => s instanceof SVGGeometryElement || s instanceof SVGTextElement,
  );
  const tests = shapes.map((shape) => {
    if (shape instanceof SVGTextElement) {
      // Text has no geometry API; its box is a close enough stand-in.
      const box = boxInPanel(shape);
      return (x: number, y: number) => x >= box.x1 && x <= box.x2 && y >= box.y1 && y <= box.y2;
    }
    const geometry = shape as SVGGeometryElement;
    const toLocal = (geometry.getCTM() ?? new DOMMatrix()).inverse();
    const style = getComputedStyle(geometry);
    const filled = style.fill !== 'none';
    const stroked = style.stroke !== 'none' && parseFloat(style.strokeWidth) > 0;
    return (x: number, y: number) => {
      const p = new DOMPoint(x, y).matrixTransform(toLocal);
      return (filled && geometry.isPointInFill(p)) || (stroked && geometry.isPointInStroke(p));
    };
  });
  return (x, y) => tests.some((test) => test(x, y));
}

function describe(el: Element): string {
  const owner = el.closest('[data-component]');
  const name = owner?.getAttribute('data-component') ?? 'panel';
  const id = el.getAttribute('data-segment');
  return id ? `${name}#${id}` : `${name} (printed)`;
}
