import { bodies, type Markings } from "../bodies/catalog";
import type { Form } from "../bodies/mesh";
import { FLOOR, layoutOf, type Layout } from "../bodies/layout";
import { solidOf, type Solid } from "../bodies/solid";
import { faceOf, type Character, type PatchColor } from "../character/character";
import { temperaments } from "../character/temperaments";
import { hexToOklch, hexToRgb, isWarm, oklch, oklchRgb, type Rgb } from "../color";
import { traitsOf, type FinishName } from "../finishes";
import { paintsFor, unit, type Paints } from "../finishes/paints";
import { clamp } from "../math";
import type { Pose } from "../motion/pose";
import type { Settings } from "../settings";
import type { PlacedEye } from "./eye-mesh";
import { keptOnBody } from "./eye-room";
import { eyeShape, type EyeShape, type Expression } from "./eyes";
import { fitted, reachOf } from "./fit";
import { OUTLINE_GROWTH } from "./layers";

export interface Subject {
  character: Character;
  finish: FinishName;
  pose: Pose;
  settings: Settings;
  background: boolean;
  marks: boolean;
}

/** One solid thing in a finish. Positions are in body units: x from the middle, y up from the floor, z towards you. */
export interface Piece {
  solid: Form;
  finish: FinishName;
  paints: Paints;
  rotation: readonly number[];
  /** How high its middle is once it stands on the floor, however it is turned. */
  restHeight: number;
  pose: Pose;
  settings: Settings;
  light: readonly [x: number, y: number];
  grain: { scale: number; offset: number };
  joint: { base: number; length: number; aside: number };
  eyeColor: Rgb;
  lineColor: Rgb;
  /** How far the line around it reaches into the body, and out of it. */
  line: { inside: number; outside: number };
  opacity: number;
  /** How much less shows through than the finish lets through, from 0 to 1. */
  density: number;
  face: { x: number; y: number; eyeDistance: number };
  hasPatch: boolean;
  markings: Markings | null;
  /** Half the size of the dark patches around a panda's eyes, or 0 for none. */
  eyePatch: { width: number; height: number };
  ear: { aside: number; height: number; radius: number };
  markingPaint: { base: Rgb; shade: Rgb; highlight: Rgb };
  blush: Rgb;
}

/** Everything a renderer needs to draw someone. */
export interface Figure extends Piece {
  solid: Solid;
  eyes: [left: PlacedEye, right: PlacedEye];
  eyeShadow: Rgb;
}

const GRAIN_SCALE = 1.44;
export const NO_JOINT = { base: 999, length: 1, aside: 0 };
const NO_EAR = { aside: 0, height: 0, radius: 0 };

export function figureOf({ character, finish, pose, settings }: Subject, pixels: number): Figure {
  const solid = solidOf(character.body, pixels);
  const layout = layoutOf(character.body);
  const face = faceOf(character, settings);
  const tone = hexToOklch(character.color);
  const hasPatch = face === "patch";
  const markings = face === "markings" ? (bodies[character.body].markings ?? null) : null;
  const hasDarkMarkings = (markings === "panda" || markings === "tips") && tone.l > 0.58;
  const rotation = rotationOf(pose.yaw, pose.pitch, (pose.tilt * Math.PI) / 180);
  const reach = reachOf(solid, rotation, settings.puffiness);
  const lightAngle = (settings.lightAngle * Math.PI) / 180;
  const eyeLevel = layout.eyes.y + settings.eyeLevel + (face === "low" ? 7 : 0);
  const eyes = placeEyes(character, pose, settings, layout, eyeLevel, face === "low");
  const [eyeWidth, eyeHeight] = [temperaments[character.temperament].eyes.width, temperaments[character.temperament].eyes.height];

  const paints = paintsFor(character.color, character.backgroundColor, settings);

  const figure: Figure = {
    solid,
    finish,
    paints,
    lineColor: finish === "cel" ? paints.ink : paints.line,
    line: { inside: traitsOf(finish).outline ?? 0, outside: OUTLINE_GROWTH },
    opacity: 1,
    density: 0,
    rotation,
    restHeight: reach.down,
    pose,
    settings,
    light: [Math.cos(lightAngle), -Math.sin(lightAngle)],
    grain: { scale: GRAIN_SCALE, offset: (character.name.length * 31 + (character.name.charCodeAt(0) || 0) * 7) % 97 },
    joint: layout.loose ?? NO_JOINT,
    eyes,
    eyeColor: unit(hexToRgb(eyeColorOf())),
    eyeShadow: unit(oklchRgb(tone.l * 0.5, tone.c * 0.8, tone.h)),
    face: {
      x: layout.eyes.x - 100,
      y: FLOOR - eyeLevel,
      eyeDistance: (eyes[1].x - eyes[0].x) / 2,
    },
    hasPatch,
    markings,
    eyePatch:
      markings === "panda" && hasDarkMarkings
        ? { width: (eyeWidth / 2 + 1) * settings.eyeSize, height: (eyeHeight / 2 + 1) * settings.eyeSize * settings.eyeHeight }
        : { width: 0, height: 0 },
    ear: layout.ear ?? NO_EAR,
    markingPaint: markingPaint(character, markingColor()),
    blush: unit(hasPatch || tone.l > 0.76 ? oklchRgb(0.72, 0.15, 12) : oklchRgb(0.79, 0.115, 10)),
  };
  return { ...figure, ...fitted(figure, reach) };

  function markingColor(): PatchColor {
    if (hasDarkMarkings) return "dark";
    if (markings === "belly") return character.patchColor === "tint" ? "pale" : character.patchColor;
    return markings ? "tint" : character.patchColor;
  }

  function eyeColorOf() {
    if (finish === "outline") return oklch(Math.min(0.66, tone.l - 0.06), tone.c, tone.h);
    if ((hasPatch && character.patchColor === "dark") || (markings === "panda" && hasDarkMarkings)) return "#ffffff";
    const isOnPale = hasPatch || settings.twoTone * solid.middle * 2 > FLOOR - layout.eyes.y - settings.eyeLevel - 20;
    const hasPaleEyes = hexToOklch(character.eyeColor).l > 0.6;
    return hasPaleEyes && isOnPale ? oklch(0.27, Math.min(0.08, tone.c), tone.h) : character.eyeColor;
  }
}

