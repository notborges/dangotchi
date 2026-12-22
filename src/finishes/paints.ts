import { hexToOklch, hexToRgb, isWarm, oklch, type Rgb } from "../color";
import type { Settings } from "../settings";

export interface Paints {
  base: Rgb;
  shade: Rgb;
  deep: Rgb;
  highlight: Rgb;
  glow: Rgb;
  /** Deeper and more colourful, as seen through a lot of it. */
  juice: Rgb;
  /** A brighter neighbour on the colour wheel. */
  neighbour: Rgb;
  room: Rgb;
  line: Rgb;
  ink: Rgb;
}

/** Less colourful than this has no hue to speak of. */
const GRAY = 0.004;
const CACHE_LIMIT = 400;
const cache = new Map<string, Paints>();
export const unit = (rgb: Rgb): Rgb => [rgb[0] / 255, rgb[1] / 255, rgb[2] / 255];

function shifted(hex: string, lightness: number, saturation: number, hue = 0) {
  const { l, c, h } = hexToOklch(hex);
  return oklch(Math.min(0.985, l + lightness), c * saturation, h + hue);
}

export function paintsFor(color: string, roomColor: string, { brightness, saturation }: Settings): Paints {
  const key = `${color}${roomColor}${brightness}/${saturation}`;
  const known = cache.get(key);
  if (known) return known;
  const base = shifted(color, brightness, saturation);
  const { l, c, h } = hexToOklch(base);
  const isDark = l < 0.4;
  const warm = isWarm(h);
  const paint = (hex: string) => unit(hexToRgb(hex));
  const paints: Paints = {
    base: paint(base),
    shade: paint(shifted(base, isDark ? -0.09 : -0.17, 1.08, warm ? -8 : 4)),
    deep: paint(shifted(base, isDark ? -0.14 : -0.27, 1.05, warm ? -13 : 7)),
    highlight: paint(shifted(base, isDark ? 0.2 : 0.1, 0.88, warm ? 9 : -6)),
    glow: paint(shifted(base, isDark ? 0.26 : 0.15, 1.05, warm ? 18 : -14)),
    juice: paint(shifted(base, isDark ? -0.03 : -0.07, 1.45, warm ? -6 : 5)),
    neighbour: paint(oklch(Math.min(0.9, l + (isDark ? 0.24 : 0.14)), c < GRAY ? c : Math.max(c, 0.09), h + (warm ? 42 : -48))),
    room: paint(roomColor),
    line: paint(oklch(Math.min(0.72, l), c, h)),
    ink: paint(oklch(isDark ? 0.17 : 0.27, Math.min(c, 0.09), h)),
  };
  if (cache.size > CACHE_LIMIT) cache.clear();
  cache.set(key, paints);
  return paints;
}
