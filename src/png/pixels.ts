import { FRAME } from "../bodies/layout";
import { VERTEX_SIZE } from "../bodies/mesh";
import { hexToRgb, type Rgb } from "../color";
import { traitsOf } from "../finishes";
import { unit } from "../finishes/paints";
import { marksOf, type MarkPiece } from "../marks/figures";
import { clamp, mix, type Vec3 } from "../math";
import { EYE_VERTICES, eyeTriangles, writeEyeVertices } from "../render/eye-mesh";
import { figureOf, type Figure, type Piece, type Subject } from "../render/figure";
import { hasPool, POOL, shadowOf } from "../render/floor";
import { PLACED, placer } from "../render/placement";
import { skinUnder } from "../render/skin";
import { CORE_INSET, EYE_SHADOW } from "../render/layers";
import { Raster, type Box } from "./raster";
import { bodyShade, eyeShade, plainShade, type Shade } from "./shade";

const SUPERSAMPLING = 3;
/** Smaller pictures still get the detailed body: they are looked at for longer than a frame. */
const SMALLEST_DETAIL = 171;

export function renderPixels(subject: Subject, size: number): Uint8ClampedArray<ArrayBuffer> {
  const figure = figureOf(subject, Math.max(size, SMALLEST_DETAIL));
  const pixels = size * SUPERSAMPLING;
  const raster = new Raster({ left: 0, top: 0, width: pixels, height: pixels });
  drawBody(figure, pixels, raster);
  drawEyes(figure, pixels, raster);
  marksOf(subject, figure, size).forEach((piece, i) => drawMark(piece, pixels, raster, (i + 1) * LAYER));
  return composite(raster, drawBackdrop(subject, size));
}

export interface Cutout extends Box {
  data: Uint8ClampedArray<ArrayBuffer>;
}

/** Only the sign over its head, as one small picture for each solid, back to front. */
export function renderMarks(subject: Subject, size: number): Cutout[] {
  const figure = figureOf(subject, size);
  const pixels = size * SUPERSAMPLING;
  return marksOf(subject, figure, size).map((piece) => {
    const box = boxAround(placedVertices(piece, pixels, piece.line.outside), size);
    const raster = new Raster({
      left: box.left * SUPERSAMPLING,
      top: box.top * SUPERSAMPLING,
      width: box.width * SUPERSAMPLING,
      height: box.height * SUPERSAMPLING,
    });
    drawMark(piece, pixels, raster);
    return { ...box, data: composite(raster) };
  });
}

function boxAround(placed: Float64Array, size: number): Box {
  let [left, top, right, bottom] = [size, size, 0, 0];
  for (let o = 0; o < placed.length; o += PLACED.size) {
    left = Math.min(left, placed[o + PLACED.screenX]! / SUPERSAMPLING);
    right = Math.max(right, placed[o + PLACED.screenX]! / SUPERSAMPLING);
    top = Math.min(top, placed[o + PLACED.screenY]! / SUPERSAMPLING);
    bottom = Math.max(bottom, placed[o + PLACED.screenY]! / SUPERSAMPLING);
  }
  left = clamp(Math.floor(left), 0, size - 1);
  top = clamp(Math.floor(top), 0, size - 1);
  return { left, top, width: clamp(Math.ceil(right) - left, 1, size - left), height: clamp(Math.ceil(bottom) - top, 1, size - top) };
}

function placedVertices(piece: Piece, pixels: number, grow: number) {
  const { vertices } = piece.solid;
  const place = placer(piece, pixels);
  const out = new Float64Array((vertices.length / VERTEX_SIZE) * PLACED.size);
  for (let v = 0, o = 0; v < vertices.length; v += VERTEX_SIZE, o += PLACED.size) {
    place([vertices[v]!, vertices[v + 1]!, vertices[v + 2]!], [vertices[v + 3]!, vertices[v + 4]!, vertices[v + 5]!], grow, out, o);
  }
  return out;
}

