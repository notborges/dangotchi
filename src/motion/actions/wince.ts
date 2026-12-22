import { bump, eachItsOwn, inRounds, isBetween, type Action, type Round } from "./action";

const FLINCH_SECONDS = 0.38;

/** What is left of it after the flinch. All of them stay low, for as long as it hurts. */
const suffer = eachItsOwn<Round>({
  curious: ({ seconds, side }) => ({
    x: -side * 0.45 + Math.sin(seconds * 11) * 0.35 * bump(seconds, 0.3, 1.5),
    y: 0.7,
    slope: -0.95,
    lid: 0.25,
    uneven: side * 0.08,
    stretch: 0.91,
    tilt: -side * 6,
    lean: -side * 0.35,
  }),
  cheerful: ({ seconds, side }) =>
    seconds < 1.15
      ? { x: -side * 0.3, y: 0.8, slope: -1, lid: 0.3, stretch: 0.88, lean: -side * 0.3 }
      : { x: 0, y: 0.05, slope: -0.8, lid: 0.12, stretch: 0.95, tilt: side * 7 },
  dreamy: ({ seconds, side }) => ({
    x: side * 0.35,
    y: 0.4 + Math.min(0.55, seconds * 0.5),
    slope: -0.8,
    lid: Math.min(0.5, 0.15 + seconds * 0.25),
    stretch: 1 - Math.min(0.13, seconds * 0.11),
    tilt: side * Math.min(12, seconds * 9),
    lean: side * 0.5,
  }),
  sleepy: ({ seconds }) => ({
    x: Math.sin(seconds * 5) * 0.6 * bump(seconds, -0.2, 2),
    y: 0.75,
    slope: -0.6,
    lid: 0.55,
    stretch: 0.89,
  }),
  grumpy: ({ seconds, side }) => ({
    x: Math.sin(seconds * 12) * 0.8 * bump(seconds, -0.3, 1.2) - side * 0.5 * Math.min(1, seconds),
    y: 0.5,
    slope: 1.25,
    lid: 0.38,
    stretch: 0.9,
    lean: -side * 0.3,
  }),
  shy: ({ seconds, side, round }) =>
    seconds < (round === 0 ? 1.45 : 2.2)
      ? { x: 0, y: 0.6, turn: -side * 2.5, stretch: 0.9, tilt: -side * 4 }
      : { x: side * 0.5, y: 0.4, turn: -side * 0.8, slope: -1, lid: 0.12, stretch: 0.92 },
  suspicious: ({ seconds, side }) => ({
    x: seconds < 1 ? -side * 0.9 : side * 0.7,
    y: 0.4,
    squint: 0.66,
    slope: -0.35,
    lid: 0.32,
    stretch: 0.9,
    lean: -side * 0.6,
  }),
  nervous: ({ seconds, side }) => ({
    x: Math.sin(seconds * 10) > 0 ? side * 0.7 : -side * 0.7,
    y: 0.5,
    slope: -1,
    eyeScale: 1.1,
    stretch: 0.88,
    lean: Math.sin(seconds * 50) * 0.35,
  }),
});

export const wince: Action = {
  seconds: 2.7,
  isBrief: true,
  play: inRounds(3.6, (moment) => {
    const { seconds, side, at, nudge } = moment;
    at(0, () => nudge("stretch", 3.2));
    if (isBetween(seconds, 0, FLINCH_SECONDS)) {
      return { x: -side * 0.5, y: 0.6, shut: 1, joy: 0, squint: 0, stretch: 0.84, lean: -side * 0.9, tilt: -side * 8, mark: "sweat" };
    }
    return { joy: 0, ...suffer({ ...moment, seconds: seconds - FLINCH_SECONDS }), mark: "sweat" };
  }),
};
