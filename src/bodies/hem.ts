import { VERTEX_SIZE } from "./mesh";

export interface Hem {
  waves: number;
  /** How far the skirt comes up between two waves. */
  depth: number;
}

const FADE_HEIGHT = 46;
const STEP = 0.5;

/** Gives the bottom edge waves all the way around. */
export function wave(vertices: Float32Array, { waves, depth }: Hem) {
  let lowest = Infinity;
  let radius = 0;
  for (let v = 0; v < vertices.length; v += VERTEX_SIZE) {
    lowest = Math.min(lowest, vertices[v + 1]!);
    radius = Math.max(radius, Math.abs(vertices[v]!));
  }
  const lift = (x: number, y: number, z: number) => {
    const up = Math.min(1, Math.max(0, (y - lowest) / FADE_HEIGHT));
    const outward = Math.min(1, (x * x + z * z) / (radius * radius)) ** 2;
    const hangs = outward * (0.5 + 0.5 * Math.cos(waves * Math.atan2(x, z)));
    return depth * (1 - up * up * (3 - 2 * up)) * (1 - hangs);
  };
  for (let v = 0; v < vertices.length; v += VERTEX_SIZE) {
    const [x, y, z, nx, ny, nz] = vertices.subarray(v, v + VERTEX_SIZE) as unknown as [number, number, number, number, number, number];
    const slopeX = (lift(x + STEP, y, z) - lift(x - STEP, y, z)) / (2 * STEP);
    const slopeY = (lift(x, y + STEP, z) - lift(x, y - STEP, z)) / (2 * STEP);
    const slopeZ = (lift(x, y, z + STEP) - lift(x, y, z - STEP)) / (2 * STEP);
    const upward = ny / (1 + slopeY);
    const normal = [nx - slopeX * upward, upward, nz - slopeZ * upward] as const;
    const length = Math.hypot(...normal);
    vertices.set([x, y + lift(x, y, z), z, normal[0] / length, normal[1] / length, normal[2] / length], v);
  }
}