function drawBody(piece: Piece, pixels: number, raster: Raster, nearer = 0) {
  const { solid, finish, line } = piece;
  const { frayed, seeThrough } = traitsOf(finish);
  const placed = (grow: number) => placedVertices(piece, pixels, grow);
  if (line.inside) raster.fill(placed(line.outside), solid.triangles, plainShade(piece.lineColor, piece.opacity), { side: "back", nearer });
  if (seeThrough) raster.fill(placed(0), solid.triangles, bodyShade(piece, "farSide"), { side: "back", nearer });
  if (frayed) raster.fill(placed(-CORE_INSET), solid.triangles, bodyShade(piece, "core"), { side: "front", nearer });
  raster.fill(placed(-line.inside), solid.triangles, bodyShade(piece, "skin"), { side: "front", nearer });
}

/** Deeper than anybody, so each solid of a sign ends up in front of everything before it. */
const LAYER = 1000;

function drawMark(piece: MarkPiece, pixels: number, raster: Raster, nearer = 0) {
  if (!piece.isStroke) return drawBody(piece, pixels, raster, nearer);
  const shade = eyeShade(piece, piece.eyeColor, piece.opacity);
  raster.fill(placedVertices(piece, pixels, 0), piece.solid.triangles, shade, { side: "front", nearer });
}

function drawEyes(figure: Figure, pixels: number, raster: Raster) {
  const { solid, finish, light, line, eyes, eyeColor, eyeShadow } = figure;
  const { eyeShadow: hasShadow } = traitsOf(finish);
  const place = placer(figure, pixels);
  const flat = new Float32Array(EYE_VERTICES * 4);
  eyes.forEach((eye, side) => writeEyeVertices(eye, flat, side * EYE_VERTICES * 2));

  const draw = (shade: Shade, distance: number, writesDepth: boolean) => {
    const out = new Float64Array(EYE_VERTICES * 2 * PLACED.size);
    for (let i = 0; i < EYE_VERTICES * 2; i++) {
      const x = flat[i * 2]! - light[0] * distance;
      const y = flat[i * 2 + 1]! + light[1] * distance;
      const { point, normal } = skinUnder(solid.field, x, y);
      const lifted: Vec3 = [point[0] + normal[0] * 0.45, point[1] + normal[1] * 0.45, point[2] + normal[2] * 0.45];
      place(lifted, normal, -line.inside, out, i * PLACED.size);
    }
    raster.fill(out, eyeTriangles, shade, { side: "both", nearer: 0.88, writesDepth });
  };
  if (hasShadow) draw(eyeShade(figure, eyeShadow, EYE_SHADOW.opacity), EYE_SHADOW.distance, false);
  draw(eyeShade(figure, eyeColor, 1), 0, true);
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

function composite({ colors, box }: Raster, backdrop?: Float32Array) {
  const width = box.width / SUPERSAMPLING;
  const height = box.height / SUPERSAMPLING;
  const pixels = new Uint8ClampedArray(width * height * 4);
  const share = 1 / (SUPERSAMPLING * SUPERSAMPLING);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const sum = [0, 0, 0, 0];
      for (let j = 0; j < SUPERSAMPLING; j++) {
        for (let i = 0; i < SUPERSAMPLING; i++) {
          const from = ((y * SUPERSAMPLING + j) * box.width + x * SUPERSAMPLING + i) * 4;
          for (let k = 0; k < 4; k++) sum[k]! += colors[from + k]!;
        }
      }
      const o = (y * width + x) * 4;
      const behind = 1 - sum[3]! * share;
      const alpha = sum[3]! * share + (backdrop?.[o + 3] ?? 0) * behind;
      if (alpha <= 0) continue;
      for (let k = 0; k < 3; k++) pixels[o + k] = Math.round(((sum[k]! * share + (backdrop?.[o + k] ?? 0) * behind) / alpha) * 255);
      pixels[o + 3] = Math.round(alpha * 255);
    }
  }
  return pixels;
}
