import { bump, inRounds, withManners, type Action, type Round } from "./action";

/** Two nods, once every round. */
const nod = (seconds: number) => bump(seconds, 1.3, 1.72) + bump(seconds, 1.72, 2.14) * 0.8;

export const listening: Action = {
  seconds: 5,
  play: inRounds(
    3,
    withManners<Round>(
      ({ seconds, side, toward, round }) => ({
        x: toward.x,
        y: toward.y + nod(seconds) * 1.3,
        stretch: 1.02 - nod(seconds) * 0.05,
        tilt: (round % 3 === 2 ? -side : side) * 11,
        lean: toward.x * 0.3 + side * 0.25,
        eyeScale: 1.12,
        lid: 0,
        joy: 0,
      }),
      {
        sleepy: ({ seconds, side }) => ({ lid: 0.34 + Math.sin(seconds * 1.6) * 0.16, eyeScale: 1, tilt: side * 8 }),
        grumpy: ({ side }) => ({ lid: 0.2, slope: 0.5, eyeScale: 1, tilt: -side * 6, lean: 0 }),
        shy: ({ seconds, side, toward }) => ({ x: toward.x * 0.6 + side * 0.2, y: toward.y + 0.25 + nod(seconds) * 0.6, lean: -side * 0.3 }),
        cheerful: ({ seconds }) => ({ joy: nod(seconds) > 0.15 ? 1 : 0 }),
        suspicious: ({ side }) => ({ squint: 0.55, lid: 0.08, eyeScale: 1, turn: side * 0.3 }),
        nervous: ({ seconds, toward }) => ({ y: toward.y + (nod(seconds) + nod(seconds + 0.95) + nod(seconds - 0.7)) * 0.7, eyeScale: 1.16 }),
        dreamy: ({ seconds, side }) => ({ tilt: side * 11 + Math.sin(seconds * 2) * 3, lean: Math.sin(seconds * 2) * 0.35 }),
      },
    ),
  ),
};
