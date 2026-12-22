import type { Form } from "../bodies/mesh";
import type { Vec3 } from "../math";

export type Circle = readonly [x: number, y: number, radius: number];

/** A solid seen from the front is covered by its circles, which are in units of the frame with y pointing up. */
export interface MarkForm extends Form {
  circles: readonly Circle[];
}

export type Path = readonly (readonly [x: number, y: number])[];

/** Forms are made this much larger than they are shown, so light falls on them the way it does on a whole body. */
export const FORM_SCALE = 3;
const SIDES = 20;
const CAP_RINGS = 6;

interface Ring {
  x: number;
  y: number;
  /** Which way the path runs here. */
  along: readonly [x: number, y: number];
  radius: number;
  /** How far its skin leans back along the path, in radians. */
  slant: number;
}

/** What a ball leaves behind when it follows a path, changing size on the way if `radius` is a function from 0 to 1. */
export function tube(path: Path, radius: number | ((along: number) => number)): MarkForm {
  const radiusAt = typeof radius === "number" ? () => radius : radius;
  const last = path.length - 1;
  const lengths = [0];
  for (let i = 1; i <= last; i++) lengths.push(lengths[i - 1]! + Math.hypot(path[i]![0] - path[i - 1]![0], path[i]![1] - path[i - 1]![1]));
  const total = lengths[last]! || 1;

  const ringAt = (i: number): Ring => {
    const before = Math.max(0, i - 1);
    const after = Math.min(last, i + 1);
    const step = Math.hypot(path[after]![0] - path[before]![0], path[after]![1] - path[before]![1]);
    const change = step ? (radiusAt(lengths[after]! / total) - radiusAt(lengths[before]! / total)) / (lengths[after]! - lengths[before]!) : 0;
    return {
      x: path[i]![0],
      y: path[i]![1],
      along: step ? [(path[after]![0] - path[before]![0]) / step, (path[after]![1] - path[before]![1]) / step] : [1, 0],
      radius: radiusAt(lengths[i]! / total),
      slant: Math.asin(change),
    };
  };
  const rings = path.map((_, i) => ringAt(i));
  const cap = (ring: Ring, end: 1 | -1) =>
    Array.from({ length: CAP_RINGS }, (_, i) => ({ ...ring, slant: ring.slant + (-end * Math.PI * 0.5 - ring.slant) * ((i + 1) / CAP_RINGS) }));
  const mesh = wrap([...cap(rings[0]!, -1).reverse(), ...rings, ...cap(rings[last]!, 1)], SIDES, ({ x, y, along, radius: size, slant }, turn) => {
    const across = Math.cos(slant) * Math.cos(turn);
    const back = -Math.sin(slant);
    const normal: Vec3 = [-along[1] * across + along[0] * back, along[0] * across + along[1] * back, Math.cos(slant) * Math.sin(turn)];
    return { point: [x + normal[0] * size, y + normal[1] * size, normal[2] * size], normal };
  });
  return { ...mesh, circles: rings.map(({ x, y, radius: size }) => [x, y, size]) };
}

const PUFF_SIDES = 48;
const PUFF_RINGS = 12;
const NUDGE = 1e-3;

/** A flat outline around the middle, blown up until it is `depth` thick on either side. */
export function puff(outline: (angle: number) => number, depth: number): MarkForm {
  const pointAt = (up: number, angle: number): Vec3 => {
    const reach = outline(angle) * Math.cos(up);
    return [reach * Math.cos(angle), reach * Math.sin(angle), depth * Math.sin(up)];
  };
  const heights = Array.from({ length: PUFF_RINGS + 1 }, (_, i) => (i / PUFF_RINGS - 0.5) * Math.PI);
  const mesh = wrap(heights, PUFF_SIDES, (up, angle) => {
    const point = pointAt(up, angle);
    if (Math.abs(up) > 1.57) return { point, normal: [0, 0, Math.sign(up)] };
    const a = pointAt(up + NUDGE, angle);
    const b = pointAt(up, angle + NUDGE);
    const [ax, ay, az] = [a[0] - point[0], a[1] - point[1], a[2] - point[2]];
    const [bx, by, bz] = [b[0] - point[0], b[1] - point[1], b[2] - point[2]];
    const normal: Vec3 = [by * az - bz * ay, bz * ax - bx * az, bx * ay - by * ax];
    const length = Math.hypot(...normal);
    return { point, normal: [normal[0] / length, normal[1] / length, normal[2] / length] };
  });
  return { ...mesh, circles: [[0, 0, outline(0)]] };
}

export type Ball = readonly [x: number, y: number, z: number, radius: number];
const BLOB_SIDES = 72;
const BLOB_RINGS = 36;
/** How softly the balls run into each other. */
const BLOB_FILLET = 1.1;

/** Balls grown together into one solid, like a cloud. All of them have to cover the middle. */
export function blob(balls: readonly Ball[]): MarkForm {
  const heights = Array.from({ length: BLOB_RINGS + 1 }, (_, i) => (i / BLOB_RINGS - 0.5) * Math.PI);
  const mesh = wrap(heights, BLOB_SIDES, (up, angle) => {
    const direction: Vec3 = [Math.cos(up) * Math.cos(angle), Math.cos(up) * Math.sin(angle), Math.sin(up)];
    const sum: Vec3 = [0, 0, 0];
    const reaches = balls.map(([x, y, z, radius]) => {
      const along = direction[0] * x + direction[1] * y + direction[2] * z;
      return along + Math.sqrt(Math.max(0, along ** 2 + radius ** 2 - x ** 2 - y ** 2 - z ** 2));
    });
    const furthest = Math.max(...reaches);
    let total = 0;
    balls.forEach(([x, y, z, radius], i) => {
      const reach = reaches[i]!;
      const share = Math.exp((reach - furthest) / BLOB_FILLET);
      total += share;
      sum[0] += (share * (direction[0] * reach - x)) / radius;
      sum[1] += (share * (direction[1] * reach - y)) / radius;
      sum[2] += (share * (direction[2] * reach - z)) / radius;
    });
    const reach = furthest + Math.log(total) * BLOB_FILLET;
    const length = Math.hypot(...sum);
    return {
      point: [direction[0] * reach, direction[1] * reach, direction[2] * reach],
      normal: [sum[0] / length, sum[1] / length, sum[2] / length],
    };
  });
  return { ...mesh, circles: balls.map(([x, y, , radius]) => [x, y, radius]) };
}

/** Lays a grid over something round: one row for each of `rows`, and `sides` columns all the way around. */
function wrap<Row>(rows: readonly Row[], sides: number, at: (row: Row, turn: number) => { point: Vec3; normal: Vec3 }): Form {
  const vertices: number[] = [];
  for (const row of rows) {
    for (let side = 0; side < sides; side++) {
      const { point, normal } = at(row, (side / sides) * 2 * Math.PI);
      vertices.push(point[0] * FORM_SCALE, point[1] * FORM_SCALE, point[2] * FORM_SCALE, ...normal);
    }
  }
  const triangles: number[] = [];
  for (let row = 0; row < rows.length - 1; row++) {
    for (let side = 0; side < sides; side++) {
      const next = (side + 1) % sides;
      const [a, b, c, d] = [row * sides + side, row * sides + next, (row + 1) * sides + side, (row + 1) * sides + next];
      triangles.push(a, b, d, a, d, c);
    }
  }
  return { vertices: new Float32Array(vertices), triangles: new Uint16Array(triangles), middle: 0 };
}
