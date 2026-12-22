import type { BodyName } from "../bodies/catalog";
import { FLOOR, FRAME, layoutOf } from "../bodies/layout";
import { clamp, mix } from "../math";
import { EDGE } from "./clearance";
import type { Circle } from "./mesh";
import type { Mark } from "./catalog";

/** A place around a body: x from its middle, y up from the floor. */
export interface Spot {
  x: number;
  y: number;
}
interface Reach {
  left: number;
  right: number;
  up: number;
  down: number;
}

/** Air between a mark and the body. */
const AIR = 5;
const STEP = 2;
/** Nothing stands right above the face, where it would be in the way of the eyes when it jumps. */
const BESIDE_FACE = 32;

const paths = new WeakMap<Mark, Map<string, readonly Spot[]>>();

/** The free place around a resting body that suits a mark best, or where it is by now on its way down. */
export function spotFor(mark: Mark, body: BodyName, side: 1 | -1, growth: number, seconds: number): Spot {
  const known = paths.get(mark) ?? new Map<string, readonly Spot[]>();
  paths.set(mark, known);
  const key = `${body}/${side}/${growth}`;
  const path = known.get(key) ?? (mark.slidAt ? pathAlong(mark, body, side, growth) : [roomiest(mark, body, side, growth)]);
  known.set(key, path);
  return pointOn(path, mark.slidAt?.(seconds) ?? 0);
}

const roomOf = ({ room }: Mark, side: 1 | -1, growth: number): readonly Circle[] =>
  room.map(([x, y, radius]) => [x * side * growth, y * growth, radius * growth]);

const reachOf = (room: readonly Circle[]): Reach => ({
  left: Math.max(...room.map(([x, , radius]) => radius - x)),
  right: Math.max(...room.map(([x, , radius]) => radius + x)),
  up: Math.max(...room.map(([, y, radius]) => radius + y)),
  down: Math.max(...room.map(([, y, radius]) => radius - y)),
});

function roomiest(mark: Mark, body: BodyName, side: 1 | -1, growth: number): Spot {
  const { shape, eyes } = layoutOf(body);
  const room = roomOf(mark, side, growth);
  const reach = reachOf(room);
  const angle = (mark.toward * Math.PI) / 180;
  const [towardX, towardY] = [Math.cos(angle) * side, -Math.sin(angle)];
  let best: Spot = { x: 0, y: 0 };
  let least = Infinity;
  for (let y = EDGE + reach.up; y <= eyes.y + 10; y += STEP) {
    for (let x = EDGE + reach.left; x <= FRAME - EDGE - reach.right; x += STEP) {
      const [awayX, awayY] = [x - eyes.x, y - eyes.y];
      if (awayX * Math.sign(towardX) < BESIDE_FACE) continue;
      const aside = Math.abs(awayX * towardY - awayY * towardX);
      const covered = room.reduce((sum, [cx, cy, radius]) => sum + Math.max(0, radius + AIR - shape(x + cx, y - cy)), 0);
      const cost = covered * 8 + Math.hypot(awayX, awayY) + aside;
      if (cost < least) {
        least = cost;
        best = { x: x - FRAME / 2, y: FLOOR - y };
      }
    }
  }
  return best;
}

const ABOVE_EYES = 36;
const SLIDE_LENGTH = 27;
const SLIDE_STEPS = 9;
/** Between the edge of the head and what runs down along it. */
const GAP = 2.5;
/** Room for the head to get wider when it is squashed. */
const SPARE = 9;
/** Any closer to the middle it would be on top of the head and not beside it. */
const BESIDE_HEAD = 50;
/** Where there is no head this far down, like inside a moon, it takes the other side. */
const LOWEST_START = 12;

/** The way down just outside the edge of the head, starting above the eyes, or higher where the head fills the picture. */
function pathAlong(mark: Mark, body: BodyName, side: 1 | -1, growth: number, canSwap = true): readonly Spot[] {
  const { shape, eyes } = layoutOf(body);
  const room = roomOf(mark, side, growth);
  const furthest = FRAME / 2 - EDGE - SPARE - Math.max(...room.map(([, , radius]) => radius));
  const isFree = (x: number, y: number) => room.every(([cx, cy, radius]) => shape(FRAME / 2 + x + cx, y - cy) > radius + GAP);
  const outsideAt = (y: number) => {
    let out = FRAME / 2;
    while (out > 0 && isFree(side * (out - 0.5), y)) out -= 0.5;
    return out;
  };
  const pathFrom = (top: number) =>
    Array.from({ length: SLIDE_STEPS + 1 }, (_, i) => {
      const y = top + (i / SLIDE_STEPS) * SLIDE_LENGTH;
      return { x: side * outsideAt(y), y: FLOOR - y };
    });
  let top = eyes.y - ABOVE_EYES;
  let path = pathFrom(top);
  while (path.some(({ x }) => Math.abs(x) > furthest) && Math.abs(path[0]!.x) > BESIDE_HEAD) path = pathFrom((top -= STEP));
  while (Math.abs(path[0]!.x) < BESIDE_HEAD) path = pathFrom((top += STEP));
  const isMissing = top > eyes.y - ABOVE_EYES + LOWEST_START;
  return isMissing && canSwap ? pathAlong(mark, body, side > 0 ? -1 : 1, growth, false) : path;
}

function pointOn(path: readonly Spot[], slid: number): Spot {
  const at = clamp(slid, 0, 1) * (path.length - 1);
  const from = path[Math.floor(at)]!;
  const to = path[Math.ceil(at)]!;
  return { x: mix(from.x, to.x, at % 1), y: mix(from.y, to.y, at % 1) };
}
