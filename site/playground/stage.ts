import type { Dangotchi } from "dangotchi";
import { png } from "dangotchi/png";
import type { ActionName } from "../../src/motion/actions";
import { oneAtATime } from "../acting";
import { crowd, introduce, strangers } from "../crowd";
import { button, find, fromKeyboard, make } from "../dom";
import { keepAvatar, onChange, state } from "../state";

const CROWD_SIZE = 7;
const PNG_SIZE = 1024;

const portrait = find("portrait");
const nameField = find<HTMLInputElement>("name");
const onStage = keepAvatar(portrait.querySelector("canvas")!);
export const star = (): Dangotchi => onStage.avatar;
const turns = oneAtATime(star, find<HTMLInputElement>("keep-going"));
export const stopActing = turns.stop;

function showStar() {
  const { name, ...look } = state;
  if (!onStage.show(name, look)) return;
  stopActing();
  portrait.classList.remove("arriving");
  void portrait.offsetWidth;
  portrait.classList.add("arriving");
  if (document.activeElement === nameField) star().follow(nameField);
}

const labels: Record<ActionName, string> = {
  poke: "Poke",
  cheer: "Cheer",
  wince: "Wince",
  greet: "Greet",
  listening: "Listen",
  thinking: "Think",
  talking: "Talk",
  asking: "Ask",
  waiting: "Wait",
  sleep: "Sleep",
};

function addActions() {
  for (const [action, label] of Object.entries(labels) as [ActionName, string][]) {
    const element = button(label, () => turns.act(element, action));
    element.ariaPressed = "false";
    find("actions").append(element);
  }
}

async function save() {
  const { name, marks: _, cursor: __, interactive: ___, still: ____, ...look } = state;
  const file = await png(name, { ...look, size: PNG_SIZE });
  const link = make("a", { href: URL.createObjectURL(new Blob([file], { type: "image/png" })), download: `${name}.png` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function setUpStage() {
  addActions();
  onChange(showStar);
  find("crowd").append(...crowd(strangers(CROWD_SIZE)));
  portrait.onclick = fromKeyboard(() => star().poke());
  nameField.onfocus = () => star().follow(nameField);
  nameField.onblur = () => star().follow(null);
  find("shuffle").onclick = () => introduce(strangers(1)[0]!);
  find("download").onclick = save;
}
