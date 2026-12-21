import { clamp, mix } from "../../math";
import type { Pose, Wish } from "../pose";
import { Spring } from "../spring";
import { Gait, LooseParts, type Handling } from "./gait";

export const HOVER_HEIGHT = 11;

export class Float extends Gait {
  private readonly height = new Spring(HOVER_HEIGHT);
  private readonly drift = new Spring();
  private readonly hem = new LooseParts();

  override handling(amount: number): Partial<Handling> {
    const lazy = { stiffness: mix(1, 0.42, amount), damping: mix(1, 0.6, amount) };
    return {
      yaw: lazy,
      pitch: lazy,
      turn: { stiffness: mix(42, 24, amount), damping: mix(10.5, 8, amount) },
      leanStiffness: mix(1, 0.5, amount),
    };
  }

  override jump(power: number) {
    if (this.amount <= 0.5) return power;
    this.height.velocity += power * 0.3;
    return null;
  }

  override get extraStretch() {
    return this.height.velocity * 0.0012 * this.amount;
  }

  override follow(dt: number, wish: Wish) {
    const { springs, time } = this.motion;
    const turning = springs.yaw.velocity + springs.turn.velocity;
    this.height.pull(HOVER_HEIGHT + Math.sin(time * 1.55) * 3.2 + ((wish.stretch ?? 1) - 1) * 55, 26, 4.6, dt);
    this.drift.pull(Math.sin(time * 0.62) * 6 + springs.lean.value * 5, 14, 5, dt);
    const { aside, front } = this.hem.left;
    aside.pull(clamp(-this.drift.velocity * 0.022 - springs.lean.velocity * 0.09 - turning * 0.06, -0.42, 0.42), 34, 6, dt);
    front.pull(clamp(-springs.pitch.velocity * 0.1, -0.3, 0.3), 34, 6, dt);
    this.hem.mirrorLeft();
  }

  override shape(pose: Pose) {
    const { settings } = this.motion;
    pose.height = mix(pose.height, Math.max(3, this.height.value), this.amount);
    pose.drift = this.drift.value * settings.movement * this.amount;
    pose.loose = this.hem.bends(this.motion);
    pose.ripple.amount = 3.2 * this.amount * settings.wobble;
  }
}

