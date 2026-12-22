import type { Character } from "../character/character";
import { clamp, mix } from "../math";
import type { Direction } from "./moment";
import type { Wish } from "./pose";

export interface Cursor extends Direction {
  /** 0 far away, 1 right on top. */
  closeness: number;
}

const BORED_AFTER = 2.2;
const AHEAD: Direction = { x: 0, y: -0.1 };

/** What it looks at when it has nothing to do. */
export class Attention {
  target: Direction | null = null;
  private lookingAway = false;
  private stared = 0;
  /** Chosen once and kept, so it doesn't swing round whenever something crosses its middle. */
  private turnedFrom: 1 | -1 | 0 = 0;

  constructor(private readonly character: Character) {}

  get isLookingAway() {
    return this.lookingAway;
  }
  get isBusy() {
    return this.lookingAway || this.target !== null;
  }
  /** Where to look for whoever it is dealing with. */
  get toward() {
    return (!this.lookingAway && this.target) || AHEAD;
  }

  lookAway(on: boolean) {
    if (on !== this.lookingAway) this.turnedFrom = 0;
    this.lookingAway = on;
  }

  /** What it was told to look at or away from, if anything. */
  heed(time: number): Wish | null {
    this.stared = 0;
    if (this.lookingAway) {
      if (this.turnedFrom === 0) {
        this.turnedFrom = this.target && Math.abs(this.target.x) > 0.15 ? (this.target.x < 0 ? -1 : 1) : this.character.side;
      }
      return { x: 0, y: -0.1, turn: -this.turnedFrom * 1.9, joy: 0 };
    }
    return this.target && this.regard({ ...this.target, closeness: 0.4 }, {}, time);
  }

  notice(cursor: Cursor, wish: Wish, time: number, dt: number): Wish {
    this.stared = cursor.closeness > 0.5 ? this.stared + dt : 0;
    return this.regard(cursor, { ...wish, turn: 0 }, time);
  }

  ignore() {
    this.stared = this.turnedFrom = 0;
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
