import { character as characterFor, inColor, type Character } from "../character/character";
import type { ActionName } from "../motion/actions";
import type { Extent } from "../motion/lasting";
import { Motion } from "../motion/motion";
import { restingPose } from "../motion/pose";
import { Settling } from "../motion/settling";
import { resolve, type Defaults, type LookOptions } from "../options";
import { letTouch } from "./handling";
import { setLabel } from "./label";
import { join, leave, rouse, type Member } from "./loop";
import { Orders } from "./orders";
import { reactionsOf, type Performer, type Reactions } from "./reactions";

export interface DangotchiOptions extends LookOptions, Defaults {
  /** What screen readers say: the name by default, or false where the name is already written next to it. */
  label?: string | false;
}

export interface Dangotchi extends Reactions {
  readonly character: Character;
  update(options: Omit<DangotchiOptions, "body">): void;
  remove(): void;
}

export class Avatar implements Performer {
  private readonly member: Member;
  private readonly touching = new AbortController();

  constructor(
    private readonly canvas: HTMLCanvasElement,
    private readonly name: string,
    options: DangotchiOptions,
    private readonly orders = new Orders(),
  ) {
    const character = characterFor(name, options.body);
    const motion = new Motion(character, orders.lasting);
    this.member = {
      canvas,
      context: canvas.getContext("2d")!,
      character,
      motion,
      settling: new Settling(restingPose(character), resolve(options).still ? 0 : 1),
      options,
      orders,
      isVisible: true,
      isInteractive: false,
      isHovered: false,
      isResting: false,
      hasFailed: false,
      drawnAt: 0,
      stillKey: "",
    };
    this.label();
    letTouch(canvas, motion, { isAllowed: () => resolve(this.member.options).interactive, onPoke: () => this.rouse(), signal: this.touching.signal });
    join(this.member);
  }

  get character() {
    return inColor(this.member.character, resolve(this.member.options).color);
  }
  update(changes: DangotchiOptions) {
    this.member.options = { ...this.member.options, ...changes };
    this.label();
    this.rouse();
  }
  remove() {
    this.touching.abort();
    leave(this.member);
  }
  rouse() {
    rouse(this.member);
  }

  tell(action: ActionName, extent: Extent) {
    this.member.motion.do(action, extent);
    this.rouse();
  }
  follow(element: Element | null) {
    this.orders.following = element ?? null;
    this.rouse();
  }
  lookAway(element: Element | null) {
    this.orders.avoiding = element ?? null;
    this.rouse();
  }

  private label() {
    setLabel(this.canvas, this.member.options.label ?? this.name);
  }
}

/** Brings a canvas to life. The same name always gives the same character. */
export function dangotchi(canvas: HTMLCanvasElement, name: string, options: DangotchiOptions = {}): Dangotchi {
  const avatar = new Avatar(canvas, name, options);
  return {
    ...reactionsOf(avatar),
    get character() {
      return avatar.character;
    },
    update: (changes) => avatar.update(changes),
    remove: () => avatar.remove(),
  };
}
