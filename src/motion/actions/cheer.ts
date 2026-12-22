import { bump, eachItsOwn, inRounds, isBetween, type Action, type Round } from "./action";

/** The first time is always the big one. After that it varies. */
const isBig = ({ round, luck }: Round) => round === 0 || luck > 0.55;

const celebrate = eachItsOwn<Round>({
  cheerful(moment) {
    const { seconds, side, round, at, jump, twirl } = moment;
    const spins = isBig(moment);
    at(0.05, () => {
      jump(250);
      if (spins) twirl(round % 2 === 0 ? side : -side);
    });
    at(0.78, () => jump(210));
    at(1.32, () => jump(170));
    return { y: -0.3, joy: 1, tilt: spins && seconds < 0.8 ? 0 : Math.sin(seconds * 8) * 8 };
  },
  curious({ seconds, side, at, jump }) {
    at(0.05, () => jump(240));
    at(0.65, () => jump(215));
    at(1.22, () => jump(170));
    const swing = isBetween(seconds, 0.6, 1.17) ? -side : side;
    return { x: swing * 0.35, y: -0.35, joy: seconds < 1.8 ? 1 : 0, tilt: swing * 10, lean: swing * 0.5, stretch: 1.02 };
  },
  dreamy({ seconds, side, round, at, twirl }) {
    at(0.35, () => twirl(round % 2 === 0 ? side : -side));
    const wave = Math.sin(seconds * 3.4) * side;
    return { x: wave * 0.3, y: -0.6, joy: 1, stretch: 1 + bump(seconds, 0, 1.6) * 0.1, lean: wave * 0.9, tilt: wave * 7 };
  },
  sleepy({ seconds, side, at, jump }) {
    at(0.75, () => jump(165));
    if (seconds < 0.45) return { y: 0.1, lid: 0.1, eyeScale: 1.08 };
    return { y: -0.25, joy: seconds < 1.9 ? 1 : 0, tilt: Math.sin(seconds * 4.5) * 15 * side, stretch: 1.03 };
  },
  /** Can't help itself, and hopes nobody saw. */
  grumpy({ seconds, side, at, jump }) {
    at(0.6, () => jump(210));
    if (seconds < 0.5) return { x: side * 0.7, y: 0, slope: 0.75, lid: 0.35 };
    if (seconds < 1.6) return { x: side * 0.15, y: -0.25, slope: 0, lid: 0, joy: 1, stretch: 1.05 };
    return { x: -side * 0.8, y: -0.1, slope: 0.95, lid: 0.35, lean: -side * 0.3, stretch: 0.98 };
  },
  shy({ seconds, side, round, at, jump }) {
    const facing = round % 2 === 0 ? side : -side;
    at(0.35, () => jump(150));
    at(0.85, () => jump(130));
    if (seconds < (round === 0 ? 1.5 : 2)) {
      return { x: facing * 0.35, y: 0.3, joy: 1, lean: Math.sin(seconds * 13) * 0.35, stretch: 0.96, turn: facing * 0.25 };
    }
    return { x: facing * 0.9, y: 0.5, slope: -0.6, joy: 0, turn: facing * 0.4, stretch: 0.94 };
  },
  /** Makes sure that it is true first. */
  suspicious({ seconds, side, round, at, jump }) {
    const isSure = round > 0;
    at(isSure ? 0.05 : 0.75, () => jump(245));
    at(isSure ? 0.7 : 1.35, () => jump(170));
    if (!isSure && seconds < 0.7) return { x: seconds < 0.35 ? side * 0.8 : -side * 0.8, y: 0, squint: 0.65, lid: 0.25 };
    if (seconds < 1.9) return { y: -0.3, squint: 0, lid: 0, joy: 1, stretch: 1.05, tilt: Math.sin(seconds * 8) * 7 };
    return { x: side * 0.6, y: 0.1, squint: 0.6, lid: 0.2 };
  },
  nervous({ seconds, at, jump }) {
    for (let i = 0; i < 6; i++) at(0.05 + i * 0.29, () => jump(i === 5 ? 215 : 120 + i * 8));
    return {
      x: Math.sin(seconds * 9) * 0.3,
      y: -0.2,
      eyeScale: 1.15,
      joy: isBetween(seconds, 0.5, 2) ? 1 : 0,
      lean: Math.sin(seconds * 42) * 0.2,
    };
  },
});

export const cheer: Action = {
  seconds: 2.3,
  isBrief: true,
  play: inRounds(2.6, (moment) => ({ ...celebrate(moment), mark: "sparkles" })),
};
