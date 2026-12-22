import { clamp } from "./math";

export type Rgb = [number, number, number];
export interface Oklch {
  l: number;
  c: number;
  h: number;
}

const toLinear = (v: number) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
const toGamma = (v: number) => (v <= 0.0031308 ? 12.92 * v : 1.055 * v ** (1 / 2.4) - 0.055);

function toLinearRgb({ l, c, h }: Oklch): Rgb {
  const angle = (h * Math.PI) / 180;
  const a = c * Math.cos(angle);
  const b = c * Math.sin(angle);
  const long = (l + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const medium = (l - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const short = (l - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * long - 3.3077115913 * medium + 0.2309699292 * short,
    -1.2684380046 * long + 2.6097574011 * medium - 0.3413193965 * short,
    -0.0041960863 * long - 0.7034186147 * medium + 1.707614701 * short,
  ];
}

const isDisplayable = (rgb: Rgb) => rgb.every((v) => v >= -1e-4 && v <= 1 + 1e-4);

const toHexPair = (linear: number) =>
  Math.round(clamp(toGamma(clamp(linear, 0, 1)), 0, 1) * 255)
    .toString(16)
    .padStart(2, "0");

/** Colours a screen can't show keep their lightness and hue and lose saturation. */
export function oklch(l: number, c: number, h: number): string {
  const lightness = clamp(l, 0, 1);
  const hue = ((h % 360) + 360) % 360;
  let rgb = toLinearRgb({ l: lightness, c, h: hue });
  if (!isDisplayable(rgb)) {
    let low = 0;
    let high = c;
    for (let i = 0; i < 18; i++) {
      const middle = (low + high) / 2;
      if (isDisplayable(toLinearRgb({ l: lightness, c: middle, h: hue }))) low = middle;
      else high = middle;
    }
    rgb = toLinearRgb({ l: lightness, c: low, h: hue });
  }
  return `#${rgb.map(toHexPair).join("")}`;
}

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** Turns `#f50` and `#ff5500` into the long form, and anything else into null. */
export function parseHex(text: string): string | null {
  const [, digits] = /^#((?:[\da-f]{3}){1,2})$/i.exec(text.trim()) ?? [];
  if (!digits) return null;
  return `#${digits.length === 3 ? digits.replace(/./g, "$&$&") : digits}`.toLowerCase();
}

export const oklchRgb = (l: number, c: number, h: number): Rgb => hexToRgb(oklch(l, c, h));

export function hexToOklch(hex: string): Oklch {
  const [r, g, b] = hexToRgb(hex).map((v) => toLinear(v / 255)) as Rgb;
  const long = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const medium = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const short = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const l = 0.2104542553 * long + 0.793617785 * medium - 0.0040720468 * short;
  const a = 1.9779984951 * long - 2.428592205 * medium + 0.4505937099 * short;
  const blue = 0.0259040371 * long + 0.7827717662 * medium - 0.808675766 * short;
  const c = Math.sqrt(a * a + blue * blue);
  const h = (Math.atan2(blue, a) * 180) / Math.PI;
  return { l, c, h: c < 1e-4 ? 0 : h < 0 ? h + 360 : h };
}

export const isWarm = (hue: number) => hue < 110 || hue > 330;
