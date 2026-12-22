import type { TemperamentName } from "../character/temperaments";
import { random, smoothstep } from "../math";

const CLOSING = 0.075;
const CLOSED = 0.115;
const DURATION = 0.275;

export class Blinking {
  private untilNext = random(0.5, 4);
  private sinceLast = 9;
  private slowness = 1;
  private isDouble = false;

  constructor(private readonly temperament: TemperamentName) {}

  /** A big change of gaze often hides behind a blink, as real ones do. Wide eyes stay open. */
  update(energyDt: number, dt: number, { gazeJumped, isStaring }: { gazeJumped: boolean; isStaring: boolean }) {
    this.untilNext -= energyDt;
    this.sinceLast += dt / this.slowness;
    if (isStaring) return;
    const isDue = this.untilNext < 0 && this.sinceLast > DURATION;
    const hidesGaze = gazeJumped && this.sinceLast > 0.8 && !this.isDouble;
    if (!isDue && !(hidesGaze && Math.random() < 0.3)) return;
    this.sinceLast = 0;
    this.slowness = this.temperament === "sleepy" || this.temperament === "dreamy" ? 1.9 : 1;
    this.isDouble = !this.isDouble && Math.random() < 0.22;
    this.untilNext = this.isDouble ? 0.24 : random(1.6, 4.8) * (this.temperament === "nervous" ? 0.45 : 1);
  }

  get closed() {
    const t = this.sinceLast;
    if (t < CLOSING) return smoothstep(0, CLOSING, t);
    if (t < CLOSED) return 1;
    return 1 - smoothstep(CLOSED, DURATION, t);
  }
}
