import { actions, type ActionName } from "./actions";
import type { ActionMoment } from "./actions/action";
import type { Extent, Lasting } from "./lasting";
import { Clock } from "./moment";
import type { Wish } from "./pose";

type Name = ActionName | "wake";

/** What it does now: one passing thing goes first, and then whatever lasts. */
export class Agenda {
  private passing: { name: Name; secondsLeft: number } | null = null;
  private current: { name: Name; clock: Clock } | null = null;
  private isAsleep = false;

  constructor(private readonly lasting: Lasting) {}

  get isEmpty() {
    return this.passing === null && this.lasting.isEmpty;
  }

  do(name: ActionName, extent: Extent) {
    this.lasting.tell(name, extent);
    if (extent === "once") {
      this.passing = { name, secondsLeft: actions[name].seconds };
      if (actions[name].isBrief) this.current = null;
    } else if (extent) {
      if (this.passing && !actions[this.passing.name].isBrief) this.passing = null;
    } else this.stop(name);
  }

  private stop(name: ActionName) {
    if (this.passing?.name === name) this.passing = null;
    if (this.current?.name === name) this.wakeUp();
  }

  private wakeUp() {
    if (this.isAsleep) this.passing = { name: "wake", secondsLeft: actions.wake.seconds };
  }

  /** What it wants to look like right now, or null when there is nothing to do. */
  perform(dt: number, situation: Omit<ActionMoment, "seconds" | "at">, canDo: (lasting: ActionName) => boolean): Wish | null {
    const latest = this.lasting.latest(canDo);
    const name = this.passing?.name ?? latest;
    if (name !== this.current?.name) this.current = name && { name, clock: new Clock() };
    if (!this.current) {
      this.isAsleep = false;
      return null;
    }
    const { clock } = this.current;
    const wish = actions[this.current.name].play({ ...situation, seconds: clock.seconds, at: clock.at });
    this.isAsleep = wish.isAsleep ?? false;
    clock.advance(dt);
    if (this.passing && (this.passing.secondsLeft -= dt) <= 0) {
      const isOver = this.passing.name !== latest;
      this.passing = null;
      if (isOver) this.wakeUp();
    }
    return wish;
  }
}
