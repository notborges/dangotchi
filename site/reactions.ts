import type { ActionName } from "../src/motion/actions";
import { oneAtATime } from "./acting";
import { find, make } from "./dom";
import { keepAvatar, onChange, state } from "./state";

const whenTo: Record<ActionName, string> = {
  poke: "When someone clicks it.",
  cheer: "When something works.",
  wince: "When something fails.",
  greet: "When someone arrives.",
  listening: "While someone writes or talks.",
  thinking: "While it works on an answer.",
  talking: "While its answer comes in.",
  asking: "When it needs your answer.",
  waiting: "While something loads.",
  sleep: "When nobody is around.",
};

function callButton(code: string, when: string) {
  const name = make("b", { textContent: code });
  const element = make("button", { type: "button", ariaPressed: "false" }, name, make("span", { textContent: when }));
  find("calls").append(element);
  return { name, element };
}

export function setUpReactions() {
  const slot = keepAvatar(find<HTMLCanvasElement>("actor"));
  const keepGoing = find<HTMLInputElement>("keep-calling");
  const turns = oneAtATime(() => slot.avatar, keepGoing);

  for (const [action, when] of Object.entries(whenTo) as [ActionName, string][]) {
    const { name, element } = callButton(`${action}()`, when);
    element.onclick = () => turns.act(element, action);
    keepGoing.addEventListener("change", () => (name.textContent = `${action}(${keepGoing.checked || ""})`));
  }
  const { element: follow } = callButton("follow(element)", "To watch someone typing.");
  follow.onclick = () => turns.hold(follow, () => slot.avatar.follow(follow), () => slot.avatar.follow(null));
  const { element: lookAway } = callButton("lookAway(element)", "To look away from a password.");
  lookAway.onclick = () => turns.hold(lookAway, () => slot.avatar.lookAway(lookAway), () => slot.avatar.lookAway(null));

  onChange(() => {
    const { name, finish, body, color, marks, advanced } = state;
    if (slot.show(name, { finish, body, color, marks, advanced, label: false })) turns.stop();
  });
}
