import { clamp } from "../math";
import { FRAME, type Layout } from "./layout";
import type { Slices } from "./slices";

export const CELL = 2;
export const FIELD_SIZE = FRAME / CELL + 1;
const CELLS = FIELD_SIZE * FIELD_SIZE;
const AXES = [1, FIELD_SIZE] as const;
const AROUND = [1, -1, FIELD_SIZE, -FIELD_SIZE, FIELD_SIZE + 1, FIELD_SIZE - 1, -FIELD_SIZE + 1, -FIELD_SIZE - 1];

const INFLATING_ROUNDS = 100;
const SMOOTHING_ROUNDS = 60;
const RELAXATION = 1.9;
const EVENING_ROUNDS = 12;
const EXTRAPOLATED_LAYERS = 4;
const FALL_PER_CELL = 60;
const THIN_RADIUS = 38;

/**
 * Inflates a flat shape like a balloon. The result is the squared half-thickness at every cell, so a point (x, y, z)
 * is on the skin where z² equals the field. Outside the body it is negative and only ever falls.
 */
export function* inflate({ shape }: Layout): Slices<Float32Array> {
  const distance = new Float32Array(CELLS);
  for (let j = 0; j < FIELD_SIZE; j++) {
    for (let i = 0; i < FIELD_SIZE; i++) {
      const isBorder = i === 0 || j === 0 || i === FIELD_SIZE - 1 || j === FIELD_SIZE - 1;
      distance[j * FIELD_SIZE + i] = isBorder ? 1 : shape(i * CELL, j * CELL);
    }
    if (j % 16 === 15) yield;
  }
  const inside = insideOf(distance);
  const field = new Float32Array(CELLS);
  yield* relax(inside, field, new Float32Array(CELLS).fill(1), INFLATING_ROUNDS);
  limitDepth(inside, field);
  yield;
  yield* roundThinParts(inside, field);
  yield;
  yield* smoothJoins(inside, field);
  const known = extrapolate(inside, field);
  smooth(field, known);
  return field;
}

/** The cells inside the outline, each with the pull of its right, left, lower and upper neighbour and of the air. */
interface Inside {
  /** From every cell to the outline, negative inside. */
  distance: Float32Array;
  cells: Int32Array;
  weights: Float64Array;
}

/** Uses the exact distance to the outline next to it, so the rim isn't a staircase. */
function insideOf(distance: Float32Array): Inside {
  const cells = Int32Array.from(distance.keys()).filter((o) => distance[o]! < 0);
  const weights = new Float64Array(cells.length * 5);
  cells.forEach((o, k) => {
    const reach = (n: number) => (distance[n]! < 0 ? 1 : Math.max(0.04, distance[o]! / (distance[o]! - distance[n]!)));
    const e = reach(o + 1);
    const w = reach(o - 1);
    const s = reach(o + FIELD_SIZE);
    const n = reach(o - FIELD_SIZE);
    const total = 1 / (e * w) + 1 / (s * n);
    weights.set(
      [1 / (e * (e + w)) / total, 1 / (w * (e + w)) / total, 1 / (s * (s + n)) / total, 1 / (n * (s + n)) / total, (2 * CELL * CELL) / total],
      k * 5,
    );
  });
  return { distance, cells, weights };
}

const pullAround = (field: Float32Array, weights: Float64Array, o: number, p: number) =>
  field[o + 1]! * weights[p]! +
  field[o - 1]! * weights[p + 1]! +
  field[o + FIELD_SIZE]! * weights[p + 2]! +
  field[o - FIELD_SIZE]! * weights[p + 3]!;

/** Solves Poisson's equation: finds the skin for how hard the air presses at every cell. */
function* relax({ cells, weights }: Inside, field: Float32Array, pressure: Float32Array, rounds: number): Slices<void> {
  for (let round = 0; round < rounds; round++) {
    for (let k = 0; k < cells.length; k++) {
      const o = cells[k]!;
      const p = k * 5;
      field[o]! += RELAXATION * (pullAround(field, weights, o, p) + weights[p + 4]! * pressure[o]! - field[o]!);
    }
    if (round % 20 === 19) yield;
  }
}

/**
 * Limiting and rounding leave steps, dents and creases where one part meets another. They show up as jumps in the
 * pressure that would hold the skin in that shape, so it is inflated again with the same pressure without the jumps.
 */
