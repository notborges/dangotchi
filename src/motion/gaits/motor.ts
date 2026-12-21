import { clamp, mix } from "../../math";
import type { Pose, Wish } from "../pose";
import { Gait, LooseParts, type Facing, type Handling, type Jolt } from "./gait";

const STEP_SECONDS = 0.085;
const stepSizes = { yaw: 0.17, pitch: 0.14, turn: 0.34 };

/** Turns in small exact steps, with a springy antenna that goes on swinging. */
export class Motor extends Gait {
  private readonly facing = { yaw: 0, pitch: 0, turn: 0 };
  private untilStep = 0;
  private readonly antenna = new LooseParts();

  override handling(amount: number): Partial<Handling> {
    const stiff = { stiffness: mix(1, 5.5, amount), damping: mix(1, 2.5, amount) };
    return {
      yaw: stiff,
      pitch: stiff,
      turn: { stiffness: mix(42, 420, amount), damping: mix(10.5, 36, amount) },
      firmness: 1 - amount * 0.7,
      wobble: 1 - amount,
    };
  }

  override jump(power: number) {
    return power * mix(1, 0.6, this.amount);
  }

  override face(dt: number, wanted: Facing): Facing {
    this.untilStep -= dt;
    if (this.untilStep <= 0) {
      this.untilStep = STEP_SECONDS;
      for (const axis of ["yaw", "pitch", "turn"] as const) {
        const off = wanted[axis] - this.facing[axis];
        if (Math.abs(off) > stepSizes[axis] * 0.6) this.facing[axis] += clamp(off, -stepSizes[axis], stepSizes[axis]);
        else if (axis === "turn") this.facing.turn = wanted.turn;
      }
    }
    return {
      yaw: mix(wanted.yaw, this.facing.yaw, this.amount),
      pitch: mix(wanted.pitch, this.facing.pitch, this.amount),
      turn: mix(wanted.turn, this.facing.turn, this.amount),
    };
  }

  override turnedByHand(turn: number) {
    this.facing.turn = turn;
  }

  override knock() {
    this.antenna.left.aside.velocity += this.motion.character.side * 9 * this.amount;
    return this.amount;
  }

  override follow(dt: number, _wish: Wish, jolt: Jolt) {
    const { aside, front } = this.antenna.left;
    aside.velocity += -jolt.turn * 3 - jolt.lean * 0.8 - jolt.tilt * 0.09;
    front.velocity += -jolt.nod * 1.3 - jolt.up * 0.03;
    for (const spring of [aside, front]) {
      spring.pull(0, 300, 3.4, dt);
      spring.value = clamp(spring.value, -0.75, 0.75);
    }
    this.antenna.mirrorLeft();
  }

  override shape(pose: Pose) {
    pose.loose = this.antenna.bends(this.motion);
  }
}
