import { sampleField } from "./field";
import { FLOOR, FRAME, type Layout } from "./layout";
import { wave } from "./hem";
import type { Slices } from "./slices";

export const VERTEX_SIZE = 6;
const SILHOUETTE_POINTS = 160;
const GOLDEN_ANGLE = 2.399963;

export interface Form {
  /** Position from the floor's middle with y up, then the normal: six numbers a vertex. */
  vertices: Float32Array;
  triangles: Uint16Array;
  middle: number;
}
export interface Mesh extends Form {
  /** The furthest vertex in every direction, enough to know what touches the floor however it is turned. */
  extremes: Float32Array;
}

/** Surface nets: one vertex in every cube the skin crosses, moved onto the true skin. */
export function* meshOf(field: Float32Array, cubeSize: number, { hem, loose }: Pick<Layout, "hem" | "loose">): Slices<Mesh> {
  const n = Math.ceil(FRAME / cubeSize) + 1;
  const probe = new Float64Array(3);
  let thickest = 0;
  for (const value of field) if (value > thickest) thickest = value;
  const middleLayer = Math.ceil(Math.sqrt(thickest) / cubeSize) + 1;
  const layers = middleLayer * 2 + 1;

  const heights = new Float32Array(n * n);
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      sampleField(field, i * cubeSize, j * cubeSize, probe);
      heights[j * n + i] = probe[0]!;
    }
  }
  const outsideBy = (i: number, j: number, k: number) => ((k - middleLayer) * cubeSize) ** 2 - heights[j * n + i]!;
  const { nearest, furthest } = skinRange(heights, n, cubeSize);

  const vertexAt = new Int32Array(n * n * layers).fill(-1);
  const vertices: number[] = [];
  const corner = new Float64Array(8);
  for (let k = 0; k < layers - 1; k++) {
    yield;
    for (let j = 0; j < n - 1; j++) {
      for (let i = 0; i < n - 1; i++) {
        const column = j * n + i;
        const layer = Math.min(Math.abs(k - middleLayer), Math.abs(k + 1 - middleLayer));
        if (layer > furthest[column]! || layer < nearest[column]!) continue;

        let outside = 0;
        for (let a = 0; a < 8; a++) {
          corner[a] = outsideBy(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2));
          if (corner[a]! > 0) outside++;
        }
        if (outside === 0 || outside === 8) continue;

        let x = 0;
        let y = 0;
        let z = 0;
        let crossings = 0;
        for (let a = 0; a < 8; a++) {
          for (let axis = 1; axis < 8; axis *= 2) {
            const b = a | axis;
            if (a & axis || corner[a]! > 0 === corner[b]! > 0) continue;
            const t = corner[a]! / (corner[a]! - corner[b]!);
            x += (a & 1) + (axis === 1 ? t : 0);
            y += ((a >> 1) & 1) + (axis === 2 ? t : 0);
            z += (a >> 2) + (axis === 4 ? t : 0);
            crossings++;
          }
        }
        x = (i + x / crossings) * cubeSize;
        y = (j + y / crossings) * cubeSize;
        z = (k + z / crossings - middleLayer) * cubeSize;
        for (let step = 0; step < 5; step++) {
          sampleField(field, x, y, probe);
          const slopeX = probe[1]!;
          const slopeY = probe[2]!;
          const move = (z * z - probe[0]!) / (slopeX ** 2 + slopeY ** 2 + 4 * z * z + 1e-6);
          const limited = move * (cubeSize / Math.max(cubeSize, Math.abs(move) * Math.hypot(slopeX, slopeY, 2 * z)));
          x += limited * slopeX;
          y += limited * slopeY;
          z -= limited * 2 * z;
        }
        sampleField(field, x, y, probe);
        const length = Math.hypot(probe[1]!, probe[2]!, 2 * z) || 1;
        vertexAt[k * n * n + column] = vertices.length / VERTEX_SIZE;
        vertices.push(x - 100, FLOOR - y, z, -probe[1]! / length, probe[2]! / length, (2 * z) / length);
      }
    }
  }
  yield;

  const triangles: number[] = [];
  const strides = [1, n, n * n];
  for (let k = 1; k < layers - 1; k++) {
    for (let j = 1; j < n - 1; j++) {
      for (let i = 1; i < n - 1; i++) {
        const o = (k * n + j) * n + i;
        if (vertexAt[o]! < 0) continue;
        const isOutside = outsideBy(i, j, k) > 0;
        for (let axis = 0; axis < 3; axis++) {
          const next = outsideBy(i + (axis === 0 ? 1 : 0), j + (axis === 1 ? 1 : 0), k + (axis === 2 ? 1 : 0));
          if (next > 0 === isOutside) continue;
          const p = strides[(axis + 1) % 3]!;
          const q = strides[(axis + 2) % 3]!;
          const a = vertexAt[o]!;
          const b = vertexAt[o - p]!;
          const c = vertexAt[o - p - q]!;
          const d = vertexAt[o - q]!;
          if (isOutside) triangles.push(a, b, c, a, c, d);
          else triangles.push(a, c, b, a, d, c);
        }
      }
    }
  }
  yield;

  const skin = new Float32Array(vertices);
  if (hem) wave(skin, hem);
  let lowest = Infinity;
  let highest = -Infinity;
  for (let v = 1; v < skin.length; v += VERTEX_SIZE) {
    lowest = Math.min(lowest, skin[v]!);
    highest = Math.max(highest, skin[v]!);
  }
  return {
    vertices: skin,
    triangles: new Uint16Array(triangles),
    middle: (lowest + highest) / 2,
    extremes: joined(extremesOf(skin), ...(loose && loose.length > 0 ? [-1, 1].map((side) => extremesOf(earOf(skin, loose.base, side))) : [])),
  };
}

