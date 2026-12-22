import { clamp, random, smoothstep } from "../../math";
import type { Pose, Wish } from "../pose";
import { Spring } from "../spring";
import { Gait, LooseParts, type Jolt, type Surroundings } from "./gait";

const AIM_SECONDS = 0.85;
const POUNCE = 255;

/** Gets down low, wiggles to line it up, then pounces. */
export class Stalk extends Gait {
  private readonly ears = new LooseParts();
  private readonly drift = new Spring();
  private untilTwitch = random(1, 5);
  private untilPounce = random(3, 9);
  private aim = 0;
  private isAiming = false;

  private get isIdling() {
    const { isBusy, whim } = this.motion;
    return !isBusy && (whim === null || whim === "look" || whim === "glance");
  }

  override get crouchSeconds() {
    return this.isAiming ? AIM_SECONDS : 0.1;
  }

  override jump(power: number) {
    const { motion } = this;
    this.isAiming = false;
    if (this.amount <= 0.5 || !(this.isIdling || motion.whim === "bounce")) return power;
    if (motion.air.grounded < 0.8) return null;
    const gaze = motion.springs.x.value;
    this.aim = Math.abs(gaze) > 0.15 ? clamp(gaze * 1.4, -1, 1) : motion.character.side * 0.6;
    this.isAiming = true;
    return Math.max(power, POUNCE);
  }

  override plan(dt: number, wish: Wish, { cursorCloseness }: Surroundings) {
    if (this.amount <= 0.5) return wish;
    const wasAiming = this.isAiming && this.motion.air.crouch > 0;
    this.untilPounce -= dt * (cursorCloseness > 0.45 ? 2.5 : 1);
    if (this.untilPounce < 0 && this.isIdling && this.motion.character.temperament !== "sleepy") {
      this.untilPounce = random(7, 14);
      this.motion.jump(POUNCE);
    }
    if (!wasAiming) return wish;
    return { ...wish, x: this.aim * 0.9, y: 0.15, eyeScale: 1.14, lid: 0, joy: 0, shut: 0, tilt: 0, lean: 0 };
  }

  override takeOff() {
    if (!this.isAiming) return;
    this.isAiming = false;
    this.drift.velocity += this.aim * 95;
  }

  override follow(dt: number, _wish: Wish, jolt: Jolt) {
    const { springs } = this.motion;
    this.untilTwitch -= dt;
    if (this.untilTwitch < 0) {
      this.untilTwitch = random(1.5, 5);
      this.ears.randomEar().aside.velocity += random(6, 9) * (Math.random() < 0.5 ? -1 : 1);
    }
    const flat = this.isAiming ? 0.3 : clamp(springs.slope.value, 0, 1) * 0.25 + clamp(springs.lid.value, 0, 1) * 0.2;
    for (const [side, { aside, front }] of [[-1, this.ears.left], [1, this.ears.right]] as const) {
      aside.velocity += side * jolt.up * 0.02 - jolt.lean * 0.08;
      aside.pull(side * flat, 320, 17, dt);
      front.pull(-flat, 320, 17, dt);
      aside.value = clamp(aside.value, -0.42, 0.42);
      front.value = clamp(front.value, -0.42, 0.42);
    }
    this.drift.pull(0, 34, 9, dt);
  }

  override shape(pose: Pose) {
    const { movement } = this.motion.settings;
    pose.loose = this.ears.bends(this.motion);
    pose.drift = this.drift.value * movement * this.amount;
    const { crouch } = this.motion.air;
    if (!this.isAiming || crouch <= 0) return;
    const aimed = AIM_SECONDS - crouch;
    const wiggle = Math.sin(aimed * 25) * smoothstep(0, 0.3, aimed - 0.15) * smoothstep(0, 0.1, crouch) * this.amount * movement;
    pose.lean += wiggle * 0.34;
    pose.tilt += wiggle * 2.4;
  }
}
