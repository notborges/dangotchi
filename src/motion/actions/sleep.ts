import { clamp, mix, smoothstep } from "../../math";
import type { Wish } from "../pose";
import { bump, withManners, type Action, type ActionMoment } from "./action";

const SECONDS_TO_NOD_OFF = 3;
const ASLEEP_FROM = 0.8;

interface Sleeper extends ActionMoment {
  /** From 0, wide awake, to 1. */
  depth: number;
}

/** A slow breath, from -1 to 1. */
const breath = (seconds: number, every: number) => Math.sin((seconds / every) * Math.PI * 2);

const sink = withManners<Sleeper>(
  ({ side, eyes, depth }) => ({
    x: side * 0.3 * depth,
    y: depth * 0.6,
    lid: mix(eyes.lid, 0.85, Math.min(1, depth * 1.3)),
    shut: depth > ASLEEP_FROM ? 1 : 0,
    stretch: 1 - depth * 0.08,
    tilt: side * depth * 8,
    lean: side * depth * 0.35,
    joy: 0,
    squint: 0,
  }),
  {
    /** Catches itself once, halfway. */
    curious: ({ depth, side }) => (depth > 0.5 && depth < 0.64 ? { x: 0, y: -0.1, lid: 0.05, stretch: 1.03, tilt: -side * 3 } : {}),
    cheerful: ({ depth, side, seconds }) => ({ tilt: side * depth * (5 + breath(seconds, 5) * 6), lean: breath(seconds, 5) * side * depth * 0.6 }),
    dreamy: ({ depth, side, seconds }) => ({ y: 0.6 * depth - 0.9 * smoothstep(0.6, 1, depth), lean: (0.5 + breath(seconds, 7) * 0.5) * depth * side }),
    /** Flops over and is gone. */
    sleepy: ({ depth, side, seconds }) => ({ y: depth, stretch: 1 - depth * 0.12 + breath(seconds, 4.6) * 0.035 * depth, tilt: side * depth * 15, lean: side * depth * 0.7 }),
    /** Bolt upright, and it snores. */
    grumpy: ({ depth, seconds }) => ({ x: 0, y: depth * 0.45, tilt: 0, lean: 0, slope: 0.7 - depth * 0.5, stretch: 1 - depth * 0.03 + breath(seconds, 3.4) * 0.05 * depth }),
    shy: ({ depth, side }) => ({ x: side * 0.7 * depth, y: depth * 0.9, turn: side * 0.35 * depth, stretch: 1 - depth * 0.13, tilt: side * depth * 5 }),
    /** Twitches, whatever it is dreaming of. */
    nervous: ({ depth, side, seconds }) => ({ stretch: 1 - depth * 0.1, lean: side * depth * 0.3 + Math.sin(seconds * 47) * 0.3 * depth * bump(seconds % 5.3, 4.2, 4.8) }),
    /** Never quite trusts it. */
    suspicious: ({ depth, seconds, side }) => {
      const isChecking = depth === 1 && seconds % 7.4 > 6.2;
      return isChecking ? { x: seconds % 7.4 < 6.8 ? side * 0.8 : -side * 0.8, y: 0.35, shut: 0, lid: 0.5, squint: 0.6 } : { tilt: side * depth * 4, y: depth * 0.45 };
    },
  },
);

/** Sinks down as the depth goes from 0, wide awake, to 1. */
export function nodOff(moment: ActionMoment, depth: number): Wish {
  const isAsleep = depth > ASLEEP_FROM;
  return { ...sink({ ...moment, depth }), isAsleep, mark: isAsleep ? "snooze" : undefined };
}

export const sleep: Action = {
  seconds: 8,
  play: (moment) => nodOff(moment, clamp((moment.seconds * (moment.temperament === "sleepy" ? 1.7 : 1)) / SECONDS_TO_NOD_OFF, 0, 1)),
};

/** What it does when it was asleep and no longer has to be. */
export const wake: Action = {
  seconds: 1.8,
  isBrief: true,
  play: withManners(
    ({ seconds, side }) => {
      if (seconds < 0.75) return { y: -0.5, shut: seconds < 0.5 ? 1 : 0, stretch: 1 + bump(seconds, 0, 1) * 0.12, tilt: -side * 4, joy: 0 };
      return { x: seconds < 1.3 ? -side * 0.6 : 0, y: 0, lid: 0, eyeScale: 1.08 };
    },
    {
      nervous: ({ seconds, side, at, jump }) => {
        at(0, () => jump(170));
        return { x: seconds < 0.5 ? 0 : seconds < 1 ? side : -side, y: -0.1, shut: 0, eyeScale: 1.22, stretch: 1 };
      },
      sleepy: ({ seconds }) => (seconds < 1.1 ? {} : { x: 0, lid: 0.45, eyeScale: 1 }),
    },
  ),
};