function* smoothJoins(inside: Inside, field: Float32Array): Slices<void> {
  const { distance, cells, weights } = inside;
  const pressure = new Float32Array(CELLS);
  for (let k = 0; k < cells.length; k++) {
    const o = cells[k]!;
    const p = k * 5;
    pressure[o] = (field[o]! - pullAround(field, weights, o, p)) / weights[p + 4]!;
  }
  // Cut off by the outline, the cells along it can't tell.
  const canTell = (o: number) => [o, o + 1, o - 1, o + FIELD_SIZE, o - FIELD_SIZE].every((n) => distance[n]! < 0);
  yield* relax(inside, field, evenOut(inside, pressure, canTell), SMOOTHING_ROUNDS);
}

/** Evens values out within the body. Cells that aren't trusted first take the average of the trusted ones around them. */
function evenOut({ distance, cells }: Inside, values: Float32Array, isTrusted: (cell: number) => boolean = () => true): Float32Array {
  const even = values.slice();
  for (const o of cells) {
    if (isTrusted(o)) continue;
    const trusted = AROUND.map((step) => o + step).filter(isTrusted);
    if (trusted.length) even[o] = trusted.reduce((sum, n) => sum + values[n]!, 0) / trusted.length;
  }
  for (let round = 0; round < EVENING_ROUNDS; round++) {
    for (const step of AXES) {
      const before = even.slice();
      for (const o of cells) {
        const value = before[o]!;
        if (distance[o - step]! < 0) even[o]! += (before[o - step]! - value) / 3;
        if (distance[o + step]! < 0) even[o]! += (before[o + step]! - value) / 3;
      }
    }
  }
  return even;
}

function freeCells() {
  const next = Int32Array.from({ length: CELLS + 1 }, (_, o) => o);
  return {
    firstFrom(o: number) {
      while (next[o] !== o) o = next[o] = next[next[o]!]!;
      return o;
    },
    take(o: number) {
      next[o] = o + 1;
    },
  };
}

/** Keeps the arms of a star or a plus from drowning in a swollen middle. */
function limitDepth(inside: Inside, field: Float32Array) {
  const { distance } = inside;
  const covered = new Float32Array(CELLS);
  const limit = new Float32Array(CELLS).fill(1);
  const deepestFirst = inside.cells.filter((o) => -distance[o]! >= CELL).sort((a, b) => distance[a]! - distance[b]! || a - b);

  const { firstFrom, take } = freeCells();
  for (const o of deepestFirst) {
    const radius = -distance[o]! / CELL;
    const allowed = Math.min(1, (1.25 * distance[o]! * distance[o]!) / field[o]!);
    const reach = Math.floor(radius);
    for (let y = -reach; y <= reach; y++) {
      const halfWidth = Math.floor(Math.sqrt(radius * radius - y * y));
      const row = o + y * FIELD_SIZE;
      for (let at = firstFrom(row - halfWidth); at <= row + halfWidth; at = firstFrom(at)) {
        covered[at] = radius;
        limit[at] = allowed;
        take(at);
      }
    }
  }

  const smoothLimit = evenOut(inside, limit, (o) => covered[o]! > 0);
  for (const o of inside.cells) field[o]! *= smoothLimit[o]!;
}

/** Inflating flattens a thin part next to a big one, so those are rebuilt as the union of every ball that fits inside. */
function* roundThinParts(inside: Inside, field: Float32Array): Slices<void> {
  const { distance } = inside;
  const room = new Float32Array(CELLS);
  const balls = new Float32Array(CELLS);
  const { points, rowStart } = outlinePoints(distance);

  for (let j = 0; j < FIELD_SIZE; j++) {
    if (j % 12 === 11) yield;
    for (let i = 0; i < FIELD_SIZE; i++) {
      if (distance[j * FIELD_SIZE + i]! >= 0) continue;
      const { x, y, radius } = largestBall(i, j, points, rowStart);
      for (let cy = Math.ceil(y - radius); cy <= y + radius; cy++) {
        const highest = radius * radius - (cy - y) ** 2;
        const halfWidth = Math.sqrt(highest);
        for (let cx = Math.ceil(x - halfWidth); cx <= x + halfWidth; cx++) {
          const at = cy * FIELD_SIZE + cx;
          const height = highest - (cx - x) ** 2;
          if (radius > room[at]!) room[at] = radius;
          if (height > balls[at]!) balls[at] = height;
        }
      }
    }
  }
  yield;

  const thinness = blendIntoBody(inside, room);
  for (let o = 0; o < CELLS; o++) if (balls[o]) field[o] = field[o]! + (balls[o]! * CELL * CELL - field[o]!) * thinness[o]!;
}

