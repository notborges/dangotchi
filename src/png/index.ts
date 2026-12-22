import { character, inColor } from "../character/character";
import { clamp } from "../math";
import { restingPose } from "../motion/pose";
import { resolve, type LookOptions } from "../options";
import { encodePng } from "./encode";
import { renderPixels } from "./pixels";

export interface PngOptions extends LookOptions {
  /** Pixels along each side, from 8 to 2048. */
  size?: number;
}
export interface Pixels {
  size: number;
  /** Red, green, blue and alpha for every pixel, row by row. */
  data: Uint8ClampedArray<ArrayBuffer>;
}

export function pixels(name: string, options: PngOptions = {}): Pixels {
  const size = Math.round(clamp(options.size ?? 256, 8, 2048));
  const { finish, color, background, settings } = resolve(options);
  const someone = inColor(character(name, options.body), color);
  const subject = {
    character: someone,
    finish,
    background,
    marks: false,
    settings,
    pose: restingPose(someone),
  };
  return { size, data: renderPixels(subject, size) };
}

export function png(name: string, options: PngOptions = {}): Promise<Uint8Array<ArrayBuffer>> {
  const { size, data } = pixels(name, options);
  return encodePng(data, size);
}

export { bodyNames, type BodyName } from "../bodies/catalog";
export { finishNames, type FinishName } from "../finishes";
export { setDefaults, type Advanced, type Defaults } from "../options";
