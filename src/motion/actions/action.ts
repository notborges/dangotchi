import type { Temperament, TemperamentName } from "../../character/temperaments";
import { clamp } from "../../math";
import type { Direction, Moment } from "../moment";
import type { Wish } from "../pose";

export interface ActionMoment extends Moment {
  temperament: TemperamentName;
  /** How its eyes are at rest. */
  eyes: Temperament["eyes"];
  /** Where whoever it is dealing with is. */
  toward: Direction;
}

export type Play<M extends ActionMoment = ActionMoment> = (moment: M) => Wish;

export interface Action {
  /** How long it lasts when it is done once. */
  seconds: number;
  /** Something quick that happens again when it is asked for again, and that a lasting one waits for. */
  isBrief?: boolean;
  /** Has to go on forever: it is never told when it ends. */
  play: Play;
}

export const eachItsOwn =
  <M extends ActionMoment>(plays: Record<TemperamentName, Play<M>>): Play<M> =>
  (moment) => plays[moment.temperament](moment);

/** The usual way of doing it, with whatever this temperament does differently on top. */
export const withManners =
  <M extends ActionMoment>(usual: Play<M>, manners: Partial<Record<TemperamentName, Play<M>>>): Play<M> =>
  (moment) => ({ ...usual(moment), ...manners[moment.temperament]?.(moment) });

export interface Round extends ActionMoment {
  round: number;
  /** 0 to 1, different every round. */
  luck: number;
}

const UNEVENNESS = 0.3;
const luckOf = (round: number) => Math.abs(Math.sin(round * 127.1 + 311.7) * 43758.5453) % 1;

/** Does it again and again, never quite evenly. Everything in the moment counts from the start of the round. */
export const inRounds =
  (every: number, play: Play<Round>): Play =>
  (moment) => {
    const startOf = (round: number) => (round <= 0 ? 0 : (round + (luckOf(round) - 0.5) * UNEVENNESS) * every);
    let round = Math.floor(moment.seconds / every);
    if (moment.seconds >= startOf(round + 1)) round++;
    else if (moment.seconds < startOf(round)) round--;
    const start = startOf(round);
    return play({
      ...moment,
      round,
      luck: luckOf(round + 0.5),
      seconds: moment.seconds - start,
      at: (seconds, action) => moment.at(start + seconds, action),
    });
  };

/** Up from 0 to 1 and back again between two times. */
export const bump = (seconds: number, from: number, to: number) => Math.sin(Math.PI * clamp((seconds - from) / (to - from), 0, 1)) ** 2;

/** Swings that start at once and die down, from 1 to -1. */
export const ringing = (seconds: number, perSecond: number, fade: number) =>
  seconds < 0 ? 0 : Math.sin(seconds * perSecond * Math.PI * 2) * Math.exp(-seconds * fade);

export const isBetween = (seconds: number, from: number, to: number) => seconds >= from && seconds < to;

