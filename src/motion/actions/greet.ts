import { mix } from "../../math";
import { bump, eachItsOwn, inRounds, type Action, type Round } from "./action";

/** Waves with its whole body, for want of a hand: 0 when it is done. */
const waving = (seconds: number, from: number, times: number, perSecond: number) =>
  seconds < from || seconds > from + times / perSecond ? 0 : Math.sin((seconds - from) * perSecond * Math.PI * 2);

const hello = eachItsOwn<Round>({
  curious({ seconds, side, toward }) {
    const wave = waving(seconds, 0.3, 2, 1.8);
    return { ...toward, stretch: 1.07, eyeScale: 1.16, tilt: wave * 24 * side, lean: wave * 0.5 * side };
  },
  cheerful({ seconds, side, toward }) {
    const wave = waving(seconds, 0.15, 3, 1.6);
    return { ...toward, joy: seconds < 2.1 ? 1 : 0, stretch: 1.06, tilt: wave * 27 * side, lean: wave * 1.2 * side };
  },
  dreamy({ seconds, side, toward }) {
    const wave = waving(seconds, 0.2, 1, 0.62);
    return { ...toward, y: toward.y + bump(seconds, 1.4, 2.5) * 0.8, joy: seconds > 0.5 ? 1 : 0, stretch: 1.04, tilt: wave * 14 * side, lean: wave * 1.1 * side };
  },
  sleepy({ seconds, side, toward }) {
    const wave = waving(seconds, 0.8, 1, 0.9);
    const lifted = bump(seconds, 0, 2.8);
    return { ...toward, lid: mix(0.6, 0.16, lifted), stretch: 1 + lifted * 0.05, tilt: wave * 15 * side, lean: wave * 0.8 * side };
  },
  /** One nod, upwards. */
  grumpy: ({ seconds, toward }) => ({
    ...toward,
    y: toward.y + 0.15 - bump(seconds, 0.35, 0.95) * 2,
    stretch: 1 + bump(seconds, 0.35, 0.95) * 0.08,
    slope: seconds > 0.35 ? 0.3 : 0.7,
    lid: 0.22,
  }),
  /** From behind its own shoulder. */
  shy({ seconds, side, toward }) {
    const wave = waving(seconds, 0.6, 2, 1.7);
    if (seconds < 0.4) return { x: side * 0.6, y: 0.45, turn: side * 0.7, stretch: 0.93, slope: -0.6 };
    if (seconds > 2) return { x: side * 0.6, y: 0.5, turn: side * 0.35, stretch: 0.95, slope: -0.6, joy: 1 };
    return { x: toward.x - side * 0.3, y: toward.y + 0.15, turn: side * 0.45, lean: side * 0.3 + wave * 0.7, tilt: wave * 15, slope: -0.7, eyeScale: 1.1, lid: 0 };
  },
  /** Has a good look from head to toe before it nods. */
  suspicious: ({ seconds, side, toward }) => ({
    x: toward.x,
    y: seconds < 0.6 ? 0.95 : seconds < 1.2 ? -0.9 : toward.y + bump(seconds, 1.35, 2.35) * 1.5,
    squint: seconds < 1.2 ? 0.66 : 0.4,
    lid: 0.12,
    lean: seconds < 1.2 ? -side * 0.4 : 0,
    tilt: seconds < 1.2 ? side * 5 : 0,
    stretch: seconds < 0.6 ? 0.97 : 1.05 - bump(seconds, 1.35, 2.35) * 0.09,
  }),
  /** Bows, and bows again. */
  nervous({ seconds, toward }) {
    const bow = bump(seconds, 0.2, 0.62) + bump(seconds, 0.66, 1.08) + bump(seconds, 1.3, 1.8);
    return { x: toward.x, y: toward.y + bow * 1.4, stretch: 1.03 - bow * 0.09, eyeScale: 1.12, slope: -0.4 };
  },
});

const DONE_AFTER = 2.6;

/** Looks up at whoever has arrived and says hello. As long as they stay it does so now and then. */
export const greet: Action = {
  seconds: DONE_AFTER,
  isBrief: true,
  play: inRounds(5, (moment) => {
    const { seconds, side, toward, at, nudge, eyes } = moment;
    at(0, () => nudge("stretch", 1.6));
    if (seconds < DONE_AFTER) return hello(moment);
    return { ...toward, joy: eyes.joy ?? 0, tilt: -side * 3, stretch: 1.02 };
  }),
};
