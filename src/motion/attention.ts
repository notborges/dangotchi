import type { Character } from "../character/character";
import { temperaments } from "../character/temperaments";
import { clamp, mix } from "../math";
import type { Wish } from "./pose";
import { tasks, type TaskName } from "./tasks";

/** A direction from its own middle, -1 to 1 each way. */
export interface Direction {
  x: number;
  y: number;
}
export interface Cursor extends Direction {
  /** 0 far away, 1 right on top. */
  closeness: number;
}

const WAIT_BEFORE_DOZING = 5;
const BORED_AFTER = 2.2;
const AHEAD: Direction = { x: 0, y: -0.1 };

export class Attention {
  target: Direction | null = null;
  private lookingAway = false;
  private waited: number | null = null;
  private slept: number | null = null;
  /** The last one it was told to do comes first. */
  private doing: { task: TaskName; seconds: number }[] = [];
  private stared = 0;
  /** Chosen once and kept, so it doesn't swing round whenever something crosses its middle. */
  private turnedFrom: 1 | -1 | 0 = 0;
  drowsiness = 0;

  constructor(private readonly character: Character) {}

  get isBusy() {
    return this.lookingAway || this.target !== null || this.doing.length > 0 || this.waited !== null || this.slept !== null;
  }

  lookAway(on: boolean) {
    if (on !== this.lookingAway) this.turnedFrom = 0;
    this.lookingAway = on;
  }

  do(task: TaskName, on: boolean) {
    if (on && this.doing.at(-1)?.task === task) return;
    this.doing = this.doing.filter((each) => each.task !== task);
    if (on) this.doing.push({ task, seconds: 0 });
  }

  /** Returns true if it has to wake up. */
  wait(on: boolean) {
    const dozedOff = !on && (this.waited ?? 0) > 8;
    this.waited = on ? (this.waited ?? 0) : null;
    return dozedOff;
  }

  /** Returns true if it has to wake up. */
  sleep(on: boolean) {
    const wasAsleep = !on && (this.slept ?? 0) > 2.5;
    this.slept = on ? (this.slept ?? 0) : null;
    return wasAsleep;
  }

  snapOut() {
    this.waited = this.slept = null;
    this.do("thinking", false);
  }

  pass(dt: number) {
    if (this.waited !== null) this.waited += dt * (this.character.temperament === "sleepy" ? 1.8 : 1);
    if (this.slept !== null) this.slept += dt;
    const current = this.doing.at(-1);
    if (current) current.seconds += dt;
  }

  occupied(time: number): Wish {
    this.stared = 0;
    this.drowsiness = 0;
    const { side } = this.character;
    const current = this.doing.at(-1);
    if (this.lookingAway) {
      if (this.turnedFrom === 0) this.turnedFrom = this.target && Math.abs(this.target.x) > 0.15 ? (this.target.x < 0 ? -1 : 1) : side;
      return { x: 0, y: -0.1, turn: -this.turnedFrom * 1.9, joy: 0 };
    }
    if (current) return tasks[current.task]({ seconds: current.seconds, character: this.character, toward: this.target ?? AHEAD });
    if (this.target) return this.regard({ ...this.target, closeness: 0.4 }, {}, time);
    if (this.waited !== null) {
      const t = this.waited;
      this.drowsiness = clamp((t - WAIT_BEFORE_DOZING) / 4.5, 0, 1);
      if (t >= WAIT_BEFORE_DOZING) return this.nodOff();
      return { x: Math.sin(t * 1.5) * 0.9 * side, y: -0.5 + Math.sin(t * 0.9) * 0.3, tilt: Math.sin(t * 1.5) * 4, joy: 0 };
    }
    this.drowsiness = clamp(this.slept! / 3, 0, 1);
    return this.nodOff();
  }

  notice(cursor: Cursor, wish: Wish, time: number, dt: number): Wish {
    this.drowsiness = 0;
    this.stared = cursor.closeness > 0.5 ? this.stared + dt : 0;
    return this.regard(cursor, { ...wish, turn: 0 }, time);
  }

  ignore() {
    this.drowsiness = this.stared = this.turnedFrom = 0;
  }

  private nodOff(): Wish {
    const { side, temperament } = this.character;
    const depth = this.drowsiness;
    return {
      x: side * 0.3 * depth,
      y: depth * 0.6,
      lid: mix(temperaments[temperament].eyes.lid, 0.85, Math.min(1, depth * 1.3)),
      shut: depth > 0.75 ? 1 : 0,
      stretch: 1 - depth * 0.08,
      tilt: side * depth * 8,
      lean: side * depth * 0.35,
      joy: 0,
      squint: 0,
    };
  }

  private regard({ x, y, closeness }: Cursor, wish: Wish, time: number): Wish {
    const { temperament } = this.character;
    const mayChangeSides =
      this.turnedFrom === 0 ||
      (temperament === "grumpy" && this.stared <= BORED_AFTER) ||
      (temperament === "shy" && x * this.turnedFrom < -0.35);
    if (mayChangeSides) this.turnedFrom = x < 0 ? -1 : 1;
    const from = this.turnedFrom;
    const near = clamp((closeness - 0.35) / 0.5, 0, 1);

    switch (temperament) {
      case "shy":
        if (near <= 0.2) return { ...wish, x: x * 0.7, y, lid: 0.05 };
        return { ...wish, x: -from * 0.9, y: 0.55, lean: -from * near, stretch: 1 - near * 0.17, slope: -0.9, shut: near > 0.9 ? 1 : 0 };
      case "sleepy":
        return { ...wish, x: x * 0.6, y: y * 0.6, lid: mix(0.6, 0.38, near), shut: 0, uneven: near * 0.08 };
      case "grumpy":
        if (this.stared > BORED_AFTER) return { ...wish, x: 0, y: 0.1, turn: -from * 2.7, lid: 0.5 };
        return { ...wish, x, y, slope: 0.75 + near * 0.35, lid: 0.25 + near * 0.12 };
      case "nervous":
        return {
          ...wish,
          x,
          y,
          eyeScale: 1 + near * 0.16,
          lean: -x * near * 0.7 + Math.sin(time * 48) * near * 0.16,
          slope: -0.15 - near * 0.4,
        };
      case "suspicious":
        return { ...wish, x, y, lid: 0.04 + near * 0.26, squint: 0.52 + near * 0.1, lean: -x * near * 0.5 };
      case "cheerful":
        return { ...wish, x, y, joy: near > 0.25 ? 1 : 0, lean: x * 0.5, tilt: Math.sin(time * 7) * 5 * near };
      case "dreamy":
        return { ...wish, x: x * 0.7, y: y * 0.7, joy: near > 0.4 ? 1 : 0 };
      default:
        return { ...wish, x, y, lean: x * (0.5 + near * 0.5), stretch: 1 + near * 0.06, eyeScale: 1 + near * 0.14, tilt: x * near * 6 };
    }
  }
}
