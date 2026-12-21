import { FIELD_SIZE } from "../bodies/field";
import { FLOOR, FRAME } from "../bodies/layout";
import { VERTEX_SIZE } from "../bodies/mesh";
import { hexToRgb, type Rgb } from "../color";
import { traitsOf } from "../finishes";
import { unit } from "../finishes/paints";
import { clamp, mix, type Vec3 } from "../math";
import { EYE_VERTICES, eyeTriangles, writeEyeVertices } from "../render/eye-mesh";
import { figureOf, type Figure, type Subject } from "../render/figure";
import { hasPool, POOL, shadowOf } from "../render/floor";
import { PLACED, placer } from "../render/placement";
import { CORE_INSET, EYE_SHADOW, OUTLINE_GROWTH } from "../render/layers";
import { Raster } from "./raster";
import { bodyShade, eyeShade, plainShade, type Shade } from "./shade";

const SUPERSAMPLING = 3;
/** Smaller pictures still get the detailed body: they are looked at for longer than a frame. */
const SMALLEST_DETAIL = 171;

export function renderPixels(subject: Subject, size: number): Uint8ClampedArray<ArrayBuffer> {
  const figure = figureOf(subject, Math.max(size, SMALLEST_DETAIL));
  const raster = new Raster(size * SUPERSAMPLING);
  drawBody(figure, raster);
  drawEyes(figure, raster);
  return composite(raster, drawBackdrop(subject, size), size);
}

function drawBody(figure: Figure, raster: Raster) {
  const { solid, finish } = figure;
  const { outline = 0, frayed, seeThrough } = traitsOf(finish);
  const place = placer(figure, raster.size);
  const placed = (grow: number) => {
    const { vertices } = solid;
    const out = new Float64Array((vertices.length / VERTEX_SIZE) * PLACED.size);
    for (let v = 0, o = 0; v < vertices.length; v += VERTEX_SIZE, o += PLACED.size) {
      place([vertices[v]!, vertices[v + 1]!, vertices[v + 2]!], [vertices[v + 3]!, vertices[v + 4]!, vertices[v + 5]!], grow, out, o);
    }
    return out;
  };
  if (outline) raster.fill(placed(OUTLINE_GROWTH), solid.triangles, plainShade(figure.lineColor), { side: "back" });
  if (seeThrough) raster.fill(placed(0), solid.triangles, bodyShade(figure, "farSide"), { side: "back" });
  if (frayed) raster.fill(placed(-CORE_INSET), solid.triangles, bodyShade(figure, "core"), { side: "front" });
  raster.fill(placed(-outline), solid.triangles, bodyShade(figure, "skin"), { side: "front" });
}

function drawEyes(figure: Figure, raster: Raster) {
  const { solid, finish, light, eyes, eyeColor, eyeShadow } = figure;
  const { outline = 0, eyeShadow: hasShadow } = traitsOf(finish);
  const place = placer(figure, raster.size);
  const flat = new Float32Array(EYE_VERTICES * 4);
  eyes.forEach((eye, side) => writeEyeVertices(eye, flat, side * EYE_VERTICES * 2));

  const draw = (shade: Shade, distance: number, writesDepth: boolean) => {
    const out = new Float64Array(EYE_VERTICES * 2 * PLACED.size);
    for (let i = 0; i < EYE_VERTICES * 2; i++) {
      const x = flat[i * 2]! - light[0] * distance;
      const y = flat[i * 2 + 1]! + light[1] * distance;
      const { point, normal } = skinUnder(solid.field, x, y);
      const lifted: Vec3 = [point[0] + normal[0] * 0.45, point[1] + normal[1] * 0.45, point[2] + normal[2] * 0.45];
      place(lifted, normal, -outline, out, i * PLACED.size);
    }
    raster.fill(out, eyeTriangles, shade, { side: "both", nearer: 0.88, writesDepth });
  };
  if (hasShadow) draw(eyeShade(figure, eyeShadow, EYE_SHADOW.opacity), EYE_SHADOW.distance, false);
  draw(eyeShade(figure, eyeColor, 1), 0, true);
}

function skinUnder(field: Float32Array, x: number, y: number): { point: Vec3; normal: Vec3 } {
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

function drawBackdrop(subject: Subject, size: number) {
  const { character, background } = subject;
  const out = new Float32Array(size * size * 4);
  const cover = (o: number, color: Rgb, opacity: number) => {
    for (let i = 0; i < 3; i++) out[o + i] = color[i]! * opacity + out[o + i]! * (1 - opacity);
    out[o + 3] = opacity + out[o + 3]! * (1 - opacity);
  };
  const room = unit(hexToRgb(character.backgroundColor));
  const tint = unit(hexToRgb(character.color));
  const shadow = shadowOf(subject);
  const shadowColor = unit(hexToRgb(shadow.color));
  const [[, center], [middle, half]] = shadow.stops;
  const lit = hasPool(subject);

  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const x = ((i + 0.5) / size) * FRAME;
      const y = ((j + 0.5) / size) * FRAME;
      const o = (j * size + i) * 4;
      if (background) cover(o, room, 1);
      if (lit) {
        const t = Math.min(1, Math.hypot(x - POOL.x, y - POOL.y) / POOL.radius);
        cover(o, [mix(1, tint[0], t), mix(1, tint[1], t), mix(1, tint[2], t)], mix(POOL.centerOpacity, POOL.edgeOpacity, t));
      }
      const t = Math.hypot((x - shadow.x) / shadow.radiusX, (y - shadow.y) / shadow.radiusY);
      if (!shadow.isVisible || t >= 1) continue;
      cover(o, shadowColor, t < middle ? mix(center, half, t / middle) : mix(half, 0, (t - middle) / (1 - middle)));
    }
  }
  return out;
}

function composite({ colors, size: rasterSize }: Raster, backdrop: Float32Array, size: number) {
  const pixels = new Uint8ClampedArray(size * size * 4);
  const share = 1 / (SUPERSAMPLING * SUPERSAMPLING);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < SUPERSAMPLING; j++) {
        for (let i = 0; i < SUPERSAMPLING; i++) {
          const from = ((y * SUPERSAMPLING + j) * rasterSize + x * SUPERSAMPLING + i) * 4;
          for (let k = 0; k < 4; k++) sum[k]! += colors[from + k]!;
        }
      }
      const o = (y * size + x) * 4;
      const behind = 1 - sum[3]! * share;
      const alpha = sum[3]! * share + backdrop[o + 3]! * behind;
      if (alpha <= 0) continue;
      for (let k = 0; k < 3; k++) pixels[o + k] = Math.round(((sum[k]! * share + backdrop[o + k]! * behind) / alpha) * 255);
      pixels[o + 3] = Math.round(alpha * 255);
    }
  }
  return pixels;
}
