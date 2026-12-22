import { clamp, mix, smoothstep } from "../math";
import type { Pose } from "./pose";

const FULL_TURN = Math.PI * 2;
const WAKE_SECONDS = 0.3;
const SETTLE_SECONDS = 0.6;

/** Goes back and forth between holding still and moving, without a jump. */
export class Settling {
  private turns = 0;
  private ripples = 0;

  constructor(
    private readonly resting: Pose,
    private liveliness: number,
  ) {}

  get isDone() {
    return this.liveliness === 0;
  }

  between(live: Pose, isAwake: boolean, seconds: number): Pose {
    const { resting } = this;
    if (this.liveliness === 0 || this.liveliness === 1) {
      this.turns = fullTurnsBetween(resting.yaw, live.yaw);
      this.ripples = fullTurnsBetween(resting.ripple.phase, live.ripple.phase);
    }
    const isSettling = !isAwake && (this.liveliness < 1 || isUpright(live));
    this.liveliness = clamp(this.liveliness + (isSettling ? -seconds / SETTLE_SECONDS : seconds / WAKE_SECONDS), 0, 1);
    if (this.liveliness === 1) return live;
    const near = { ...live, yaw: live.yaw - this.turns, ripple: { ...live.ripple, phase: live.ripple.phase - this.ripples } };
    return blend(resting, near, smoothstep(0, 1, this.liveliness));
  }
}

const fullTurnsBetween = (from: number, to: number) => Math.round((to - from) / FULL_TURN) * FULL_TURN;

/** Settling in the middle of a spin or a roll would look like it changed its mind. */
const isUpright = ({ yaw, tilt }: Pose) => Math.cos(yaw) > 0.7 && Math.abs(tilt) < 20;

function blend<T>(from: T, to: T, amount: number): T {
  if (typeof from === "number") return mix(from, to as number, amount) as T;
  if (typeof from !== "object" || from === null || typeof to !== "object" || to === null) return to;
  if (Array.isArray(from)) return from.map((each, i) => blend(each, (to as unknown[])[i], amount)) as T;
  return Object.fromEntries(Object.entries(from as object).map(([key, each]) => [key, blend(each, to[key as keyof T], amount)])) as T;
}
