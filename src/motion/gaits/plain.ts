import { clamp, mix, smoothstep } from "../../math";
import type { Pose } from "../pose";
import { Gait, type Handling } from "./gait";

export class Bounce extends Gait {
  override land(speed: number) {
    return speed > 75 ? speed * 0.68 * this.amount : 0;
  }
}

/** Too heavy to jump: it heaves itself up on one edge and drops back. */
export class Tip extends Gait {
  private angle = 0;
  private velocity = 0;
  private side = 1;

  override handling(amount: number): Partial<Handling> {
    return { firmness: 1 - amount * 0.7, leanAmount: 1 - amount * 0.7 };
  }

  override jump(power: number) {
    if (this.amount <= 0.5) return power;
    if (this.angle > 0) return null;
    const gaze = this.motion.springs.x.value;
    this.side = Math.abs(gaze) > 0.15 ? Math.sign(gaze) : -this.side;
    this.velocity = clamp(power * 0.62, 90, 165);
    this.angle = 0.01;
    return null;
  }

  override follow(dt: number) {
    if (this.angle <= 0) return;
    this.velocity -= 620 * dt;
    this.angle += this.velocity * dt;
    if (this.angle > 0) return;
    this.motion.springs.stretch.velocity -= Math.min(1.3, -this.velocity * 0.009);
    this.velocity *= -0.36;
    this.angle = this.velocity > 16 ? 0.01 : 0;
  }

  override shape(pose: Pose) {
    const { movement } = this.motion.settings;
    pose.tilt += this.angle * this.side * movement;
    pose.drift = this.angle * this.side * 0.45 * movement;
  }
}

export class Flip extends Gait {
  private progress = 0;
  private side = 1;

  override jump(power: number) {
    if (this.amount <= 0.5) return power;
    if (this.motion.air.grounded < 0.5) return null;
    this.side = this.motion.springs.x.value < 0 ? -1 : 1;
    return Math.max(power, 305);
  }

  override follow() {
    const { height, velocity, push } = this.motion.air;
    this.progress = this.amount > 0.5 && height > 0 ? clamp(0.5 - velocity / (2 * push), 0, 1) : 0;
  }

  override shape(pose: Pose) {
    pose.tilt += this.side * 360 * smoothstep(0, 1, this.progress);
  }
}

export class Rock extends Gait {
  override handling(amount: number): Partial<Handling> {
    const { slowness, isActing } = this.motion;
    // Waving in time with its own rocking would throw it over.
    const damping = isActing ? 6 : 2.6;
    return {
      tilt: { stiffness: mix(70 * slowness, 52, amount), damping: mix(9, damping, amount) },
      leanAmount: 1 - amount * 0.7,
      tiltFromLean: 8 * amount,
    };
  }

  override land(speed: number) {
    const { springs, character, settings } = this.motion;
    springs.tilt.velocity += character.side * speed * 0.32 * this.amount * settings.movement;
    return 0;
  }
}

export class Balance extends Rock {
  override get extraTilt() {
    const { time } = this.motion;
    return (Math.sin(time * 1.7) * 2.2 + Math.sin(time * 2.9 + 1) * 1.4) * this.amount;
  }
}
