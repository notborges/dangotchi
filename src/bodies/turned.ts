import { clamp } from "../math";
import { CELL, FIELD_SIZE, smooth } from "./field";
import type { Layout } from "./layout";
import type { Shape } from "./shapes";

const MIDDLE = 100;
/** How far from a hole its edge starts to curve in. */
const HOLE_EDGE = 24;
/** Under a flat base the skin would otherwise end in a cliff. */
const STEEPEST = 450;

function halfWidthAt(shape: Shape, y: number) {
  if (shape(MIDDLE, y) >= 0) return 0;
  let inside = 0;
  let outside = MIDDLE;
  for (let i = 0; i < 24; i++) {
    const half = (inside + outside) / 2;
    if (shape(MIDDLE + half, y) < 0) inside = half;
    else outside = half;
  }
  return inside;
}

function endOf(shape: Shape, from: number, to: number) {
  for (let i = 0; i < 24; i++) {
    const half = (from + to) / 2;
    if (shape(MIDDLE, half) < 0) from = half;
    else to = half;
  }
  return from;
}

/** Spins an outline around its middle, so it is as round from the side as from the front. Fills the same kind of field as inflating. */
export function turn({ turned, hole }: Layout & { turned: Shape }): Float32Array {
  const rows = Array.from({ length: FIELD_SIZE }, (_, j) => halfWidthAt(turned, j * CELL));
  const first = rows.findIndex((half) => half > 0);
  const last = first + rows.filter((half) => half > 0).length - 1;
  const top = endOf(turned, first * CELL, (first - 1) * CELL);
  const bottom = endOf(turned, last * CELL, (last + 1) * CELL);

  /** Falls on past both ends, at the pace that puts the skin exactly where the outline ends. */
  const squaredAt = (j: number) => {
    if (j >= first && j <= last) return rows[j]! ** 2;
    const [end, edge] = j < first ? [top, first + 1] : [bottom, last - 1];
    const pace = Math.min(STEEPEST, rows[edge]! ** 2 / Math.abs(end - edge * CELL));
    return -pace * Math.abs(j * CELL - end);
  };

  const field = new Float32Array(FIELD_SIZE * FIELD_SIZE);
  for (let j = 0; j < FIELD_SIZE; j++) {
    const squared = squaredAt(j);
    for (let i = 0; i < FIELD_SIZE; i++) {
      const value = squared - (i * CELL - MIDDLE) ** 2;
      if (!hole || value < 0) {
        field[j * FIELD_SIZE + i] = value;
        continue;
      }
      const away = Math.min(1, hole(i * CELL, j * CELL) / HOLE_EDGE);
      field[j * FIELD_SIZE + i] = value * clamp(1 - (1 - away) ** 3, -1, 1);
    }
  }
  smooth(field);
  return field;
}
