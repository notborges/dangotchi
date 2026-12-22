import { character as characterFor, type Character } from "../character/character";
import { Motion } from "../motion/motion";
import { restingPose } from "../motion/pose";
import { Settling } from "../motion/settling";
import { resolve, type Defaults, type LookOptions } from "../options";
import { letTouch, watchHover } from "./handling";
import { setLabel } from "./label";
import { hover, join, leave, rouse, type Member } from "./loop";

export interface DangotchiOptions extends LookOptions, Defaults {
  /** What screen readers say: the name by default, or false where the name is already written next to it. */
  label?: string | false;
}

export interface Reactions {
  /** Something worked. */
  cheer(): void;
  /** Something went wrong. */
  wince(): void;
  poke(): void;
  /** Something is taking its time. It gets bored, and in the end nods off. */
  waiting(on: boolean): void;
  sleep(on: boolean): void;
  /** Watches an element, or the typing in a text field. Only the position is used, never the text. */
  follow(element: Element | null): void;
  /** Turns away from an element, such as a password field. */
  lookAway(element: Element | null): void;
}

export interface Dangotchi extends Reactions {
  readonly character: Character;
  update(options: Omit<DangotchiOptions, "body">): void;
  remove(): void;
}

/** Brings a canvas to life. The same name always gives the same character. */
export function dangotchi(canvas: HTMLCanvasElement, name: string, options: DangotchiOptions = {}): Dangotchi {
  const character = characterFor(name, options.body);
  const motion = new Motion(character);
  const member: Member = {
    canvas,
    context: canvas.getContext("2d")!,
    character,
    motion,
    settling: new Settling(restingPose(character), resolve(options).still ? 0 : 1),
    options,
    following: null,
    avoiding: null,
    isVisible: true,
    isInteractive: false,
    isHovered: false,
    drawnAt: 0,
    stillKey: "",
  };
  const label = () => setLabel(canvas, member.options.label ?? name);
  label();
  const isInteractive = () => resolve(member.options).interactive;
  letTouch(canvas, motion, isInteractive, () => rouse(member));
  watchHover(canvas, isInteractive, (at) => hover(member, at));
  join(member);

  const react = (change: () => void) => {
    change();
    rouse(member);
  };

  return {
    character,
    update(changes) {
      member.options = { ...member.options, ...changes };
      label();
      rouse(member);
    },
    remove: () => leave(member),
    cheer: () => react(() => motion.cheer()),
    wince: () => react(() => motion.wince()),
    poke: () => react(() => motion.poke()),
    waiting: (on) => react(() => motion.waiting(on)),
    sleep: (on) => react(() => motion.sleep(on)),
    follow: (element) => react(() => (member.following = element)),
    lookAway: (element) => react(() => (member.avoiding = element)),
  };
}
