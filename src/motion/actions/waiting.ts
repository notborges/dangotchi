import { clamp } from "../../math";
import { bump, inRounds, withManners, type Action, type Round } from "./action";
import { nodOff } from "./sleep";

const DOZES_AFTER = 7;
const SECONDS_TO_DOZE = 4.5;

/** Looks around for something to happen, rocks from side to side and heaves a sigh. */
const getBored = inRounds(
  4,
  withManners<Round>(
    ({ seconds, side, round }) => {
      const to = round % 2 === 0 ? side : -side;
      const breath = bump(seconds, 2.2, 3.1);
      const sigh = bump(seconds, 2.9, 4.1);
      return {
        x: seconds < 0.9 ? to * 0.9 : seconds < 1.7 ? -to * 0.9 : -to * 0.2,
        y: seconds < 1.7 ? 0 : -breath * 0.7 + sigh * 0.6,
        tilt: Math.sin(seconds * 5.2) * 6 * bump(seconds, -0.6, 2.2),
        lean: seconds < 1.7 ? 0 : sigh * to * 0.3,
        stretch: 1 + breath * 0.08 - sigh * 0.1,
        lid: 0.24 + sigh * 0.35,
        joy: 0,
      };
    },
    {
      grumpy: ({ seconds }) => ({ slope: 0.75, stretch: 1 + bump(seconds, 2.2, 3.1) * 0.1 - bump(seconds, 2.9, 3.6) * 0.1 }),
      nervous: ({ seconds, side }) => ({ x: Math.sin(seconds * 5) > 0 ? side * 0.8 : -side * 0.8, lid: 0.05, tilt: Math.sin(seconds * 13) * 4 }),
      shy: ({ seconds }) => ({ y: 0.3 + bump(seconds, 2.9, 4.1) * 0.3, slope: -0.5, lid: 0.15, lean: Math.sin(seconds * 5.2) * 0.5 * bump(seconds, 0.6, 3) }),
      suspicious: () => ({ squint: 0.5 }),
      dreamy: ({ seconds, side }) => ({ x: Math.sin(seconds * 1.6) * side * 0.8, y: -0.5 + bump(seconds, 2.9, 4.1) * 0.9, lid: 0.12 }),
      sleepy: ({ seconds }) => ({ lid: 0.5 + bump(seconds, 2.9, 4.1) * 0.2 }),
    },
  ),
);

/** Gets bored, and in the end falls asleep. */
export const waiting: Action = {
  seconds: 5.2,
  play(moment) {
    const drowsiness = clamp((moment.seconds * (moment.temperament === "sleepy" ? 1.8 : 1) - DOZES_AFTER) / SECONDS_TO_DOZE, 0, 1);
    return drowsiness > 0 ? nodOff(moment, drowsiness) : getBored(moment);
  },
};
