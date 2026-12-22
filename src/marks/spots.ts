import type { BodyName } from "../bodies/catalog";
import { FLOOR, FRAME, layoutOf } from "../bodies/layout";
import { clamp, mix } from "../math";
import { EDGE } from "./clearance";
import type { Circle } from "./mesh";
import { SLIDE_LENGTH, type Mark } from "./catalog";

/** A place around a body: x from its middle, y up from the floor. */
export interface Spot {
  x: number;
  y: number;
  /** For a mark that slides: how much further out the edge of the head is, from the top of the slide to the end. */
  edges?: readonly number[];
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

const spots = new WeakMap<Mark, Map<string, Spot>>();

/** The free place around a resting body that suits a mark best. */
export function spotFor(mark: Mark, body: BodyName, side: 1 | -1, growth: number): Spot {
  const known = spots.get(mark) ?? new Map<string, Spot>();
  spots.set(mark, known);
  const key = `${body}/${side}/${growth}`;
  const spot = known.get(key) ?? (mark.slides ? templeOf(body, side) : roomiest(mark, body, side, growth));
  known.set(key, spot);
  return spot;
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

const ABOVE_EYES = 32;
const EDGE_STEPS = 6;
const OFF_EDGE = 2;
/** Where the head ends this close to the face, the drop runs down the other side. */
const SHALLOWEST = 50;
/** Just off the edge of the head, a bit above the eyes. */
function templeOf(body: BodyName, side: 1 | -1): Spot {
  const { shape, eyes } = layoutOf(body);
  const top = eyes.y - ABOVE_EYES;
  const edges = Array.from({ length: EDGE_STEPS + 1 }, (_, i) => {
    const y = top + (i / EDGE_STEPS) * SLIDE_LENGTH;
    let out = FRAME / 2;
    while (out > 0 && shape(FRAME / 2 + side * out, y) > 0) out--;
    return side * (out + OFF_EDGE);
  });
  const isShallow = Math.abs(edges[0]! - (eyes.x - FRAME / 2)) < SHALLOWEST;
  if (isShallow && side * (eyes.x - FRAME / 2) < -1) return templeOf(body, side > 0 ? -1 : 1);
  return { x: edges[0]!, y: FLOOR - top, edges: edges.map((x) => x - edges[0]!) };
}

/** How much further out the edge of the head is after sliding down it, from 0 to 1. */
export function edgeAt({ edges = [0] }: Spot, slid: number) {
  const at = clamp(slid, 0, 1) * (edges.length - 1);
  const i = Math.floor(at);
  return mix(edges[i]!, edges[i + 1] ?? edges[i]!, at - i);
}
