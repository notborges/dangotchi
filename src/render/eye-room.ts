import type { Shape } from "../bodies/shapes";
import type { PlacedEye } from "./eye-mesh";

type Eyes = [left: PlacedEye, right: PlacedEye];

/** How much skin an eye wants above and below it, and beside it. With less it slides away from the edge. */
const COMFORTABLE = { upright: 6, beside: 4.5 };
/** How much it needs all around before it gets smaller. Less than what it slides for, or it would flicker between the two. */
const LEAST = 3;
const SMALLEST = 0.2;

/** Keeps both eyes on the body: slides them away from the edge, and only then makes them smaller. `eyesAt` places them for a share of their size. */
export function keptOnBody(eyesAt: (scale: number) => Eyes, body: Shape): Eyes {
  const at = (smaller: number) => awayFromEdge(eyesAt(1 - smaller), body);
  return at(leastThat((smaller) => at(smaller).every((eye) => roomAround(eye, body) >= LEAST), 1 - SMALLEST));
}

function awayFromEdge(eyes: Eyes, body: Shape): Eyes {
  const slide = levelSlide(eyes, body);
  const [left, right] = eyes.map((eye) => ({ ...eye, y: eye.y + slide })) as Eyes;
  const spare = Math.max(0, right.x - left.x - halfWidth(left) - halfWidth(right)) / 2;
  const inwards = (eye: PlacedEye, side: 1 | -1) => {
    const edge = eye.x + side * halfWidth(eye);
    return { ...eye, x: eye.x - side * leastThat((by) => -body(edge - side * by, eye.y) >= COMFORTABLE.beside, spare) };
  };
  return [inwards(left, -1), inwards(right, 1)];
}

/** Both go up or down together, or it would look lopsided. Without room for them it leaves as much over above as below. */
function levelSlide(eyes: Eyes, body: Shape) {
  const above = Math.min(...eyes.map((eye) => roomAlong(eye, eye.open.top, body))) - COMFORTABLE.upright;
  const below = Math.min(...eyes.map((eye) => roomAlong(eye, eye.open.bottom, body))) - COMFORTABLE.upright;
  const evenly = (below - above) / 2;
  return evenly > 0 ? Math.max(0, Math.min(-above, evenly)) : Math.min(0, Math.max(below, evenly));
}

const halfWidth = ({ open: { x, pen }, scale }: PlacedEye) => (x[x.length - 1]! + pen) * scale;

const roomAround = (eye: PlacedEye, body: Shape) => Math.min(roomAlong(eye, eye.open.top, body), roomAlong(eye, eye.open.bottom, body));

/** The least skin between one side of an eye and the edge of the body. Negative once it hangs over. */
function roomAlong({ open: { x, pen }, x: eyeX, y: eyeY, scale }: PlacedEye, line: number[], body: Shape) {
  let room = Infinity;
  for (let i = 0; i < x.length; i += (x.length - 1) / 4) {
    room = Math.min(room, -body(eyeX + x[i]! * scale, eyeY + line[i]! * scale) - pen * scale);
  }
  return room;
}

/** The smallest amount that is enough, or the most there is. */
function leastThat(isEnough: (amount: number) => boolean, most: number) {
  if (isEnough(0)) return 0;
  let [tooLittle, enough] = [0, most];
  for (let i = 0; i < 12; i++) {
    const amount = (tooLittle + enough) / 2;
    if (isEnough(amount)) enough = amount;
    else tooLittle = amount;
  }
  return enough;
}
