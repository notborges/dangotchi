import type { Character } from "../character/character";
import type { Temperament } from "../character/temperaments";
import type { Wish } from "./pose";

/** Where a behaviour has got to, and what it can do besides asking for a pose. */
export interface Moment {
  progress: number;
  seconds: number;
  side: 1 | -1;
  aimX: number;
  aimY: number;
  character: Character;
  temperament: Temperament;
  /** Runs `action` the first time `when` is true. Numbered in the order they happen. */
  once(index: number, when: boolean, action: () => void): void;
  jump(power: number): void;
  twirl(direction: number): void;
  squash(speed: number): void;
}

export type Behaviour = (moment: Moment) => Wish;
