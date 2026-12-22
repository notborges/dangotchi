/** A direction from its own middle, -1 to 1 each way. */
export interface Direction {
  x: number;
  y: number;
}

/** Parts of the body that a behaviour can give a push, after which they spring back by themselves. */
export type Nudgeable = "stretch" | "nod" | "lean" | "tilt";

/** What every behaviour knows and can do, besides asking for a pose. */
export interface Moment {
  /** Since it started. */
  seconds: number;
  side: 1 | -1;
  /** Runs `action` once, when `seconds` gets there. */
  at(seconds: number, action: () => void): void;
  jump(power: number): void;
  twirl(direction: number): void;
  nudge(part: Nudgeable, speed: number): void;
}

/** Keeps the time of one behaviour. */
export class Clock {
  seconds = 0;
  private before = -1;

  advance(dt: number) {
    this.before = this.seconds;
    this.seconds += dt;
  }
  readonly at: Moment["at"] = (seconds, action) => {
    if (this.before < seconds && seconds <= this.seconds) action();
  };
}
