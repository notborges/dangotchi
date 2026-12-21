import { Spring } from "../spring";
import type { Motion } from "../motion";
import type { Bend, Pose, Wish } from "../pose";

/** How strongly the springs hold a body, for those that don't move like everyone else. */
export interface Handling {
  yaw: { stiffness: number; damping: number };
  pitch: { stiffness: number; damping: number };
  turn: { stiffness: number; damping: number };
  tilt: { stiffness: number; damping: number } | null;
  leanStiffness: number;
  leanAmount: number;
  tiltFromLean: number;
  firmness: number;
  wobble: number;
  crouchDepth: number;
  fallGravity: number;
}

export const defaultHandling: Handling = {
  yaw: { stiffness: 1, damping: 1 },
  pitch: { stiffness: 1, damping: 1 },
  turn: { stiffness: 42, damping: 10.5 },
  tilt: null,
  leanStiffness: 1,
  leanAmount: 1,
  tiltFromLean: 0,
  firmness: 1,
  wobble: 1,
  crouchDepth: 0,
  fallGravity: 1,
};

export interface Facing {
  yaw: number;
  pitch: number;
  turn: number;
}

export interface Jolt {
  turn: number;
  lean: number;
  tilt: number;
  nod: number;
  up: number;
}

export interface Surroundings {
  cursorCloseness: number;
  isBusy: boolean;
}

/** A body's own way of moving. `amount` runs from 0, like any other body, to 1. */
export abstract class Gait {
  constructor(protected readonly motion: Motion) {}

  protected get amount() {
    return Math.min(1, this.motion.settings.gait);
  }

  handling(_amount: number): Partial<Handling> {
    return {};
  }
  /** Changes how hard it jumps, or returns null to do something else instead. */
  jump(power: number): number | null {
    return power;
  }
  get crouchSeconds() {
    return 0.1;
  }
  plan(_dt: number, wish: Wish, _around: Surroundings): Wish {
    return wish;
  }
  face(_dt: number, wanted: Facing): Facing {
    return wanted;
  }
  turnedByHand(_turn: number) {}
  takeOff(_wanted: Facing) {}
  /** Returns the speed it leaves the floor with again. */
  land(_speed: number) {
    return 0;
  }
  get extraStretch() {
    return 0;
  }
  get extraTilt() {
    return 0;
  }
  /** Returns how much of a knock its body absorbs. */
  knock() {
    return 0;
  }
  follow(_dt: number, _wish: Wish, _jolt: Jolt) {}
  shape(_pose: Pose) {}
}

/** Parts that are left behind by every change of speed, then catch up. */
export class LooseParts {
  readonly left = { aside: new Spring(), front: new Spring() };
  readonly right = { aside: new Spring(), front: new Spring() };

  randomEar() {
    return Math.random() < 0.5 ? this.left : this.right;
  }
  mirrorLeft() {
    this.right.aside.value = this.left.aside.value;
    this.right.front.value = this.left.front.value;
  }
  bends(motion: Motion): Pose["loose"] {
    const strength = looseStrength(motion);
    const bend = ({ aside, front }: LooseParts["left"]): Bend => [aside.value * strength, front.value * strength];
    return { left: bend(this.left), right: bend(this.right) };
  }
}

export const looseStrength = ({ settings }: Motion) => Math.min(1.5, settings.gait) * settings.wobble;
