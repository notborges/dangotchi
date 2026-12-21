import type { Rgb } from "../color";
import { clamp, mix, smoothstep, type Vec3 } from "../math";
import type { Grain } from "./grain";
import type { Paints } from "./paints";

export interface FinishTraits {
  label: string;
  /** Whether a background behind it is lit, or plain like paper. */
  litBackground?: boolean;
  eyeShadow?: boolean;
  /** Its edge is frayed, over a body that is whole just underneath. */
  frayed?: boolean;
  /** How far the body shrinks inside a line drawn around it. */
  outline?: number;
  /** Its far side shows through the near one, and light passes into its shadow. */
  seeThrough?: boolean;
}

/** One spot on a body, ready to be coloured. Colours run from 0 to 1. */
export interface Surface extends Omit<Paints, "ink"> {
  normal: Vec3;
  /** 1 where it faces you, 0 at the edge. */
  rim: number;
  light: readonly [number, number];
  towardLight: number;
  darkness: number;
  brightness: number;
  /** Where it is relative to the body's middle, after turning. */
  position: Vec3;
  grain: Grain;
  shading: number;
  texture: number;
  isMarked: boolean;
  marking: number;
  isFarSide: boolean;
  filled: number;
}

/** How the PNG renderer draws a finish. Must match its GLSL. */
export interface FinishShader {
  color(surface: Surface): Rgb;
  opacity?(surface: Surface): number;
  edge?(rim: number, grain: Grain, texture: number): number;
  marking?(outside: number, grain: Grain, texture: number): number;
}

/** How the graphics card draws a finish: statements that set `color`, and expressions for the rest. */
export interface FinishGlsl {
  color: string;
  edge?: string;
  marking?: string;
}

export const WHITE: Rgb = [1, 1, 1];
export const blend = (from: Rgb, to: Rgb, amount: number): Rgb => [
  mix(from[0], to[0], amount),
  mix(from[1], to[1], amount),
  mix(from[2], to[2], amount),
];

export const softMarking = (outside: number) => smoothstep(0.035, -0.035, outside);
export const softMarkingGlsl = "ease(.035, -.035, outside)";
export const crispMarking = (outside: number) => clamp(0.5 - outside / 0.006, 0, 1);
export const crispMarkingGlsl = "clamp(.5 - outside / clamp(fwidth(outside), .004, .06), 0., 1.)";
