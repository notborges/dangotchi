import type { Character } from "../character/character";
import { temperaments, type Temperament } from "../character/temperaments";
import type { MarkMoment, MarkName } from "../marks/mark";
import { bodies } from "../bodies/catalog";
import { HOVER_HEIGHT } from "./gaits/float";

/** One visible moment. Angles are in radians, except tilt, which is in degrees. */
export interface Pose {
  lookX: number;
  lookY: number;
  yaw: number;
  pitch: number;
  tilt: number;
  lean: number;
  wobble: number;
  stretch: number;
  height: number;
  drift: number;
  /** How ears, antennas and hems bend: sideways and to the front. */
  loose: { left: Bend; right: Bend };
  ripple: { phase: number; amount: number; flap: number };
  eyeScale: number;
  uneven: number;
  lid: number;
  slope: number;
  joy: number;
  squint: number;
  shut: number;
  mark: MarkMoment | null;
}
export type Bend = readonly [aside: number, front: number];

/** What a behaviour asks for. Anything left out goes back to how the temperament rests. */
export interface Wish {
  x?: number;
  y?: number;
  /** Turns the whole body further than looking alone would. */
  turn?: number;
  lean?: number;
  /** Bends it like jelly. */
  wobble?: number;
  tilt?: number;
  stretch?: number;
  eyeScale?: number;
  uneven?: number;
  lid?: number;
  slope?: number;
  joy?: number;
  squint?: number;
  shut?: number;
  /** Shown over its head for as long as it is asked for. */
  mark?: MarkName;
  /** How far it is into what it is saying, for `speechAt`. */
  speechTime?: number;
  /** Breathes slowly and deeply. */
  isAsleep?: boolean;
}

export function restingPose({ temperament, body, side }: Character): Pose {
  const { eyes }: Temperament = temperaments[temperament];
  const floats = bodies[body].gait === "float";
  return {
    lookX: side * 0.3,
    lookY: -0.12,
    yaw: side * 0.24,
    pitch: -0.06,
    tilt: 0,
    lean: side * 0.2,
    wobble: 0,
    stretch: 1,
    height: floats ? HOVER_HEIGHT : 0,
    drift: 0,
    loose: { left: [0, 0], right: [0, 0] },
    ripple: { phase: 0.6, amount: floats ? 3.2 : 0, flap: 0 },
    eyeScale: 1,
    uneven: 0,
    lid: eyes.lid,
    slope: eyes.slope,
    joy: eyes.joy ?? 0,
    squint: eyes.squint ?? 0,
    shut: 0,
    mark: null,
  };
}
