import { bodies, type BodyName } from "./catalog";
import type { Hem } from "./hem";
import type { Shape } from "./shapes";

export const FRAME = 200;
export const FLOOR = 174;

const TARGET_AREA = 13600;
const MAX_WIDTH = 152;
const MAX_HEIGHT = 146;
const STEP = 1.5;

export interface Layout {
  shape: Shape;
  turned: Shape | null;
  hole: Shape | null;
  hem: Hem | null;
  eyes: { x: number; y: number; spacing: number; exactGap: number | null; range: number };
  footRadius: number;
  /** Heights are measured up from the floor. A negative length bends downwards. */
  loose: { base: number; length: number; aside: number } | null;
  ear: { aside: number; height: number; radius: number } | null;
}

const layouts = new Map<BodyName, Layout>();

/** Scales a body so that all of them look equally heavy, and stands it on the floor. */
export function layoutOf(name: BodyName): Layout {
  const known = layouts.get(name);
  if (known) return known;
  const { shape, turned, hole, hem, eyes, loose, ear } = bodies[name];

  let area = 0;
  let weightedX = 0;
  let left = Infinity;
  let right = -Infinity;
  let top = Infinity;
  let bottom = -Infinity;
  for (let y = 0; y <= FRAME; y += STEP) {
    for (let x = 0; x <= FRAME; x += STEP) {
      const distance = shape(x, y);
      if (distance > 0) continue;
      area += STEP * STEP;
      weightedX += x * STEP * STEP;
      if (distance < -3) continue;
      left = Math.min(left, x + distance);
      right = Math.max(right, x - distance);
      top = Math.min(top, y + distance);
      bottom = Math.max(bottom, y - distance);
    }
  }

  const scale = Math.min(Math.sqrt(TARGET_AREA / area), MAX_WIDTH / (right - left), MAX_HEIGHT / (bottom - top));
  const centerX = (weightedX / area + (left + right) / 2) / 2;
  let footWidth = 0;
  for (let x = 0; x <= FRAME; x += STEP) if (shape(x, bottom - 9 / scale) < 0) footWidth += STEP;

  const place = (part: Shape): Shape => (x, y) => part((x - 100) / scale + centerX, (y - FLOOR) / scale + bottom) * scale;
  const layout: Layout = {
    shape: place(shape),
    turned: turned ? place(turned) : null,
    hole: hole ? place(hole) : null,
    hem: hem ? { ...hem, depth: hem.depth * scale } : null,
    eyes: {
      x: 100 + (eyes.x - centerX) * scale,
      y: FLOOR + (eyes.y - bottom) * scale,
      spacing: eyes.spacing ?? 1,
      exactGap: eyes.exactGap ? eyes.exactGap * scale : null,
      range: eyes.range ?? 1,
    },
    footRadius: (footWidth * scale) / 2,
    loose: loose ? { base: (bottom - loose.from) * scale, length: (loose.from - loose.to) * scale, aside: (loose.aside ?? 0) * scale } : null,
    ear: ear ? { aside: ear.aside * scale, height: (bottom - ear.y) * scale, radius: ear.radius * scale } : null,
  };
  layouts.set(name, layout);
  return layout;
}
