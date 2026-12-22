import { hexToOklch, oklch, type Oklch } from "../color";
import { clamp } from "../math";

const tones = {
  bright: {
    weight: 5,
    loops: true,
    stops: ["#f04e23", "#ff8420", "#ffb800", "#d3cf1f", "#93cc35", "#35b85a", "#0fa877", "#12b5cb", "#2a97f5", "#2f6bff", "#6a55ff", "#9a4dff", "#d050e8", "#f552a8", "#f5406d", "#e02a3f"],
  },
  candy: {
    weight: 4,
    loops: true,
    stops: ["#ff9c86", "#ffb476", "#ffd070", "#e9e276", "#b9e383", "#8fe0a8", "#83ddd0", "#8dd3f3", "#a0bfff", "#bdb0ff", "#dcaaf8", "#fba9dc", "#ff9fb8"],
  },
  deep: {
    weight: 2,
    loops: false,
    stops: ["#1f7a4c", "#136b5c", "#13666f", "#17507f", "#2d3f9b", "#4d349c", "#772f8e", "#96286a", "#a3264a", "#ad2f2a"],
  },
  quiet: {
    weight: 1,
    loops: false,
    stops: ["#4d485c", "#5d586d", "#75718a", "#a9a5bb", "#d9d3e0", "#f2ebe4"],
  },
} as const;

const weightedTones = Object.values(tones).flatMap((tone) => Array<(typeof tones)[keyof typeof tones]>(tone.weight).fill(tone));

export interface Palette {
  color: string;
  eyeColor: string;
  backgroundColor: string;
}

export function palette(toneFraction: number, hueFraction: number): Palette {
  const { stops, loops } = weightedTones[Math.floor(toneFraction * weightedTones.length)]!;
  const position = hueFraction * (loops ? stops.length : stops.length - 1);
  const index = Math.floor(position);
  const amount = position - index;
  const from = hexToOklch(stops[index % stops.length]!);
  const to = hexToOklch(stops[(index + 1) % stops.length]!);
  const turn = ((to.h - from.h + 540) % 360) - 180;
  const l = from.l + (to.l - from.l) * amount;
  const c = from.c + (to.c - from.c) * amount;
  return paletteOf({ l, c, h: (from.h + turn * amount + 360) % 360 });
}

const DARKEST = 0.24;
const LIGHTEST = 0.96;

/** Pure black and white have no room left for light and shade. */
export function paletteFrom(hex: string): Palette {
  const { l, c, h } = hexToOklch(hex);
  return paletteOf({ l: clamp(l, DARKEST, LIGHTEST), c, h });
}

function paletteOf({ l, c, h }: Oklch): Palette {
  return {
    color: oklch(l, c, h),
    eyeColor: l > 0.735 ? oklch(0.25, Math.min(0.05, c), h) : "#ffffff",
    backgroundColor: oklch(0.945, Math.min(0.04, c * 0.35), h),
  };
}
