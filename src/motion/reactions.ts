import type { TemperamentName } from "../character/temperaments";
import type { Behaviour } from "./moment";
import type { Wish } from "./pose";

export type ReactionName = "poked" | "cheer" | "wince" | "wake" | "meet";
type ByTemperament = Partial<Record<TemperamentName, Behaviour>> & { others: Behaviour };

const byTemperament = (behaviours: ByTemperament): Behaviour => (moment) =>
  (behaviours[moment.character.temperament] ?? behaviours.others)(moment);

const poked = byTemperament({
  grumpy: ({ seconds, progress }) => ({ x: 0, y: 0, slope: 1.2, lid: 0.35, eyeScale: 1.05, lean: Math.sin(seconds * 34) * 0.35 * (1 - progress) }),
  sleepy: ({ progress }) => (progress < 0.5 ? { lid: 0, eyeScale: 1.2, uneven: 0.1 } : { lid: 0.7, y: 0.4 }),
  nervous: ({ seconds, progress }) => ({ eyeScale: 1.22, lid: 0, slope: -0.4, lean: Math.sin(seconds * 50) * 0.5 * (1 - progress) }),
  shy: ({ character, progress }) => ({ y: 0.8, x: character.side, stretch: 0.88, shut: progress < 0.4 ? 1 : 0, slope: -0.9 }),
  suspicious: ({ progress }) => (progress < 0.3 ? { lid: 0, squint: 0, eyeScale: 1.25 } : { lid: 0.4, squint: 0.62, slope: 0.2 }),
  cheerful: pokedAndPleased,
  curious: pokedAndPleased,
  others: ({ seconds, progress }) => ({ joy: 1, y: -0.2, tilt: Math.sin(seconds * 9) * 7 * (1 - progress) }),
});

function pokedAndPleased({ seconds, character, once, twirl }: Parameters<Behaviour>[0]): Wish {
  once(0, seconds > 0.1, () => twirl(character.side));
  return { joy: 1, y: -0.2 };
}

const cheer = byTemperament({
  grumpy: ({ progress }) => (progress < 0.55 ? { y: -0.1, slope: 0.15, lid: 0.22, stretch: 1.05 } : { y: 0.25, slope: 0.4, lid: 0.3 }),
  sleepy: ({ progress, seconds }) => ({
    y: -0.2,
    joy: progress < 0.75 ? 1 : 0,
    stretch: 1 + Math.sin(Math.PI * progress) * 0.05,
    tilt: Math.sin(seconds * 4) * 4,
  }),
  shy({ progress, seconds, side, once, jump }) {
    once(0, seconds > 0.25, () => jump(170));
    return progress < 0.7 ? { y: 0.1, joy: 1, lean: Math.sin(seconds * 7) * 0.4 } : { x: side, y: 0.5, slope: -0.4 };
  },
  suspicious: ({ progress, side }) =>
    progress < 0.35 ? { x: side * 0.6, squint: 0.6, lid: 0.25 } : { y: -0.15, squint: 0, lid: 0, joy: 0.9, stretch: 1.03 },
  dreamy({ seconds }) {
    const wave = Math.sin(seconds * 3);
    return { x: wave * 0.4, y: -0.4, joy: 1, lean: wave * 0.9, tilt: wave * 6 };
  },
  cheerful({ seconds, character, once, jump, twirl }) {
    once(0, seconds > 0.05, () => {
      jump(250);
      twirl(character.side);
    });
    once(1, seconds > 1, () => jump(200));
    return { y: -0.3, joy: 1 };
  },
  others({ seconds, once, jump }) {
    for (const i of [0, 1]) once(i, seconds > 0.05 + i * 0.62, () => jump(240 - i * 50));
    return { y: -0.3, joy: 1, tilt: Math.sin(seconds * 7) * 5 };
  },
});

const FLINCH_SECONDS = 0.32;
const afterFlinch = byTemperament({
  grumpy: ({ seconds, progress }) => ({ x: Math.sin(seconds * 9) * 0.6 * (1 - progress), slope: 1.1, lid: 0.35, joy: 0 }),
  shy: ({ progress, side }) =>
    progress < 0.72 ? { y: 0.6, turn: side * 2.4, stretch: 0.93 } : { x: side * 0.4, y: 0.3, slope: -0.9, lid: 0.15 },
  nervous: ({ seconds, progress }) => ({
    x: Math.sin(seconds * 13) * 0.5,
    eyeScale: 1.18,
    lid: 0,
    slope: -0.7,
    lean: Math.sin(seconds * 48) * 0.35 * (1 - progress),
  }),
  suspicious: ({ side }) => ({ x: side * 0.7, squint: 0.62, lid: 0.3, slope: 0.4 }),
  others: ({ progress, side }) =>
    progress < 0.75 ? { x: -side * 0.25, y: 0.75, slope: -0.9, lid: 0.28, stretch: 0.92, lean: -side * 0.3, joy: 0 } : { y: 0, slope: -0.3, joy: 0 },
});

const wince: Behaviour = (moment) =>
  moment.seconds < FLINCH_SECONDS ? { y: 0.3, shut: 1, stretch: 0.85, joy: 0, lean: -moment.side * 0.3 } : afterFlinch(moment);

const wake: Behaviour = ({ progress, side, once, jump }) => {
  once(0, true, () => jump(170));
  return progress < 0.6 ? { x: 0, y: -0.1, eyeScale: 1.18, lid: 0, shut: 0, joy: 0 } : { x: -side * 0.5, y: 0, lid: 0 };
};

/** Someone next door looked over, from the direction it is aimed at. */
const meet = byTemperament({
  shy: ({ progress, aimX: x, aimY: y }) => (progress < 0.35 ? { x, y } : { x: -x, y: 0.6, lean: -x * 0.7, stretch: 0.9 }),
  grumpy: ({ progress, aimX: x, aimY: y }) =>
    progress < 0.45 ? { x, y, lid: 0.35, slope: 1 } : { x: -x, y: 0, lid: 0.45, slope: 0.9, lean: -x * 0.6 },
  suspicious: ({ aimX: x, aimY: y }) => ({ x, y, lid: 0.3, squint: 0.62, lean: -x * 0.4 }),
  cheerful({ progress, aimX: x, aimY: y, once, jump }) {
    once(0, progress > 0.2, () => jump(180));
    return { x, y, joy: 1, lean: x * 0.6 };
  },
  nervous: ({ aimX: x, aimY: y }) => ({ x, y, eyeScale: 1.2, lean: -x * 0.6 }),
  others: ({ aimX: x, aimY: y, temperament }) => ({ x, y, lean: x * 0.45, tilt: x * 5, joy: temperament.eyes.joy ?? 0 }),
});

export const reactions: Record<ReactionName, Behaviour> = { poked, cheer, wince, wake, meet };
