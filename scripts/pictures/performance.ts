import { character, defaultSettings, type BodyName } from "dangotchi";
import { mix } from "../../src/math";
import { Motion } from "../../src/motion/motion";
import type { Pose } from "../../src/motion/pose";

export const FRAMES_PER_SECOND = 20;
const STEPS_PER_FRAME = 3;
const WARM_UP_SECONDS = 2;
const OVERLAP_SECONDS = 0.7;
const FULL_TURN = Math.PI * 2;

export interface Cue {
  at: number;
  do(motion: Motion): void;
}

/** Everyone does the same thing every time the pictures are made. */
function seedChance(seed: number) {
  let state = seed;
  Math.random = () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const nearestTurn = (value: number, to: number) => value + Math.round((to - value) / FULL_TURN) * FULL_TURN;

function blend<T>(from: T, to: T, amount: number): T {
  if (typeof from === "number") return mix(from, to as number, amount) as T;
  if (typeof from !== "object" || from === null || to === null) return to;
  if (Array.isArray(from)) return from.map((each, i) => blend(each, (to as unknown[])[i], amount)) as T;
  const entries = Object.entries(from as object).map(([key, value]) => {
    const target = (to as Record<string, unknown>)[key];
    const isAngle = key === "yaw" || key === "phase";
    return [key, blend(value, isAngle ? nearestTurn(target as number, value) : target, amount)];
  });
  return Object.fromEntries(entries) as T;
}

/** One pose for every frame. The end melts into what came just before the start, so it loops without a jump. */
export function perform(name: string, body: BodyName | undefined, seconds: number, cues: Cue[] = [], seed = 1): Pose[] {
  seedChance(seed);
  const motion = new Motion(character(name, body));
  const waiting = [...cues].sort((a, b) => a.at - b.at);
  const overlap = Math.round(OVERLAP_SECONDS * FRAMES_PER_SECOND);
  const length = Math.round(seconds * FRAMES_PER_SECOND);
  const poses: Pose[] = [];
  for (let frame = -WARM_UP_SECONDS * FRAMES_PER_SECOND; frame < length; frame++) {
    while (waiting[0] && frame / FRAMES_PER_SECOND >= waiting[0].at) waiting.shift()!.do(motion);
    let pose!: Pose;
    for (let i = 0; i < STEPS_PER_FRAME; i++) pose = motion.step(1 / FRAMES_PER_SECOND / STEPS_PER_FRAME, defaultSettings);
    if (frame >= -overlap) poses.push(structuredClone(pose));
  }
  const before = poses.splice(0, overlap);
  return poses.map((pose, i) => {
    const intoOverlap = i - (length - overlap);
    return intoOverlap < 0 ? pose : blend(pose, before[intoOverlap]!, (intoOverlap + 1) / (overlap + 1));
  });
}
