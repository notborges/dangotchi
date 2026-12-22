import type { Dangotchi } from "dangotchi";
import { find, make } from "./dom";
import { keepAvatar, onChange, state } from "./state";

interface Call {
  code: string;
  when: string;
  react(avatar: Dangotchi, element: HTMLElement): void;
  /** Only for the ones that last. */
  stop?(avatar: Dangotchi): void;
}

const calls: Call[] = [
  { code: "cheer()", when: "When something works.", react: (avatar) => avatar.cheer() },
  { code: "wince()", when: "When something fails.", react: (avatar) => avatar.wince() },
  { code: "poke()", when: "When someone clicks it.", react: (avatar) => avatar.poke() },
  { code: "listening(true)", when: "When someone is writing or talking to it.", react: (avatar) => avatar.listening(true), stop: (avatar) => avatar.listening(false) },
  { code: "thinking(true)", when: "While it works on an answer.", react: (avatar) => avatar.thinking(true), stop: (avatar) => avatar.thinking(false) },
  { code: "talking(true)", when: "While its answer comes in.", react: (avatar) => avatar.talking(true), stop: (avatar) => avatar.talking(false) },
  { code: "waiting(true)", when: "While something loads.", react: (avatar) => avatar.waiting(true), stop: (avatar) => avatar.waiting(false) },
  { code: "sleep(true)", when: "When nobody is around.", react: (avatar) => avatar.sleep(true), stop: (avatar) => avatar.sleep(false) },
  { code: "follow(element)", when: "To watch an element or someone typing.", react: (avatar, element) => avatar.follow(element), stop: (avatar) => avatar.follow(null) },
  { code: "lookAway(element)", when: "To look away, like from a password.", react: (avatar, element) => avatar.lookAway(element), stop: (avatar) => avatar.lookAway(null) },
];

export function setUpReactions() {
  const canvas = find<HTMLCanvasElement>("actor");
  const slot = keepAvatar(canvas);
  let stop = () => {};

  for (const { code, when, react, stop: end } of calls) {
    const element = make("button", { type: "button" }, make("b", { textContent: code }), make("span", { textContent: when }));
    if (end) element.ariaPressed = "false";
    element.onclick = () => {
      const wasOn = element.ariaPressed === "true";
      stop();
      if (wasOn) return;
      react(slot.avatar, element);
      if (!end) return;
      element.ariaPressed = "true";
      stop = () => {
        end(slot.avatar);
        element.ariaPressed = "false";
        stop = () => {};
      };
    };
    find("calls").append(element);
  }

  onChange(() => {
    const { name, finish, body, color, advanced } = state;
    if (slot.show(name, { finish, body, color, advanced, label: false })) stop();
  });
}