/** Where the outline crosses the grid, as x, y pairs in rows. */
function outlinePoints(distance: Float32Array) {
  const found: number[] = [];
  for (let o = FIELD_SIZE; o < CELLS - FIELD_SIZE; o++) {
    for (const step of AXES) {
      const a = distance[o]!;
      const b = distance[o + step]!;
      if (a < 0 === b < 0) continue;
      const t = a / (a - b);
      found.push((o % FIELD_SIZE) + (step === 1 ? t : 0), Math.floor(o / FIELD_SIZE) + (step === 1 ? 0 : t));
    }
  }
  const points = Float64Array.from(found);
  const rowStart = new Int32Array(FIELD_SIZE + 1).fill(points.length);
  for (let p = points.length - 2; p >= 0; p -= 2) rowStart[Math.floor(points[p + 1]!)] = p;
  for (let j = FIELD_SIZE - 1; j >= 0; j--) rowStart[j] = Math.min(rowStart[j]!, rowStart[j + 1]!);
  return { points, rowStart };
}

function largestBall(i: number, j: number, points: Float64Array, rowStart: Int32Array) {
  let nearest = Infinity;
  let index = 0;
  for (let away = 0; away < FIELD_SIZE && (away < 2 || (away - 1) ** 2 <= nearest); away++) {
    for (let side = away ? -1 : 1; side < 2; side += 2) {
      const row = j + side * away;
      if (row < 0 || row >= FIELD_SIZE) continue;
      for (let p = rowStart[row]!, end = rowStart[row + 1]!; p < end; p += 2) {
        const x = points[p]! - i;
        const y = points[p + 1]! - j;
        const squared = x * x + y * y;
        if (squared < nearest || (squared === nearest && p < index)) {
          nearest = squared;
          index = p;
        }
      }
    }
  }

  const radius = Math.sqrt(nearest);
  if (radius <= 0.5 || radius * CELL >= THIN_RADIUS) return { x: i, y: j, radius };

  // It touches one side only. Growing it until it meets the other puts its middle exactly on the axis.
  const touchX = points[index]!;
  const touchY = points[index + 1]!;
  const normalX = (i - touchX) / radius;
  const normalY = (j - touchY) / radius;
  const reach = THIN_RADIUS / CELL;
  const top = Math.max(0, Math.floor(touchY + (normalY - 1) * reach));
  const bottom = Math.min(FIELD_SIZE, Math.floor(touchY + (normalY + 1) * reach) + 1);
  let grown = Infinity;
  for (let p = rowStart[top]!, end = rowStart[bottom]!; p < end; p += 2) {
    const x = points[p]! - touchX;
    const y = points[p + 1]! - touchY;
    const ahead = x * normalX + y * normalY;
    const squared = x * x + y * y;
    if (squared > 9 && ahead > 0) grown = Math.min(grown, squared / (2 * ahead));
  }
  if (grown <= radius || grown * CELL >= THIN_RADIUS) return { x: i, y: j, radius };
  return { x: touchX + normalX * grown, y: touchY + normalY * grown, radius: grown };
}

/** 1 in thin parts, 0 in broad ones, with the change happening on the broad side so a stalk stays round to its foot. */
function blendIntoBody(inside: Inside, room: Float32Array) {
  const { distance } = inside;
  let thinness = new Float32Array(CELLS);
  for (let o = 0; o < CELLS; o++) {
    const t = clamp((room[o]! * CELL - 20) / (THIN_RADIUS - 20), 0, 1);
    thinness[o] = distance[o]! < 0 ? 1 - t * t * (3 - 2 * t) : 0;
  }
  for (const step of AXES) {
    const widened = thinness.slice();
    for (let o = 2 * step; o < CELLS - 2 * step; o++) {
      if (distance[o]! >= 0) continue;
      for (let k = -2; k <= 2; k++) widened[o] = Math.max(widened[o]!, thinness[o + k * step]!);
    }
    thinness = widened;
  }
  return evenOut(inside, thinness);
}

