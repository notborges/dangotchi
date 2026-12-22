import { FIELD_SIZE } from "../bodies/field";
import { FLOOR, FRAME } from "../bodies/layout";
import { clamp, mix, type Vec3 } from "../math";

/** The spot on the front of a body under a point of the frame, and which way it faces. `eyeVertexShader` does the same. */
export function skinUnder(field: Float32Array, x: number, y: number): { point: Vec3; normal: Vec3 } {
  const at = (px: number, py: number) => {
    const gridX = clamp((px / FRAME) * (FIELD_SIZE - 1), 0, FIELD_SIZE - 2);
    const gridY = clamp((py / FRAME) * (FIELD_SIZE - 1), 0, FIELD_SIZE - 2);
    const i = Math.floor(gridX);
    const j = Math.floor(gridY);
    const o = j * FIELD_SIZE + i;
    const above = mix(field[o]!, field[o + 1]!, gridX - i);
    const below = mix(field[o + FIELD_SIZE]!, field[o + FIELD_SIZE + 1]!, gridX - i);
    return mix(above, below, gridY - j);
  };
  const z = Math.sqrt(Math.max(at(x, y), 1));
  const nx = -(at(x + 4, y) - at(x - 4, y)) / 8;
  const ny = (at(x, y + 4) - at(x, y - 4)) / 8;
  const length = Math.hypot(nx, ny, 2 * z);
  return { point: [x - 100, FLOOR - y, z], normal: [nx / length, ny / length, (2 * z) / length] };
}
