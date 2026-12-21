import { clamp, mix } from "../../math";
import type { Pose, Wish } from "../pose";
import { Spring } from "../spring";
import { Gait, LooseParts, looseStrength, type Handling, type Jolt } from "./gait";

/** Its leaves catch the air, so it comes down slower than it went up. */
export class Glide extends Gait {
  private readonly leaves = new LooseParts();
  private readonly flap = new Spring();

  override handling(amount: number): Partial<Handling> {
    return { fallGravity: mix(1, 0.3, amount) };
  }

  override jump(power: number) {
    return power * mix(1, 0.82, this.amount);
  }

  override follow(dt: number, _wish: Wish, jolt: Jolt) {
    const { springs, air, time } = this.motion;
    const { aside, front } = this.leaves.left;
    aside.velocity += -jolt.turn * 0.9 - jolt.lean * 0.5 - jolt.tilt * 0.05;
    front.velocity += -jolt.nod * 0.8;
    for (const spring of [aside, front]) {
      spring.pull(0, 110, 4.6, dt);
      spring.value = clamp(spring.value, -0.6, 0.6);
    }
    this.leaves.mirrorLeft();

    const turning = springs.yaw.velocity + springs.turn.velocity;
    const isFalling = air.velocity < 0 && air.height > 0;
    const beat = isFalling ? 0.1 + Math.sin(time * 38) * 0.14 : 0;
    this.flap.velocity -= jolt.up * 0.03;
    this.flap.pull(beat - clamp(springs.lid.value, 0, 1) * 0.3 - Math.min(0.3, turning * turning * 0.006), 190, 9, dt);
    this.flap.value = clamp(this.flap.value, -0.55, 0.55);
  }

  override shape(pose: Pose) {
    pose.loose = this.leaves.bends(this.motion);
    pose.ripple.flap = this.flap.value * looseStrength(this.motion);
  }
}
