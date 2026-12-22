import { bump, inRounds, isBetween, withManners, type Action, type Round } from "./action";

const LIFTS_AT = 1.4;
const first = (seconds: number) => bump(seconds, LIFTS_AT, LIFTS_AT + 0.45);
const second = (seconds: number) => bump(seconds, LIFTS_AT + 0.55, LIFTS_AT + 1);
/** "Well?" Up on its toes and back, twice. */
const lift = (seconds: number) => first(seconds) + second(seconds) * 0.8;

/** Looks at you, then down at what it is about, then at you again. "Well?" */
export const asking: Action = {
  seconds: 4.8,
  play: inRounds(
    3.7,
    withManners<Round>(
      ({ seconds, side, toward, round, at, nudge }) => {
        at(0, () => nudge("stretch", 1.8));
        const to = round % 2 === 0 ? side : -side;
        const isPointing = isBetween(seconds, 0.6, 1.1);
        const up = lift(seconds);
        return {
          x: isPointing ? to * 0.85 : toward.x,
          y: isPointing ? 0.65 : toward.y - 0.2 - up * 0.5,
          tilt: isPointing ? to * 5 : (second(seconds) - first(seconds)) * to * 22,
          lean: isPointing ? to * 0.4 : 0,
          stretch: 1.05 + up * 0.07,
          eyeScale: 1.12 + up * 0.18,
          lid: 0,
          joy: 0,
          mark: "question",
        };
      },
      {
        sleepy: ({ seconds }) => ({ lid: 0.36 - lift(seconds) * 0.3, stretch: 1 + lift(seconds * 0.9) * 0.07 }),
        grumpy: ({ seconds }) => ({ slope: 0.7 - lift(seconds) * 0.7, lid: 0.2 - lift(seconds) * 0.2, eyeScale: 1 + lift(seconds) * 0.12 }),
        shy: ({ seconds, side }) => ({ slope: -0.8, lean: -side * 0.35, stretch: 0.96 + lift(seconds) * 0.07 }),
        cheerful: ({ seconds }) => ({ joy: isBetween(seconds, LIFTS_AT + 1, 3.1) ? 1 : 0 }),
        suspicious: ({ seconds }) => ({ squint: 0.55 - lift(seconds) * 0.4, lid: 0.06 }),
        nervous: ({ seconds }) => ({ slope: -0.5, lean: Math.sin(seconds * 46) * 0.14, stretch: 1.02 + (lift(seconds) + lift(seconds - 1.2)) * 0.08 }),
        dreamy: ({ seconds }) => ({ lean: Math.sin(seconds * 1.8) * 0.5, stretch: 1.03 + bump(seconds, LIFTS_AT, LIFTS_AT + 1.2) * 0.09 }),
      },
    ),
  ),
};
