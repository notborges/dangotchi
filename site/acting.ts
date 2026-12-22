import type { Dangotchi } from "dangotchi";
import { actions, type ActionName } from "../src/motion/actions";
import { state } from "./state";

interface Turn {
  button: HTMLButtonElement;
  action?: ActionName;
  end(): void;
  timer?: ReturnType<typeof setTimeout>;
}

/** One thing at a time, its button lit until it is over. Actions happen once, or go on until stopped while `keepGoing` is on. */
export function oneAtATime(avatar: () => Dangotchi, keepGoing: HTMLInputElement) {
  let turn: Turn | null = null;

  const stop = () => {
    if (!turn) return;
    const { button, end, timer } = turn;
    turn = null;
    clearTimeout(timer);
    button.ariaPressed = "false";
    end();
  };
  const start = (next: Turn) => {
    stop();
    turn = next;
    next.button.ariaPressed = "true";
  };
  const isKept = (button: HTMLButtonElement) => turn?.button === button && turn.timer === undefined;

  keepGoing.addEventListener("change", () => {
    if (!turn?.action) return;
    if (!keepGoing.checked) return stop();
    clearTimeout(turn.timer);
    turn.timer = undefined;
    avatar()[turn.action](true);
  });

  return {
    stop,
    act(button: HTMLButtonElement, action: ActionName) {
      if (isKept(button)) return stop();
      start({ button, action, end: () => avatar()[action](false) });
      if (keepGoing.checked) return avatar()[action](true);
      avatar()[action]();
      turn!.timer = setTimeout(stop, (actions[action].seconds / (state.advanced.energy ?? 1)) * 1000);
    },
    /** For what has no end of its own. */
    hold(button: HTMLButtonElement, begin: () => void, end: () => void) {
      if (isKept(button)) return stop();
      start({ button, end });
      begin();
    },
  };
}
