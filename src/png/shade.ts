import type { Rgb } from "../color";
import { crayonEye } from "../finishes/crayon";
import { blend, softMarking } from "../finishes/finish";
import type { Grain } from "../finishes/grain";
import { finishShaders } from "../finishes/shaders";
import { clamp, smoothstep, type Vec3 } from "../math";
import type { Piece } from "../render/figure";
import { outsideMarkings } from "../render/markings";
import { PLACED } from "../render/placement";

/** Writes the colour of one spot, premultiplied, or returns false to leave it empty. */
export type Shade = (varying: Float64Array, out: Float64Array) => boolean;

const read = (varying: Float64Array, at: number): Vec3 => [varying[at]!, varying[at + 1]!, varying[at + 2]!];
const scaled = ([r, g, b]: Rgb, by: number): Rgb => [r * by, g * by, b * by];

function write(out: Float64Array, color: Rgb, opacity: number) {
  for (let i = 0; i < 3; i++) out[i] = clamp(color[i]!, 0, 1) * opacity;
  out[3] = opacity;
  return true;
}

export const plainShade = (color: Rgb, opacity: number): Shade => (_, out) => write(out, color, opacity);

export function eyeShade({ finish, grain: { scale, offset }, settings }: Piece, color: Rgb, opacity: number): Shade {
  return (varying, out) => {
    if (varying[PLACED.normal + 2]! < 0.02) return false;
    const grain = grainAt(read(varying, PLACED.skin), scale, offset);
    return write(out, finish === "crayon" ? crayonEye(color, grain, settings.texture) : color, opacity);
  };
}

const grainAt = ([x, y, z]: Vec3, scale: number, offset: number): Grain => [x * scale + offset, y * scale + offset, z * scale + offset];

/** Must match the fragment shader. */
export function bodyShade(piece: Piece, part: "core" | "skin" | "farSide"): Shade {
  const { finish, paints, markingPaint, blush, light, settings, hasPatch, markings, solid, face, opacity, density } = piece;
  const { shading, texture, twoTone, cheeks } = settings;
  const shader = finishShaders[finish];
  const markingDeep = blend(markingPaint.shade, paints.deep, 0.15);
  const isFarSide = part === "farSide";
  const isMarked = hasPatch || twoTone > 0 || markings !== null;

  return (varying, out) => {
    const skin = read(varying, PLACED.skin);
    const grain = grainAt(skin, piece.grain.scale, piece.grain.offset);
    const [fx, fy, fz] = read(varying, PLACED.normal);
    const facing = (Math.hypot(fx, fy, fz) || 1) * (isFarSide ? -1 : 1);
    const rim = fz / facing;
    const edge = part === "core" ? 1 : (shader.edge?.(rim, grain, texture) ?? 1);
    if (edge < 0.04) return false;

    const nx = (fx / facing) * shading;
    const ny = (fy / facing) * shading;
    const nz = Math.max(rim, 0.02);
    const length = Math.hypot(nx, ny, nz);
    const normal: Vec3 = [nx / length, ny / length, nz / length];
    const towardLight = normal[0] * light[0] + normal[1] * light[1];
    const litness = towardLight * 0.74 + 0.67 * normal[2];

    let marking = 0;
    if (markings || (hasPatch && skin[2] > 0)) marking = (shader.marking ?? softMarking)(outsideMarkings(skin, piece), grain, texture);
    if (twoTone > 0) {
      const above = skin[1] - twoTone * solid.middle * 2 - Math.sin(skin[0] * 0.05 + skin[2] * 0.04) * 3;
      marking = Math.max(marking, smoothstep(1.2, -1.2, above));
    }
    let base = blend(paints.base, markingPaint.base, marking);
    let shade = blend(paints.shade, markingPaint.shade, marking);
    let deep = blend(paints.deep, markingDeep, marking);
    let highlight = blend(paints.highlight, markingPaint.highlight, marking);
    let glow = blend(paints.glow, markingPaint.highlight, marking);
    if (cheeks > 0 && skin[2] > 0) {
      const distance = Math.hypot((Math.abs(skin[0] - face.x) - face.eyeDistance - 13) / 9.5, (skin[1] - face.y + 19) / 6.5);
      const amount = smoothstep(1.08, 0.92, distance) * Math.min(1, cheeks * 1.25);
      base = blend(base, blush, amount);
      shade = blend(shade, scaled(blush, 0.92), amount);
      deep = blend(deep, scaled(blush, 0.8), amount);
      highlight = blend(highlight, blush, amount * 0.8);
      glow = blend(glow, blush, amount);
    }

    const surface = {
      base, shade, deep, highlight, glow,
      neighbour: paints.neighbour,
      juice: paints.juice,
      room: paints.room,
      line: piece.lineColor,
      normal, rim, light, towardLight, grain, shading, texture, isMarked, marking, isFarSide,
      darkness: smoothstep(0.5, -0.45, litness),
      brightness: smoothstep(0.55, 1, litness),
      position: read(varying, PLACED.position),
      filled: markings === "panda" || markings === "tips" ? marking : 1 - marking,
    };
    const alpha = edge * (shader.opacity?.(surface) ?? 1);
    return write(out, shader.color(surface), (alpha + (1 - alpha) * density) * opacity);
  };
}
