import { FRAME } from "../bodies/layout";
import { clamp, smoothstep } from "../math";
import type { Figure } from "../render/figure";
import { PLACED, placer } from "../render/placement";
import { skinUnder } from "../render/skin";
import type { Circle } from "./mesh";

/** An upright pill on the picture, in units of the frame with y pointing down. */
interface Eye {
  x: number;
  top: number;
  bottom: number;
  radius: number;
  /** 0 once it has turned away. */
  visible: number;
}

export function eyesOf(figure: Figure): Eye[] {
  const place = placer(figure, FRAME);
  const out = new Float64Array(PLACED.size);
  return figure.eyes.map(({ x, y, shape }) => {
    const { point, normal } = skinUnder(figure.solid.field, x, y);
    place(point, normal, 0, out, 0);
    const radius = Math.max(...shape.x) + shape.pen;
    const half = Math.max(0, Math.max(...shape.bottom, -Math.min(...shape.top)) + shape.pen - radius);
    const middle = out[PLACED.screenY]!;
    return { x: out[PLACED.screenX]!, top: middle - half, bottom: middle + half, radius, visible: smoothstep(0, 0.3, out[PLACED.normal + 2]!) };
  });
}

/** What stays free along the edge of the picture. */
export const EDGE = 3.2;
const AROUND_EYES = 1.5;
const ROUNDS = 12;
/** Rather to the side than straight up, where the picture soon ends. */
const ASIDE = 0.6;

interface Clearance {
  x: number;
  y: number;
  /** How much of an eye it covers even then, because there is no room left. */
  stillCovered: number;
}

/** How far to move something made of circles so it covers no eye and is whole. The edge of the picture has the last word. */
export function clearanceFor(circles: readonly Circle[], eyes: readonly Eye[]): Clearance {
  const move = { x: 0, y: 0 };
  const outward = Math.sign(circles.reduce((sum, [x]) => sum + x - FRAME / 2, 0));
  keepInside(circles, move);
  let deepest = 0;
  for (let round = 0; round < ROUNDS; round++) {
    deepest = 0;
    let push = { x: 0, y: 0 };
    for (const eye of eyes) {
      for (const [x, y, radius] of circles) {
        const awayX = x + move.x - eye.x;
        const awayY = y + move.y - clamp(y + move.y, eye.top, eye.bottom);
        const distance = Math.hypot(awayX, awayY) || 1;
        const depth = (radius + eye.radius + AROUND_EYES - distance) * eye.visible;
        if (depth <= deepest) continue;
        deepest = depth;
        push = { x: outward * (Math.abs(awayX) / distance + ASIDE) * depth, y: (awayY / distance) * depth };
      }
    }
    if (deepest === 0) break;
    move.x += push.x;
    move.y += push.y;
    keepInside(circles, move);
  }
  return { ...move, stillCovered: deepest };
}

function keepInside(circles: readonly Circle[], move: { x: number; y: number }) {
  let [left, top, right, bottom] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const [x, y, radius] of circles) {
    left = Math.min(left, x - radius);
    right = Math.max(right, x + radius);
    top = Math.min(top, y - radius);
    bottom = Math.max(bottom, y + radius);
  }
  move.x = clamp(move.x, EDGE - left, FRAME - EDGE - right);
  move.y = clamp(move.y, EDGE - top, FRAME - EDGE - bottom);
}
