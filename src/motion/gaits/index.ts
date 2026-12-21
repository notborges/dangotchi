import type { Motion } from "../motion";
import { Ears } from "./ears";
import { Float } from "./float";
import type { Gait } from "./gait";
import { Glide } from "./glide";
import { Leap } from "./leap";
import { Motor } from "./motor";
import { Balance, Bounce, Flip, Rock, Tip } from "./plain";
import { Stalk } from "./stalk";

const gaits = {
  float: Float,
  leap: Leap,
  motor: Motor,
  ears: Ears,
  glide: Glide,
  stalk: Stalk,
  bounce: Bounce,
  tip: Tip,
  flip: Flip,
  rock: Rock,
  balance: Balance,
} satisfies Record<string, new (motion: Motion) => Gait>;

export type GaitName = keyof typeof gaits;

export const gaitFor = (name: GaitName | undefined, motion: Motion): Gait | null => (name ? new gaits[name](motion) : null);
