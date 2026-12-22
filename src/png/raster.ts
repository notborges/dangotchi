import { PLACED } from "../render/placement";
import type { Shade } from "./shade";

interface FillOptions {
  side: "front" | "back" | "both";
  nearer?: number;
  writesDepth?: boolean;
}

/** Which part of the picture to draw, in whole pixels. */
export interface Box {
  left: number;
  top: number;
  width: number;
  height: number;
}

export class Raster {
  readonly colors: Float32Array;
  private readonly depth: Float32Array;

  constructor(readonly box: Box) {
    this.colors = new Float32Array(box.width * box.height * 4);
    this.depth = new Float32Array(box.width * box.height).fill(-1e9);
  }

  fill(vertices: Float64Array, triangles: ArrayLike<number>, shade: Shade, { side, nearer = 0, writesDepth = true }: FillOptions) {
    const { box, colors, depth } = this;
    const lastX = box.left + box.width - 1;
    const lastY = box.top + box.height - 1;
    const varying = new Float64Array(PLACED.screenX);
    const color = new Float64Array(4);
    for (let t = 0; t < triangles.length; t += 3) {
      const a = triangles[t]! * PLACED.size;
      const b = triangles[t + 1]! * PLACED.size;
      const c = triangles[t + 2]! * PLACED.size;
      const ax = vertices[a + PLACED.screenX]!, ay = vertices[a + PLACED.screenY]!;
      const bx = vertices[b + PLACED.screenX]!, by = vertices[b + PLACED.screenY]!;
      const cx = vertices[c + PLACED.screenX]!, cy = vertices[c + PLACED.screenY]!;
      const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
      if (area === 0 || (side === "front" && area > 0) || (side === "back" && area < 0)) continue;

      const left = Math.max(box.left, Math.ceil(Math.min(ax, bx, cx) - 0.5));
      const right = Math.min(lastX, Math.floor(Math.max(ax, bx, cx) - 0.5));
      const top = Math.max(box.top, Math.ceil(Math.min(ay, by, cy) - 0.5));
      const bottom = Math.min(lastY, Math.floor(Math.max(ay, by, cy) - 0.5));
      for (let y = top; y <= bottom; y++) {
        for (let x = left; x <= right; x++) {
          const px = x + 0.5 - ax;
          const py = y + 0.5 - ay;
          const wb = (px * (cy - ay) - py * (cx - ax)) / area;
          const wc = ((bx - ax) * py - (by - ay) * px) / area;
          const wa = 1 - wb - wc;
          if (wa < 0 || wb < 0 || wc < 0) continue;
          const at = (y - box.top) * box.width + x - box.left;
          const z = vertices[a + PLACED.depth]! * wa + vertices[b + PLACED.depth]! * wb + vertices[c + PLACED.depth]! * wc + nearer;
          if (z < depth[at]!) continue;
          for (let i = 0; i < varying.length; i++) varying[i] = vertices[a + i]! * wa + vertices[b + i]! * wb + vertices[c + i]! * wc;
          if (!shade(varying, color)) continue;
          if (writesDepth) depth[at] = z;
          for (let i = 0; i < 4; i++) colors[at * 4 + i] = color[i]! + colors[at * 4 + i]! * (1 - color[3]!);
        }
      }
    }
  }
}
