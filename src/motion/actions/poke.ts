import type { Wish } from "../pose";
import { bump, eachItsOwn, inRounds, isBetween, ringing, type Action, type Round } from "./action";

const PRESSED_UNTIL = 0.15;
const SURPRISED_UNTIL = 0.95;

/** Once it knows who it was. The seconds count from there, and `side` is where the finger came from. */
const reply = eachItsOwn<Round>({
  curious: ({ seconds, side, toward }) => ({
    ...toward,
    y: toward.y - 0.1,
    tilt: side * (seconds < 0.75 ? 12 : -9),
    lean: side * 0.3,
    stretch: 1.05,
    eyeScale: 1.14,
    joy: 0,
  }),
  cheerful: ({ seconds, toward }) => ({
    ...toward,
    joy: seconds < 1.2 ? 1 : 0,
    stretch: 1 + Math.sin(seconds * 21) * 0.09 * bump(seconds, -0.4, 1.4),
    tilt: Math.sin(seconds * 10.5) * 15 * bump(seconds, -0.4, 1.4),
  }),
  dreamy: ({ seconds, side }) => ({
    x: side * -0.35,
    y: -0.35,
    shut: isBetween(seconds, 0.1, 0.8) ? 1 : 0,
    joy: seconds < 0.8 ? 0 : 1,
    lean: Math.sin(seconds * 3.4) * -side * 0.9,
    tilt: Math.sin(seconds * 3.4) * -side * 12,
  }),
  sleepy: ({ seconds, side, toward }) => ({
    x: toward.x,
    y: toward.y + 0.35 * Math.min(1, seconds),
    lid: Math.min(0.72, 0.3 + seconds * 0.5),
    uneven: side * 0.1,
    tilt: side * 7 * Math.min(1, seconds),
    stretch: 0.96,
  }),
  grumpy: ({ seconds, side, toward }) =>
    seconds < 0.75
      ? { ...toward, slope: 1.25, lid: 0.34, stretch: 1.06, eyeScale: 1.04, lean: Math.sin(seconds * 40) * 0.12 }
      : { x: -side * 0.9, y: -0.15, turn: -side * 0.7, slope: 1, lid: 0.48, stretch: 0.97 },
  /** Makes itself small and has a careful peek. */
  shy: ({ seconds, side, toward }) =>
    seconds < 0.75
      ? { x: 0, y: 0.8, shut: 1, stretch: 0.87, lean: Math.sin(seconds * 40) * 0.12 }
      : { x: toward.x + side * 0.15, y: toward.y - 0.15, tilt: side * 8, stretch: 0.92, slope: -0.8, eyeScale: 1.08 },
  suspicious: ({ seconds, side, toward }) => ({
    ...toward,
    squint: 0.68,
    lid: 0.26,
    slope: 0.3,
    lean: seconds < 0.7 ? -side * 0.6 : side * 0.5,
    tilt: seconds < 0.7 ? 0 : side * 6,
    turn: seconds < 0.7 ? -side * 0.3 : 0,
  }),
  nervous: ({ seconds, side }) => ({
    x: seconds < 0.4 ? side : seconds < 0.75 ? -side * 0.9 : side * 0.3,
    y: 0.1,
    lean: Math.sin(seconds * 52) * 0.4 * Math.max(0, 1 - seconds * 0.8) - side * 0.3,
    stretch: 0.92,
    slope: -0.7,
    eyeScale: 1.12,
  }),
});

const surprise = ({ seconds, side, toward }: Round): Wish => ({
  ...toward,
  lean: -side * 0.25,
  stretch: 1 - ringing(seconds - 0.05, 2.7, 2.6) * 0.12,
  eyeScale: 1.3,
  lid: 0,
  slope: -0.1,
  joy: 0,
  squint: 0,
  mark: "exclamation",
});

/** Gives way like something soft, jumps out of its skin without leaving the floor, and looks who did it. */
export const poke: Action = {
  seconds: 2.5,
  isBrief: true,
  play: inRounds(2.9, (moment) => {
    const { seconds, at, nudge, toward } = moment;
    const side = moment.round % 2 === 0 ? moment.side : (-moment.side as 1 | -1);
    at(0, () => {
      nudge("stretch", -5);
      nudge("nod", -3.4);
      nudge("lean", -side * 7);
      nudge("tilt", side * 60);
    });
    if (seconds < PRESSED_UNTIL) return { ...toward, shut: 1, joy: 0, squint: 0, eyeScale: 0.85 };
    const wobble = -side * ringing(seconds, 2.4, 2) * 0.75;
    if (seconds < SURPRISED_UNTIL) return { ...surprise({ ...moment, side }), wobble };
    return { ...reply({ ...moment, side, seconds: seconds - SURPRISED_UNTIL }), wobble };
  }),
};
