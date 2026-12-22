import { VERTEX_SIZE, type Form } from "../bodies/mesh";
import type { Solid } from "./solids";

export type Circle = readonly [x: number, y: number, radius: number];

/** Forms are made this much larger than they are shown, so light falls on them the way it does on a whole body. */
export const FORM_SCALE = 3;
/** Cubes are left out in blocks this wide where the skin is nowhere near. */
const BLOCK = 4;
const PROBE = 0.02;
const PROJECTIONS = 2;

/** Surface nets: one vertex in every cube the skin crosses, moved onto the true skin. The circles say where to look. */
export function meshOf(solid: Solid, circles: readonly Circle[], cube: number): Form {
  const reach = (sizeOf: (circle: Circle) => number) => Math.max(...circles.map(sizeOf)) + cube * 2.37;
  const left = -reach(([x, , radius]) => radius - x);
  const bottom = -reach(([, y, radius]) => radius - y);
  const back = -reach(([, , radius]) => radius);
  const columns = Math.ceil((reach(([x, , radius]) => x + radius) - left) / cube) + 1;
  const rows = Math.ceil((reach(([, y, radius]) => y + radius) - bottom) / cube) + 1;
  const layers = Math.ceil((-2 * back) / cube) + 1;
  const strides = [1, columns, columns * rows] as const;

  const distances = new Float32Array(columns * rows * layers);
  for (let k0 = 0; k0 < layers; k0 += BLOCK) {
    for (let j0 = 0; j0 < rows; j0 += BLOCK) {
      for (let i0 = 0; i0 < columns; i0 += BLOCK) {
        const half = (BLOCK - 1) / 2;
        const middle = solid(left + (i0 + half) * cube, bottom + (j0 + half) * cube, back + (k0 + half) * cube);
        const isFar = Math.abs(middle) > BLOCK * cube * 1.5;
        for (let k = k0; k < Math.min(layers, k0 + BLOCK); k++) {
          for (let j = j0; j < Math.min(rows, j0 + BLOCK); j++) {
            for (let i = i0; i < Math.min(columns, i0 + BLOCK); i++) {
              distances[(k * rows + j) * columns + i] = isFar ? middle : solid(left + i * cube, bottom + j * cube, back + k * cube);
            }
          }
        }
      }
    }
  }

  const slope = [0, 0, 0] as [number, number, number];
  const findSlope = (x: number, y: number, z: number) => {
    slope[0] = (solid(x + PROBE, y, z) - solid(x - PROBE, y, z)) / (2 * PROBE);
    slope[1] = (solid(x, y + PROBE, z) - solid(x, y - PROBE, z)) / (2 * PROBE);
    slope[2] = (solid(x, y, z + PROBE) - solid(x, y, z - PROBE)) / (2 * PROBE);
  };

  const vertexAt = new Int32Array(distances.length).fill(-1);
  const vertices: number[] = [];
  for (let k = 0; k < layers - 1; k++) {
    for (let j = 0; j < rows - 1; j++) {
      for (let i = 0; i < columns - 1; i++) {
        const o = (k * rows + j) * columns + i;
        const cornerAt = (a: number) => distances[o + (a & 1) + ((a >> 1) & 1) * columns + (a >> 2) * strides[2]]!;
        const isOutside = cornerAt(0) > 0;
        let isCrossed = false;
        for (let a = 1; a < 8 && !isCrossed; a++) isCrossed = cornerAt(a) > 0 !== isOutside;
        if (!isCrossed) continue;

        const sum = [0, 0, 0];
        let crossings = 0;
        for (let a = 0; a < 8; a++) {
          for (let axis = 0; axis < 3; axis++) {
            const b = a | (1 << axis);
            if (b === a || cornerAt(a) > 0 === cornerAt(b) > 0) continue;
            const t = cornerAt(a) / (cornerAt(a) - cornerAt(b));
            for (let to = 0; to < 3; to++) sum[to]! += ((a >> to) & 1) + (to === axis ? t : 0);
            crossings++;
          }
        }
        let x = left + (i + sum[0]! / crossings) * cube;
        let y = bottom + (j + sum[1]! / crossings) * cube;
        let z = back + (k + sum[2]! / crossings) * cube;
        for (let step = 0; step < PROJECTIONS; step++) {
          findSlope(x, y, z);
          const move = solid(x, y, z) / (slope[0] ** 2 + slope[1] ** 2 + slope[2] ** 2);
          x -= move * slope[0];
          y -= move * slope[1];
          z -= move * slope[2];
        }
        findSlope(x, y, z);
        const length = Math.hypot(...slope);
        vertexAt[o] = vertices.length / VERTEX_SIZE;
        vertices.push(x * FORM_SCALE, y * FORM_SCALE, z * FORM_SCALE, slope[0] / length, slope[1] / length, slope[2] / length);
      }
    }
  }

  const triangles: number[] = [];
  for (let k = 1; k < layers - 1; k++) {
    for (let j = 1; j < rows - 1; j++) {
      for (let i = 1; i < columns - 1; i++) {
        const o = (k * rows + j) * columns + i;
        const isOutside = distances[o]! > 0;
        for (let axis = 0; axis < 3; axis++) {
          if (distances[o + strides[axis]!]! > 0 === isOutside) continue;
          const p = strides[(axis + 1) % 3]!;
          const q = strides[(axis + 2) % 3]!;
          const [a, b, c, d] = [vertexAt[o]!, vertexAt[o - p]!, vertexAt[o - p - q]!, vertexAt[o - q]!];
          if (isOutside) triangles.push(a, c, b, a, d, c);
          else triangles.push(a, b, c, a, c, d);
        }
      }
    }
  }
  return { vertices: new Float32Array(vertices), triangles: new Uint16Array(triangles), middle: 0 };
}
