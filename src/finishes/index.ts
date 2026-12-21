import type { FinishTraits } from "./finish";

export const finishes = {
  soft: { label: "Soft", litBackground: true, eyeShadow: true },
  vinyl: { label: "Vinyl", litBackground: true, eyeShadow: true },
  jelly: { label: "Jelly", litBackground: true, eyeShadow: true },
  glass: { label: "Glass", litBackground: true, eyeShadow: true, seeThrough: true },
  felt: { label: "Felt", litBackground: true, eyeShadow: true, frayed: true },
  gradient: { label: "Gradient", litBackground: true },
  flat: { label: "Flat" },
  cel: { label: "Cel", outline: 3 },
  outline: { label: "Outline", outline: 4.6 },
  crayon: { label: "Crayon", frayed: true },
} as const satisfies Record<string, FinishTraits>;

export type FinishName = keyof typeof finishes;
export const finishNames = Object.keys(finishes) as FinishName[];
export const traitsOf = (finish: FinishName): FinishTraits => finishes[finish];