export function rotationOf(yaw: number, pitch: number, tilt: number) {
  const cosYaw = Math.cos(yaw), sinYaw = Math.sin(yaw);
  const cosPitch = Math.cos(pitch), sinPitch = Math.sin(pitch);
  const cosTilt = Math.cos(tilt), sinTilt = Math.sin(tilt);
  const row = [sinYaw * sinPitch, cosPitch, -cosYaw * sinPitch] as const;
  return [
    cosYaw * cosTilt + row[0] * sinTilt, row[1] * sinTilt, sinYaw * cosTilt + row[2] * sinTilt,
    row[0] * cosTilt - cosYaw * sinTilt, row[1] * cosTilt, row[2] * cosTilt - sinYaw * sinTilt,
    -sinYaw * cosPitch, sinPitch, cosYaw * cosPitch,
  ];
}

function placeEyes(character: Character, pose: Pose, settings: Settings, layout: Layout, eyeLevel: number, isLow: boolean): Figure["eyes"] {
  const eyeSpacing = settings.eyeSpacing * (isLow ? 1.2 : 1);
  const eyeSize = settings.eyeSize * (isLow ? 0.88 : 1);
  const { width, height } = temperaments[character.temperament].eyes;
  const { x, spacing, exactGap, range } = layout.eyes;
  const gapAt = (scale: number) =>
    Math.max(exactGap ?? character.eyeGap * spacing, width * eyeSize * pose.eyeScale * scale * 1.42) * (1 + pose.joy * 0.12) * eyeSpacing;
  const reach = Math.min(1, 1 / Math.max(0.8, eyeSize)) * settings.gazeRange * range;
  const eye = (side: 1 | -1): PlacedEye => {
    const scale = eyeSize * pose.eyeScale * (1 + side * pose.uneven);
    const expression = {
      lid: side === character.side ? Math.max(pose.lid, pose.squint) : pose.lid,
      slope: pose.slope,
      joy: pose.joy,
      shut: pose.shut,
    };
    const [w, h] = [(width + 2) * scale, (height + 2) * scale * settings.eyeHeight];
    return {
      shape: cachedEyeShape(character, "shape", side, w, h, expression),
      open: cachedEyeShape(character, "open", side, w, h, { lid: 0, slope: 0, joy: pose.joy, shut: 0 }),
      x: x + pose.lookX * 7 * reach,
      y: eyeLevel + pose.lookY * 6 * reach,
      scale: 1,
    };
  };
  const [left, right] = [eye(-1), eye(1)];
  const eyesAt = (scale: number): Figure["eyes"] => [
    { ...left, x: left.x - gapAt(scale) / 2, scale },
    { ...right, x: right.x + gapAt(scale) / 2, scale },
  ];
  return keptOnBody(eyesAt, layout.shape);
}

const lastEyes = new WeakMap<Character, Map<string, { key: string; shape: EyeShape }>>();

/** An eye mostly just gets carried around, so its shape is kept until it visibly changes. */
function cachedEyeShape(character: Character, use: "shape" | "open", side: 1 | -1, width: number, height: number, expression: Expression): EyeShape {
  const slot = `${use}${side}`;
  const round = (v: number, steps: number) => Math.round(v * steps) / steps;
  const w = round(width, 20);
  const h = round(height, 20);
  const { lid, slope, joy, shut } = expression;
  const rounded = { lid: round(lid, 250), slope: round(slope, 250), joy: round(joy, 250), shut: round(shut, 250) };
  const key = [w, h, ...Object.values(rounded)].join("/");
  const eyes = lastEyes.get(character) ?? new Map();
  lastEyes.set(character, eyes);
  const last = eyes.get(slot);
  if (last?.key === key) return last.shape;
  const shape = eyeShape(w, h, side, rounded);
  eyes.set(slot, { key, shape });
  return shape;
}

function markingPaint({ color }: Character, patchColor: PatchColor): Figure["markingPaint"] {
  const { l, c, h } = hexToOklch(color);
  const paint = (lightness: number, chroma: number, hue = h) => ({
    base: unit(oklchRgb(lightness, chroma, hue)),
    shade: unit(oklchRgb(lightness - 0.1, chroma * 1.15, hue + (isWarm(h) ? -6 : 4))),
    highlight: unit(oklchRgb(Math.min(0.985, lightness + 0.05), chroma * 0.85, hue)),
  });
  const isPaleBody = l > 0.82 && patchColor !== "dark";
  if (isPaleBody) return c < 0.05 ? paint(l - 0.13, c * 1.25 + 0.01) : paint(0.98, 0.022);
  if (patchColor === "tint") return paint(clamp(l + 0.17, 0.8, 0.93), Math.min(c * 0.62, 0.12));
  if (patchColor === "cream") return paint(0.945, 0.035, 80);
  if (patchColor === "dark") return paint(Math.max(0.25, Math.min(l - 0.22, 0.4)), Math.min(c * 0.75, 0.13));
  return paint(0.965, Math.min(c * 0.12, 0.018));
}

