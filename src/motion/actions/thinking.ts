import { mix, smoothstep } from "../../math";
import { bump, inRounds, withManners, type Action, type Round } from "./action";

interface Thought extends Round {
  /** Where it looks for the answer: from -1 to 1, and in the middle only on the way from one side to the other. */
  away: number;
  /** Up to 1 while something occurs to it, which is every other time. */
  idea: number;
}

/** Keeps to one side for two rounds before it tries the other. */
const sideOf = (round: number, side: number) => (Math.floor(Math.max(0, round) / 2) % 2 === 0 ? side : -side);

const ponder = withManners<Thought>(
  ({ away, idea }) => ({
    x: away * 0.78,
    y: -0.95 + idea * 0.12,
    turn: away * 0.2,
    tilt: away * -7,
    lean: away * 0.2,
    lid: 0.08 + idea * 0.34,
    uneven: away * 0.08,
    joy: 0,
    mark: "thought",
  }),
  {
    curious: ({ away, idea }) => ({ tilt: away * (-10 + idea * 5), lid: 0.02 + idea * 0.3 }),
    /** Nearly drops off over it. */
    sleepy: ({ seconds, round }) => {
      const nodding = round % 2 === 1 ? smoothstep(0.3, 1.7, seconds) * (1 - smoothstep(1.7, 1.85, seconds)) : 0;
      return { y: -0.6 + nodding * 0.7, lid: 0.46 + nodding * 0.3, stretch: 1 - nodding * 0.05 };
    },
    /** Nods to itself, once. */
    grumpy: ({ seconds, round }) => ({ y: -0.65 + (round % 2 === 1 ? bump(seconds, 0.6, 1.3) * 0.7 : 0), slope: 0.95, lid: 0.3 }),
    shy: ({ away, idea }) => ({ y: -0.6, turn: away * 0.3, slope: -0.7, stretch: 0.95, lid: idea * 0.25 }),
    /** Likes the idea. */
    cheerful: ({ idea }) => ({ lid: 0.04, joy: idea > 0.5 ? 1 : 0 }),
    suspicious: ({ idea }) => ({ y: -0.6, squint: 0.6, lid: 0.12 + idea * 0.3 }),
    /** Goes from one worry to the next while the rest of it stays put. */
    nervous: ({ away, seconds }) => ({ x: away * (seconds % 1.5 < 0.75 ? 0.95 : 0.45), y: seconds > 1.5 ? -0.55 : -0.9, slope: -0.5, lid: 0 }),
    dreamy: ({ away, seconds, round }) => ({ y: -1, tilt: away * -10, eyeScale: 1.08, uneven: 0, lid: 0, shut: round % 2 === 1 && seconds > 0.6 && seconds < 1.9 ? 1 : 0 }),
  },
);

/** Looks away from you and keeps still. Everything it does is small, slow and for itself. */
export const thinking: Action = {
  seconds: 5.4,
  play: inRounds(2.7, (moment) => {
    const { seconds, round, side } = moment;
    const away = mix(sideOf(round - 1, side), sideOf(round, side), smoothstep(0, 0.7, seconds));
    const idea = round % 2 === 1 ? smoothstep(0.4, 0.7, seconds) * (1 - smoothstep(1.6, 2, seconds)) : 0;
    return ponder({ ...moment, away, idea });
  }),
};