/** The layers the skin can be in over each column of cubes, so the empty ones are skipped. */
function skinRange(heights: Float32Array, n: number, cubeSize: number) {
  const nearest = new Int32Array(n * n);
  const furthest = new Int32Array(n * n).fill(-1);
  for (let j = 0; j < n - 1; j++) {
    for (let i = 0; i < n - 1; i++) {
      const o = j * n + i;
      const around = [heights[o]!, heights[o + 1]!, heights[o + n]!, heights[o + n + 1]!] as const;
      const most = Math.max(...around);
      const least = Math.min(...around);
      if (most < 0) continue;
      furthest[o] = Math.ceil(Math.sqrt(most) / cubeSize) + 1;
      nearest[o] = least > 0 ? Math.floor(Math.sqrt(least) / cubeSize) - 2 : 0;
    }
  }
  return { nearest, furthest };
}

/** An ear swings by itself, so any side of it can end up furthest out, also the one facing the other ear. */
function earOf(vertices: Float32Array, base: number, side: number) {
  const found: number[] = [];
  for (let v = 0; v < vertices.length; v += VERTEX_SIZE) {
    if (vertices[v + 1]! > base && vertices[v]! * side >= 0) found.push(...vertices.subarray(v, v + VERTEX_SIZE));
  }
  return new Float32Array(found);
}

function joined(...lists: Float32Array[]) {
  const all = new Float32Array(lists.reduce((sum, { length }) => sum + length, 0));
  let at = 0;
  for (const list of lists) {
    all.set(list, at);
    at += list.length;
  }
  return all;
}

function extremesOf(vertices: Float32Array) {
  const extremes = new Float32Array(SILHOUETTE_POINTS * 3);
  for (let i = 0; i < SILHOUETTE_POINTS; i++) {
    const y = 1 - (2 * (i + 0.5)) / SILHOUETTE_POINTS;
    const radius = Math.sqrt(1 - y * y);
    const cos = Math.cos(i * GOLDEN_ANGLE);
    const sin = Math.sin(i * GOLDEN_ANGLE);
    let furthest = -Infinity;
    let vertex = 0;
    for (let v = 0; v < vertices.length; v += VERTEX_SIZE) {
      const reach = vertices[v]! * radius * cos + vertices[v + 1]! * y + vertices[v + 2]! * radius * sin;
      if (reach > furthest) {
        furthest = reach;
        vertex = v;
      }
    }
    extremes.set([vertices[vertex]!, vertices[vertex + 1]!, vertices[vertex + 2]!], i * 3);
  }
  return extremes;
}

