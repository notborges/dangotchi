import type { ActName } from "../motion/acts";

export interface Temperament {
  weight: number;
  eyes: { width: number; height: number; lid: number; slope: number; joy?: number; squint?: number };
  secondsBetweenActs: number;
  pace: number;
  acts: Partial<Record<ActName, number>>;
}

export const temperaments = {
  curious: {
    weight: 5,
    eyes: { width: 19, height: 38, lid: 0, slope: 0 },
    secondsBetweenActs: 0.7,
    pace: 1.15,
    acts: { look: 5, glance: 2, tilt: 4, think: 1, doubletake: 2, twirl: 1 },
  },
  sleepy: {
    weight: 2,
    eyes: { width: 25, height: 30, lid: 0.5, slope: 0 },
    secondsBetweenActs: 1.6,
    pace: 0.6,
    acts: { doze: 6, yawn: 3, look: 2, stretch: 1 },
  },
  grumpy: {
    weight: 2,
    eyes: { width: 19, height: 32, lid: 0.16, slope: 0.7 },
    secondsBetweenActs: 1.6,
    pace: 0.9,
    acts: { huff: 5, squint: 3, look: 2, glance: 2, away: 2 },
  },
  shy: {
    weight: 4,
    eyes: { width: 18, height: 32, lid: 0.08, slope: -0.6 },
    secondsBetweenActs: 0.9,
    pace: 0.95,
    acts: { peek: 6, glance: 4, look: 1, sway: 1, away: 1 },
  },
  cheerful: {
    weight: 5,
    eyes: { width: 19, height: 34, lid: 0, slope: 0, joy: 1 },
    secondsBetweenActs: 0.8,
    pace: 1.1,
    acts: { bounce: 4, sway: 4, tilt: 2, look: 3, twirl: 3 },
  },
  suspicious: {
    weight: 2,
    eyes: { width: 22, height: 34, lid: 0.04, slope: 0, squint: 0.52 },
    secondsBetweenActs: 1.1,
    pace: 0.7,
    acts: { squint: 6, glance: 4, doubletake: 2 },
  },
  nervous: {
    weight: 3,
    eyes: { width: 21, height: 25, lid: 0, slope: -0.12 },
    secondsBetweenActs: 0.4,
    pace: 1.6,
    acts: { glance: 6, shiver: 4, doubletake: 3, look: 2 },
  },
  dreamy: {
    weight: 4,
    eyes: { width: 17, height: 42, lid: 0, slope: 0 },
    secondsBetweenActs: 1.4,
    pace: 0.6,
    acts: { think: 4, sway: 5, look: 2, yawn: 1, twirl: 1 },
  },
} satisfies Record<string, Temperament>;

export type TemperamentName = keyof typeof temperaments;
