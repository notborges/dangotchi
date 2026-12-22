import { bodies, bodyNames, type BodyName, type Face } from "../bodies/catalog";
import type { Settings } from "../settings";
import { parseHex } from "../color";
import { warnOnce } from "../warn";
import { fraction, hash, pick } from "./hash";
import { palette, paletteFrom, type Palette } from "./palette";
import { temperaments, type TemperamentName } from "./temperaments";

export type PatchColor = "pale" | "tint" | "cream" | "dark";

export interface Character extends Palette {
  name: string;
  body: BodyName;
  temperament: TemperamentName;
  eyeGap: number;
  /** The side it favours: -1 left, 1 right. */
  side: 1 | -1;
  patchColor: PatchColor;
  faceLot: number;
  markingsLot: number;
}

const weightedTemperaments = (Object.keys(temperaments) as TemperamentName[]).flatMap((name) =>
  Array<TemperamentName>(temperaments[name].weight).fill(name),
);

/** Renaming a trait or reordering its options gives everyone a different avatar. */
export function character(name: string, bodyOverride?: BodyName): Character {
  const body = bodyOverride ?? pick(name, "body", bodyNames);
  return {
    name,
    body,
    ...palette(fraction(name, "tone"), fraction(name, "hue")),
    temperament: pick(name, "temper", weightedTemperaments),
    eyeGap: 32 + (hash(`gap${name}`) % 12),
    side: hash(`side${name}`) % 2 ? 1 : -1,
    patchColor:
      body === "robot" && fraction(name, "screen") < 0.5 ? "dark" : pick(name, "mask", ["tint", "tint", "cream", "cream", "pale"] as const),
    faceLot: fraction(name, "face"),
    markingsLot: fraction(name, "fur"),
  };
}

const recolored = new WeakMap<Character, { color: string; character: Character }>();

/** The same character in another colour. The last one is kept, because it is asked for on every frame. */
export function inColor(character: Character, color: string | undefined): Character {
  if (!color) return character;
  const last = recolored.get(character);
  if (last?.color === color) return last.character;
  const hex = parseHex(color);
  if (!hex) warnOnce(`"${color}" is not a hex colour, like #ff5500`);
  const changed = hex ? { ...character, ...paletteFrom(hex) } : character;
  recolored.set(character, { color, character: changed });
  return changed;
}

export function faceOf({ body, faceLot, markingsLot }: Character, settings: Settings): Face | null {
  const { faces = [] } = bodies[body];
  if (faces.includes("markings") && markingsLot < settings.animalMarkings) return "markings";
  if (faces.includes("patch") && faceLot < settings.facePatches) return "patch";
  if (faces.includes("low") && 1 - faceLot <= settings.lowEyes) return "low";
  return null;
}
