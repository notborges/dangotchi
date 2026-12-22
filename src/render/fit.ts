import type { Solid } from "../bodies/solid";
import { FLOOR, FRAME } from "../bodies/layout";
import type { Pose } from "../motion/pose";
import type { Settings } from "../settings";
import type { Figure } from "./figure";
import { PLACED, placer } from "./placement";

/** A little more than nothing, because only some of the skin is measured. */
const EDGE = 3.5;
const TALLEST = FLOOR - EDGE;
const WIDEST = FRAME - 2 * EDGE;
/** A jump that takes up less of the room above than this is left alone. */
const FREE_SHARE = 0.5;
const NEAREST_PERSPECTIVE = 1.1;

/** How far it reaches from its middle once it is turned, before it bends. */
export interface Reach {
  up: number;
  down: number;
  aside: number;
}

export function reachOf({ extremes, middle }: Solid, rotation: readonly number[], puffiness: number): Reach {
  const reach = { up: 0, down: 0, aside: 0 };
  for (let i = 0; i < extremes.length; i += 3) {
    const [x, y, z] = [extremes[i]!, extremes[i + 1]! - middle, extremes[i + 2]! * puffiness];
    const height = rotation[3]! * x + rotation[4]! * y + rotation[5]! * z;
    reach.up = Math.max(reach.up, height);
    reach.down = Math.max(reach.down, -height);
    reach.aside = Math.max(reach.aside, Math.abs(rotation[0]! * x + rotation[1]! * y + rotation[2]! * z));
  }
  return reach;
}

/** Slows a jump down as it gets near the top, so it never has to stop there. */
function softened(height: number, room: number) {
  const share = height / room;
  if (share <= FREE_SHARE) return height;
  const rest = 1 - FREE_SHARE;
  return room * (1 - rest * Math.exp(-(share - FREE_SHARE) / rest));
}

/** Measuring is slow, and most of the time a rough guess on the large side already shows there is room. */
function surelyFits({ pose, settings: { scale } }: Figure, { up, down, aside }: Reach) {
  const bend = Math.abs(pose.lean) * 0.23 + Math.abs(pose.wobble) * 0.3;
  const top = (up * NEAREST_PERSPECTIVE + down) * Math.max(1, pose.stretch) * scale + aside * bend + 6;
  const side = aside * NEAREST_PERSPECTIVE * Math.min(1, pose.stretch) ** -0.75 * scale + 110 * scale * bend + Math.abs(pose.drift);
  return pose.height <= (TALLEST - top) * FREE_SHARE && side < WIDEST / 2;
}

/** Keeps the whole body in the picture: lowers a jump, moves it back in from the side, and only then makes it smaller. */
export function fitted(piece: Figure, reach: Reach): { pose: Pose; settings: Settings } {
  const { pose, settings, line } = piece;
  const { extremes } = piece.solid;
  if (surelyFits(piece, reach)) return { pose, settings };

  const place = placer({ ...piece, pose: { ...pose, height: 0, drift: 0 } }, FRAME);
  const out = new Float64Array(PLACED.size);
  let [top, left, right] = [0, 0, 0];
  for (let i = 0; i < extremes.length; i += 3) {
    place([extremes[i]!, extremes[i + 1]!, extremes[i + 2]!], [0, 0, 1], 0, out, 0);
    top = Math.max(top, FLOOR - out[PLACED.screenY]! + line.outside);
    left = Math.min(left, out[PLACED.screenX]! - FRAME / 2 - line.outside);
    right = Math.max(right, out[PLACED.screenX]! - FRAME / 2 + line.outside);
  }
  const smaller = Math.min(1, TALLEST / top, WIDEST / (right - left));
  const room = TALLEST - top * smaller;
  const furthest = WIDEST / 2;
  return {
    pose: {
      ...pose,
      height: room > 0 ? softened(pose.height, room) : 0,
      drift: Math.min(furthest - right * smaller, Math.max(-furthest - left * smaller, pose.drift)),
    },
    settings: smaller < 1 ? { ...settings, scale: settings.scale * smaller } : settings,
  };
}
