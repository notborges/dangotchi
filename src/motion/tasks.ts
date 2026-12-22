import { temperaments, type Temperament, type TemperamentName } from "../character/temperaments";
import type { Character } from "../character/character";
import { smoothstep } from "../math";
import type { Direction } from "./attention";
import type { Wish } from "./pose";

/** Things it does for as long as it is told to. */
export type TaskName = "listening" | "thinking" | "talking";

interface Moment {
  seconds: number;
  character: Character;
  /** Whom it is listening or talking to. */
  toward: Direction;
}
type Task = (moment: Moment) => Wish;
type Manner = Partial<Record<TemperamentName, Task>>;

/** Its usual way of doing it, with whatever this temperament does differently on top. */
const withManners = (usual: Task, manners: Manner): Task => (moment) => ({ ...usual(moment), ...manners[moment.character.temperament]?.(moment) });

const NOD_EVERY = 2.6;
/** 0 most of the time, and up to 1 and back twice in a row when it nods. */
function nodding(seconds: number) {
  const time = seconds % NOD_EVERY;
  return time > 1.4 && time < 2.2 ? Math.sin(((time - 1.4) / 0.4) * Math.PI) ** 2 : 0;
}

const listening = withManners(
  ({ seconds, character: { side }, toward }) => ({
    x: toward.x,
    y: toward.y + nodding(seconds) * 0.9,
    tilt: side * 5,
    lean: toward.x * 0.3,
    eyeScale: 1.08,
    lid: 0,
    joy: 0,
  }),
  {
    sleepy: ({ seconds }) => ({ lid: 0.34 + Math.sin(seconds * 0.8) * 0.16, eyeScale: 1 }),
    grumpy: () => ({ lid: 0.2, slope: 0.5, eyeScale: 1, tilt: 0 }),
    shy: ({ seconds, toward }) => ({ x: toward.x * 0.6, y: toward.y + 0.2 + nodding(seconds) * 0.6, lean: -toward.x * 0.3 }),
    cheerful: ({ seconds }) => ({ joy: nodding(seconds) > 0.2 ? 1 : 0 }),
    suspicious: () => ({ squint: 0.55, lid: 0.08, eyeScale: 1 }),
    nervous: ({ seconds, toward }) => ({ y: toward.y + nodding(seconds * 1.6) * 0.8, eyeScale: 1.14 }),
  },
);

/** Looks up to one side for a while and then to the other. */
const pondering = (seconds: number, pace: number) => Math.tanh(Math.sin(seconds * pace) * 4);

const thinking = withManners(
  ({ seconds, character: { side } }) => {
    const x = pondering(seconds + 0.8, 1.1) * side;
    return { x: x * 0.8, y: -0.9, tilt: x * -7, lean: x * 0.3, lid: 0.1, uneven: x * 0.07, joy: 0 };
  },
  {
    sleepy: ({ seconds }) => ({ y: -0.4, lid: 0.45 + Math.sin(seconds * 0.9) * 0.2 }),
    grumpy: () => ({ y: -0.45, slope: 0.95, lid: 0.28 }),
    shy: () => ({ y: 0.6, slope: -0.7 }),
    cheerful: ({ seconds }) => ({ lean: Math.sin(seconds * 3.2) * 0.6, tilt: Math.sin(seconds * 3.2) * 7 }),
    suspicious: ({ seconds, character: { side } }) => ({ x: Math.sin(seconds * 1.6) * side, y: 0, squint: 0.62, lid: 0.16 }),
    nervous: ({ seconds, character: { side } }) => ({ x: pondering(seconds, 3.4) * 0.9 * side, y: -0.5 }),
    dreamy: () => ({ y: -1, eyeScale: 1.08 }),
  },
);

/** Talks in phrases with a breath in between, and never in an even beat. */
function speech(seconds: number, pace: number) {
  const time = seconds * pace;
  const loudness = smoothstep(-0.75, -0.3, Math.sin(time * 1.7 + 0.4));
  return { beat: Math.sin(time * 17 + Math.sin(time * 5.3)) * (0.7 + 0.3 * Math.sin(time * 7.1)) * loudness, loudness, sway: Math.sin(time * 2.3) };
}

const talkingWith = (pace: number, energy: number): Task => ({ seconds, character: { temperament }, toward }) => {
  const { beat, loudness, sway } = speech(seconds, pace);
  const { eyes }: Temperament = temperaments[temperament];
  return {
    x: toward.x + sway * 0.22,
    y: toward.y - loudness * 0.12 + beat * 0.12,
    stretch: 1 + beat * 0.05 * energy,
    tilt: sway * 5 * energy,
    lean: toward.x * 0.3 + sway * 0.3 * energy,
    joy: eyes.joy ?? 0,
  };
};

const talking = withManners(talkingWith(1, 1), {
  sleepy: talkingWith(0.6, 0.7),
  grumpy: (moment) => ({ ...talkingWith(0.9, 0.8)(moment), slope: 0.7 + speech(moment.seconds, 0.9).loudness * 0.3 }),
  shy: (moment) => ({ ...talkingWith(0.9, 0.6)(moment), y: moment.toward.y + 0.3 }),
  cheerful: talkingWith(1.15, 1.4),
  curious: talkingWith(1.1, 1.15),
  nervous: talkingWith(1.45, 0.9),
  dreamy: talkingWith(0.7, 1),
});

export const tasks: Record<TaskName, Task> = { listening, thinking, talking };
