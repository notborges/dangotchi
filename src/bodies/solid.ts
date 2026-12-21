import type { BodyName } from "./catalog";
import { inflate } from "./field";
import { layoutOf } from "./layout";
import { turn } from "./turned";
import { meshOf, type Mesh } from "./mesh";
import { finish, type Slices } from "./slices";

export interface Solid extends Mesh {
  field: Float32Array;
}

const details = { small: 5.6, medium: 3.4, large: 1.8 };
type Detail = keyof typeof details;
const detailFor = (pixels: number): Detail => (pixels > 480 ? "large" : pixels > 170 ? "medium" : "small");

const fields = new Map<BodyName, Float32Array>();
const solids = new Map<string, Solid>();
const unfinished = new Map<string, Slices<Solid>>();
const keyOf = (body: BodyName, pixels: number) => `${body}/${detailFor(pixels)}`;

function* build(body: BodyName, detail: Detail): Slices<Solid> {
  const layout = layoutOf(body);
  const field = fields.get(body) ?? (layout.turned ? turn({ ...layout, turned: layout.turned }) : yield* inflate(layout));
  fields.set(body, field);
  return { field, ...(yield* meshOf(field, details[detail], layout.hem)) };
}

export function solidOf(body: BodyName, pixels: number): Solid {
  const key = keyOf(body, pixels);
  const known = solids.get(key);
  if (known) return known;
  const solid = finish(unfinished.get(key) ?? build(body, detailFor(pixels)));
  solids.set(key, solid);
  unfinished.delete(key);
  return solid;
}

/** Works on a body for up to `milliseconds`, picking up where it left off. Returns true once it is ready to draw. */
export function prepareSolid(body: BodyName, pixels: number, milliseconds: number): boolean {
  const key = keyOf(body, pixels);
  if (solids.has(key)) return true;
  const deadline = performance.now() + milliseconds;
  const work = unfinished.get(key) ?? build(body, detailFor(pixels));
  unfinished.set(key, work);
  while (performance.now() < deadline) {
    const { done, value } = work.next();
    if (!done) continue;
    solids.set(key, value);
    unfinished.delete(key);
    return true;
  }
  return false;
}
