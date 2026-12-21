import { clamp, random } from "../../math";
import type { Pose, Wish } from "../pose";
import { Gait, LooseParts, type Jolt } from "./gait";

/** Ears that arrive late, droop when it is tired and go back when it is cross. */
export class Ears extends Gait {
  private readonly ears = new LooseParts();
  private untilTwitch = random(1, 5);

  override follow(dt: number, _wish: Wish, jolt: Jolt) {
    const { springs } = this.motion;
    this.untilTwitch -= dt;
    if (this.untilTwitch < 0) {
      this.untilTwitch = random(2, 6);
      this.ears.randomEar().aside.velocity += random(4, 7) * (Math.random() < 0.5 ? -1 : 1);
    }
    const turning = springs.yaw.velocity + springs.turn.velocity;
    const slope = springs.slope.value;
    const tired = clamp(springs.lid.value, 0, 1) * 0.75 + clamp(-slope, 0, 1) * 0.3 + clamp(springs.shut.value, 0, 1) * 0.25;
    const cross = clamp(slope, 0, 1) * 0.7;
    for (const [side, { aside, front }, stiffness] of [[-1, this.ears.left, 150], [1, this.ears.right, 172]] as const) {
      aside.velocity += side * jolt.up * 0.075 - jolt.lean * 0.3 - jolt.tilt * 0.02;
      front.velocity += side * jolt.turn * 0.8 - jolt.nod * 0.9 + jolt.up * 0.04;
      aside.pull(side * (0.05 + tired + Math.min(0.5, turning * turning * 0.014)), stiffness, 8.5, dt);
      front.pull(-cross, stiffness, 8.5, dt);
      aside.value = side * clamp(aside.value * side, -0.22, 1.35);
      front.value = clamp(front.value, -1.1, 1.1);
    }
  }

  override shape(pose: Pose) {
    pose.loose = this.ears.bends(this.motion);
  }
}
