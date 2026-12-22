import { mix } from "../../math";
import type { Wish } from "../pose";
import { Gait, type Facing, type Handling } from "./gait";

const SHUFFLING = 9;

/** Sits still while its eyes go ahead, then turns to face them in a single leap. */
export class Leap extends Gait {
  private facing = { yaw: 0, turn: 0 };
  private restless = 0;

  override handling(amount: number): Partial<Handling> {
    return {
      yaw: { stiffness: 1 + amount, damping: 1 + amount * 0.4 },
      turn: { stiffness: mix(42, 165, amount), damping: mix(10.5, 22, amount) },
      leanAmount: 1 - amount * 0.5,
      crouchDepth: amount,
    };
  }

  override get crouchSeconds() {
    return mix(0.1, 0.26, this.amount);
  }

  override jump(power: number) {
    if (this.amount === 0) return power;
    if (this.motion.air.grounded < (this.motion.isActing ? 0.1 : 0.7)) return null;
    return mix(power, Math.max(power, 325), this.amount);
  }

  override plan(dt: number, wish: Wish) {
    if (this.amount === 0) return wish;
    const { motion } = this;
    const { yaw, turn } = motion.wantedFacing(wish);
    if (motion.isActing) this.shuffle(dt, { yaw, turn });
    const off = Math.abs(yaw - this.facing.yaw) + Math.abs(turn - this.facing.turn);
    const isFarOff = off > 2;
    this.restless = off > 0.3 && !motion.isHeld ? this.restless + dt : 0;
    if (this.restless > 0.3 && motion.air.grounded > (isFarOff ? 0.7 : 1.9)) motion.jump(isFarOff ? 345 : 300);
    return wish;
  }

  /** What it was told to do comes first, so it turns without a leap. */
  private shuffle(dt: number, { yaw, turn }: Omit<Facing, "pitch">) {
    if (this.motion.air.grounded === 0) return;
    const share = Math.min(1, dt * SHUFFLING);
    this.facing.yaw += (yaw - this.facing.yaw) * share;
    this.facing.turn += (turn - this.facing.turn) * share;
  }

  override face(_dt: number, wanted: Facing): Facing {
    return { ...wanted, yaw: mix(wanted.yaw, this.facing.yaw, this.amount), turn: mix(wanted.turn, this.facing.turn, this.amount) };
  }

  override turnedByHand(turn: number) {
    this.facing.turn = turn;
  }

  override takeOff({ yaw, turn }: Facing) {
    this.facing = { yaw, turn };
  }
}
