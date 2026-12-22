import { actionNames, type ActionName } from "../motion/actions";
import type { Extent } from "../motion/lasting";

/** `true` and `false` turn it on and off. The event of a click means once, like nothing at all. */
export type On = boolean | { readonly type: string };

/**
 * `cheer()` does it once. `cheer(true)` keeps going until `cheer(false)`. When several are on, it does the latest one,
 * and goes back to the one before when that is turned off.
 */
export interface Reactions {
  /** Somebody touched it. */
  poke(on?: On): void;
  /** Something worked. */
  cheer(on?: On): void;
  /** Something went wrong. */
  wince(on?: On): void;
  /** Someone has arrived. */
  greet(on?: On): void;
  /** Someone is talking or writing to it. */
  listening(on?: On): void;
  /** It is working on an answer. */
  thinking(on?: On): void;
  /** Its answer is coming in. */
  talking(on?: On): void;
  /** It needs something from you, such as an approval. */
  asking(on?: On): void;
  /** Something is taking its time. It gets bored, and in the end nods off. */
  waiting(on?: On): void;
  sleep(on?: On): void;
  /** Watches an element, or the typing in a text field. Only the position is used, never the text. */
  follow(element: Element | null): void;
  /** Turns away from an element, such as a password field. */
  lookAway(element: Element | null): void;
}

/** Whoever all of that is passed on to. */
export interface Performer {
  tell(action: ActionName, extent: Extent): void;
  follow(element: Element | null): void;
  lookAway(element: Element | null): void;
}

/** `thinking(undefined)` means off and `thinking()` means once, so it takes the arguments as they came. */
export function extentOf(args: readonly unknown[]): Extent {
  const [on] = args;
  const isEvent = typeof on === "object" && on !== null;
  return args.length === 0 || isEvent ? "once" : Boolean(on);
}

export const reactionsOf = (performer: Performer): Reactions => ({
  ...(Object.fromEntries(actionNames.map((action) => [action, (...args: unknown[]) => performer.tell(action, extentOf(args))])) as Pick<
    Reactions,
    ActionName
  >),
  follow: (element) => performer.follow(element),
  lookAway: (element) => performer.lookAway(element),
});
