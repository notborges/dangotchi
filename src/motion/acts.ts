import type { Temperament, TemperamentName } from "../character/temperaments";
import { mix, random } from "../math";
import type { Moment } from "./moment";
import type { Wish } from "./pose";

export type ActName =
  | "look" | "glance" | "tilt" | "doze" | "yawn" | "huff" | "bounce" | "shiver"
  | "sway" | "think" | "squint" | "peek" | "doubletake" | "stretch" | "twirl" | "away" | "meet";

/** Things it does by itself. How long they take depends on chance, and on how quick this one is. */
interface ActMoment extends Moment {
  progress: number;
  duration: number;
  aimX: number;
  aimY: number;
  temperament: Temperament;
  temperamentName: TemperamentName;
}

interface Act {
  duration: number | readonly [min: number, max: number];
  play(moment: ActMoment): Wish;
}

const swell = (progress: number) => Math.sin(Math.PI * progress);

export const acts: Record<ActName, Act> = {
  look: { duration: [0.8, 2.4], play: ({ aimX, aimY }) => ({ x: aimX, y: aimY, lean: aimX * 0.5, joy: 0 }) },

  glance: {
    duration: [0.9, 1.6],
    play({ progress, side, aimY }) {
      if (progress < 0.42) return { x: side, y: aimY * 0.4 };
      if (progress < 0.6) return { x: 0, y: 0 };
      return { x: -side * 0.8, y: aimY * 0.3 };
    },
  },

  tilt: {
    duration: [1.4, 2.4],
    play: ({ side }) => ({ x: side * 0.45, y: -0.45, tilt: side * 11, uneven: side * 0.08, eyeScale: 1.1, lid: 0, joy: 0 }),
  },

  doze: {
    duration: [4.5, 7],
    play({ progress, side, aimX, temperament, duration, at, jump }) {
      if (progress < 0.82) {
        const depth = progress / 0.82;
        return {
          x: aimX * 0.3,
          y: 0.3 + depth * 0.7,
          lid: mix(temperament.eyes.lid, 1, Math.min(1, depth * 1.25)),
          shut: depth > 0.72 ? 1 : 0,
          stretch: 1 - depth * 0.09,
          tilt: side * depth * 9,
          lean: side * depth * 0.4,
        };
      }
      at(duration * 0.82, () => jump(150));
      return { x: progress < 0.9 ? 0 : side, y: -0.1, lid: 0, eyeScale: 1.15, stretch: 1.05, shut: 0 };
    },
  },

  yawn: {
    duration: 2.4,
    play({ progress, side }) {
      if (progress < 0.65) return { y: -0.7, stretch: 1 + swell(progress) * 0.09, shut: 1, joy: 0, slope: -0.2, tilt: side * 5 };
      return { y: 0.2, lid: 0.62, stretch: 0.96 };
    },
  },

  huff: {
    duration: 2.4,
    play({ progress, duration, side, at, nudge }) {
      if (progress < 0.4) return { x: side * 0.4, y: -0.2, stretch: 1.09, slope: 0.95, lid: 0.3 };
      at(duration * 0.4, () => nudge("stretch", -3.4));
      return { x: side, y: 0.1, lean: side * 0.8, stretch: 0.95, slope: 0.9, lid: 0.42 };
    },
  },

  bounce: {
    duration: 1.9,
    play({ seconds, at, jump }) {
      for (const i of [0, 1, 2]) at(0.12 + i * 0.48, () => jump(215));
      return { x: Math.sin(seconds * 6) * 0.3, y: -0.3, joy: 1, tilt: Math.sin(seconds * 6.5) * 5 };
    },
  },

  shiver: {
    duration: 1.1,
    play: ({ seconds }) => ({
      x: Math.sin(seconds * 47) * 0.12,
      y: 0.15,
      lean: Math.sin(seconds * 52) * 0.5,
      eyeScale: 0.86,
      stretch: 0.95,
      slope: -0.5,
    }),
  },

  sway: {
    duration: [3, 5],
    play({ seconds }) {
      const wave = Math.sin(seconds * 2.1);
      return { x: wave * 0.5, y: -0.15, lean: wave * 0.9, tilt: wave * 6, joy: 1 };
    },
  },

  think: { duration: [2, 3.4], play: ({ side }) => ({ x: side * 0.75, y: -0.95, tilt: side * -5, lid: 0.1, uneven: side * 0.06 }) },

  squint: {
    duration: [2, 3.6],
    play({ progress, side, temperament }) {
      const across = Math.sin((progress * 2 - 1) * 1.5) * side;
      const scan = { x: across, y: 0, lean: across * 0.4 };
      return temperament.eyes.squint ? { ...scan, lid: 0.12, squint: 0.62 } : { ...scan, lid: 0.55, slope: 0.35, uneven: side * 0.07 };
    },
  },

  peek: {
    duration: [2.8, 4],
    play({ progress, side }) {
      if (progress < 0.45) return { x: side, y: 0.65, lean: side * 0.8, stretch: 0.92, slope: -0.8, lid: 0.25 };
      if (progress < 0.8) return { x: -side * 0.55, y: -0.15, lean: side * 0.5, stretch: 0.96, lid: 0.02, eyeScale: 1.08 };
      return { x: side, y: 0.6, lean: side * 0.9, stretch: 0.92, shut: progress < 0.86 ? 1 : 0 };
    },
  },

  doubletake: {
    duration: 1.9,
    play({ progress, duration, side, at, jump }) {
      if (progress < 0.3) return { x: side * 0.9, y: 0 };
      if (progress < 0.48) return { x: -side * 0.3, y: 0.1 };
      at(duration * 0.48, () => jump(130));
      return { x: side, y: -0.1, eyeScale: 1.16, lid: 0, lean: -side * 0.35, slope: -0.1 };
    },
  },

  stretch: {
    duration: 2,
    play: ({ progress }) => ({
      y: -0.8,
      stretch: 1 + swell(progress) * 0.11,
      tilt: Math.sin(progress * 6.3) * 6,
      shut: progress < 0.6 ? 1 : 0,
    }),
  },

  twirl: {
    duration: 1.9,
    play({ progress, side, at, jump, twirl }) {
      at(0.05, () => {
        jump(235);
        twirl(side);
      });
      return { y: -0.2, joy: 1, stretch: progress > 0.8 ? 0.97 : 1 };
    },
  },

  away: {
    duration: [2.6, 4],
    play({ progress, side }) {
      if (progress < 0.62) return { x: 0, y: 0.2, turn: side * 2.7, stretch: 0.97 };
      if (progress < 0.8) return { x: -side * 0.7, y: 0, turn: side * 1.15 };
      return { x: 0, y: 0 };
    },
  },

  /** Someone next door looked over, from the direction it is aimed at. */
  meet: {
    duration: [1.3, 2.4],
    play({ progress, duration, aimX: x, aimY: y, temperament, temperamentName, at, jump }) {
      switch (temperamentName) {
        case "shy":
          return progress < 0.35 ? { x, y } : { x: -x, y: 0.6, lean: -x * 0.7, stretch: 0.9 };
        case "grumpy":
          return progress < 0.45 ? { x, y, lid: 0.35, slope: 1 } : { x: -x, y: 0, lid: 0.45, slope: 0.9, lean: -x * 0.6 };
        case "suspicious":
          return { x, y, lid: 0.3, squint: 0.62, lean: -x * 0.4 };
        case "cheerful":
          at(duration * 0.2, () => jump(180));
          return { x, y, joy: 1, lean: x * 0.6 };
        case "nervous":
          return { x, y, eyeScale: 1.2, lean: -x * 0.6 };
        default:
          return { x, y, lean: x * 0.45, tilt: x * 5, joy: temperament.eyes.joy ?? 0 };
      }
    },
  },
};

export function pickAct(weights: Partial<Record<ActName, number>>): ActName {
  const options = Object.entries(weights) as [ActName, number][];
  let remaining = Math.random() * options.reduce((sum, [, weight]) => sum + weight, 0);
  const [name] = options.find(([, weight]) => (remaining -= weight) < 0) ?? options[0]!;
  return name;
}

export function durationOf(name: ActName) {
  const { duration } = acts[name];
  return typeof duration === "number" ? duration : random(...duration);
}
