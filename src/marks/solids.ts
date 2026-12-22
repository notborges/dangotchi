import type { Vec3 } from "../math";
import { clamp } from "../math";

/** Signed distance from a point to the skin, negative inside. It may be off further away, as long as it is right close by. */
export type Solid = (x: number, y: number, z: number) => number;
type Point = readonly [x: number, y: number];

export const ball = ([cx, cy, cz]: Vec3, radius: number): Solid => (x, y, z) => Math.hypot(x - cx, y - cy, z - cz) - radius;

/** One piece of a stroke. It tells how far along it is a spot is closest to, and which way it runs there. */
interface Piece {
  length: number;
  nearest(x: number, y: number): number;
  at(along: number): { x: number; y: number; toX: number; toY: number };
}

export function line([x1, y1]: Point, [x2, y2]: Point): Piece {
  const length = Math.hypot(x2 - x1, y2 - y1);
  const [toX, toY] = [(x2 - x1) / length, (y2 - y1) / length];
  return {
    length,
    nearest: (x, y) => clamp((x - x1) * toX + (y - y1) * toY, 0, length),
    at: (along) => ({ x: x1 + toX * along, y: y1 + toY * along, toX, toY }),
  };
}

/** Angles are in radians, counterclockwise from the right. */
export function arc([cx, cy]: Point, radius: number, from: number, to: number): Piece {
  const direction = Math.sign(to - from);
  const sweep = Math.abs(to - from);
  const middle = (from + to) / 2;
  return {
    length: radius * sweep,
    nearest(x, y) {
      const off = Math.atan2(y - cy, x - cx) - middle;
      const turned = off - Math.round(off / (2 * Math.PI)) * 2 * Math.PI;
      return radius * clamp(sweep / 2 + turned * direction, 0, sweep);
    },
    at(along) {
      const angle = from + (direction * along) / radius;
      const [cos, sin] = [Math.cos(angle), Math.sin(angle)];
      return { x: cx + radius * cos, y: cy + radius * sin, toX: -sin * direction, toY: cos * direction };
    },
  };
}

/** A bit squarer than a circle, so light runs over the ends of a stroke without a seam. */
const END_SQUARENESS = 2.35;
const STEP = 1e-3;

/** Clay rolled along connected pieces. The radius may change on the way, from 0 at the start to 1 at the end. */
export function stroke(radiusAt: (along: number) => number, ...pieces: readonly Piece[]): Solid {
  const total = pieces.reduce((sum, { length }) => sum + length, 0);
  const slopeAt = (along: number) => {
    const [before, after] = [Math.max(0, along - STEP), Math.min(1, along + STEP)];
    return (radiusAt(after) - radiusAt(before)) / ((after - before) * total);
  };
  const isBlunt = [0, 1].map((end) => Math.abs(slopeAt(end)) < 0.01);

  return (x, y, z) => {
    let nearest = Infinity;
    let passed = 0;
    let start = 0;
    let reached = 0;
    let closest = pieces[0]!;
    for (const piece of pieces) {
      const here = piece.nearest(x, y);
      const spot = piece.at(here);
      const distance = (x - spot.x) ** 2 + (y - spot.y) ** 2;
      if (distance < nearest) {
        nearest = distance;
        closest = piece;
        start = passed;
        reached = here;
      }
      passed += piece.length;
    }

    const slope = slopeAt((start + reached) / total);
    // Where it gets thinner, the skin leans and belongs to a spot further back.
    const lean = (Math.sqrt(nearest + z * z) * slope) / Math.sqrt(1 - slope * slope);
    const from = clamp(reached + lean, 0, closest.length);
    const spot = closest.at(from);
    const along = (start + from) / total;
    const [awayX, awayY] = [x - spot.x, y - spot.y];
    const ahead = awayX * spot.toX + awayY * spot.toY;
    const isPastEnd = (along <= 0 && ahead < 0 && isBlunt[0]) || (along >= 1 && ahead > 0 && isBlunt[1]);
    if (!isPastEnd) return Math.hypot(awayX, awayY, z) - radiusAt(along);
    const aside = Math.hypot(awayX * spot.toY - awayY * spot.toX, z);
    return (aside ** END_SQUARENESS + Math.abs(ahead) ** END_SQUARENESS) ** (1 / END_SQUARENESS) - radiusAt(along);
  };
}

/** Grows solids together, with a fillet about this wide where they meet. */
export const melt = (fillet: number, ...solids: readonly Solid[]): Solid => (x, y, z) => {
  let distance = Infinity;
  for (const solid of solids) {
    const other = solid(x, y, z);
    const overlap = Math.max(0, fillet - Math.abs(distance - other)) / fillet;
    distance = Math.min(distance, other) - (overlap ** 3 * fillet) / 6;
  }
  return distance;
};

/** Presses a solid onto a table at this height, with a rounded edge. */
export const flatUnder = (height: number, edge: number, solid: Solid): Solid => (x, y, z) => {
  const distance = solid(x, y, z);
  const below = height - y;
  const overlap = Math.max(0, edge - Math.abs(distance - below)) / edge;
  return Math.max(distance, below) + (overlap ** 3 * edge) / 6;
};