/** Continues the slope past the outline, then falls steadily, so the skin can be found from either side of it. */
function extrapolate({ distance }: Inside, field: Float32Array) {
  const known = Uint8Array.from(distance, (d) => (d < 0 ? 1 : 0));
  for (let layer = 0; layer < EXTRAPOLATED_LAYERS; layer++) {
    const added: [cell: number, value: number][] = [];
    for (let j = 2; j < FIELD_SIZE - 2; j++) {
      for (let i = 2; i < FIELD_SIZE - 2; i++) {
        const o = j * FIELD_SIZE + i;
        if (known[o]) continue;
        let sum = 0;
        let count = 0;
        for (const step of AROUND) {
          if (!known[o + step] || !known[o + 2 * step]) continue;
          sum += 2 * field[o + step]! - field[o + 2 * step]!;
          count++;
        }
        if (count) added.push([o, sum / count]);
      }
    }
    for (const [o, value] of added) {
      field[o] = value;
      known[o] = 1;
    }
  }

  let edge = Array.from(known.keys()).filter((o) => known[o]);
  while (edge.length) {
    const reached = new Map<number, { sum: number; count: number }>();
    for (const o of edge) {
      for (const step of [1, -1, FIELD_SIZE, -FIELD_SIZE]) {
        const to = o + step;
        const wrapsAround = Math.abs(step) === 1 && Math.floor(to / FIELD_SIZE) !== Math.floor(o / FIELD_SIZE);
        if (to < 0 || to >= CELLS || known[to] || wrapsAround) continue;
        const { sum, count } = reached.get(to) ?? { sum: 0, count: 0 };
        reached.set(to, { sum: sum + field[o]!, count: count + 1 });
      }
    }
    for (const [o, { sum, count }] of reached) {
      field[o] = sum / count - FALL_PER_CELL;
      known[o] = 1;
    }
    edge = [...reached.keys()];
  }
  return known;
}

export function smooth(field: Float32Array, known?: Uint8Array) {
  for (let pass = 0; pass < 2; pass++) {
    for (const step of AXES) {
      const before = field.slice();
      for (let o = FIELD_SIZE; o < CELLS - FIELD_SIZE; o++) {
        if (!known || (known[o] && known[o - step] && known[o + step])) field[o] = (before[o - step]! + 2 * before[o]! + before[o + step]!) / 4;
      }
    }
  }
}

/** Writes the field's value and slope at any point into `out`, interpolated smoothly (Catmull-Rom). */
export function sampleField(field: Float32Array, x: number, y: number, out: Float64Array) {
  const gridX = clamp(x / CELL, 1, FIELD_SIZE - 2.01);
  const gridY = clamp(y / CELL, 1, FIELD_SIZE - 2.01);
  const i = Math.floor(gridX);
  const j = Math.floor(gridY);
  const f = gridX - i;
  const g = gridY - j;
  const w0 = weight0(f), w1 = weight1(f), w2 = weight2(f), w3 = weight3(f);
  const s0 = slope0(f), s1 = slope1(f), s2 = slope2(f), s3 = slope3(f);
  let value = 0;
  let slopeX = 0;
  let slopeY = 0;
  for (let row = 0; row < 4; row++) {
    const o = (j + row - 1) * FIELD_SIZE + i - 1;
    const a = field[o]!, b = field[o + 1]!, c = field[o + 2]!, d = field[o + 3]!;
    const line = a * w0 + b * w1 + c * w2 + d * w3;
    const weight = row === 0 ? weight0(g) : row === 1 ? weight1(g) : row === 2 ? weight2(g) : weight3(g);
    const slope = row === 0 ? slope0(g) : row === 1 ? slope1(g) : row === 2 ? slope2(g) : slope3(g);
    value += line * weight;
    slopeX += (a * s0 + b * s1 + c * s2 + d * s3) * weight;
    slopeY += line * slope;
  }
  out[0] = value;
  out[1] = slopeX / CELL;
  out[2] = slopeY / CELL;
}

const weight0 = (t: number) => (-t + 2 * t * t - t * t * t) / 2;
const weight1 = (t: number) => (2 - 5 * t * t + 3 * t * t * t) / 2;
const weight2 = (t: number) => (t + 4 * t * t - 3 * t * t * t) / 2;
const weight3 = (t: number) => (t * t * t - t * t) / 2;
const slope0 = (t: number) => (-1 + 4 * t - 3 * t * t) / 2;
const slope1 = (t: number) => (-10 * t + 9 * t * t) / 2;
const slope2 = (t: number) => (1 + 8 * t - 9 * t * t) / 2;
const slope3 = (t: number) => (3 * t * t - 2 * t) / 2;
