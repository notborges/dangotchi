import type { Dangotchi } from "dangotchi";
import { png } from "dangotchi/png";
import { crowd, introduce, strangers } from "../crowd";
import { button, find, fromKeyboard, make } from "../dom";
import { keepAvatar, onChange, state } from "../state";

const CROWD_SIZE = 7;
const PNG_SIZE = 1024;

const portrait = find("portrait");
const nameField = find<HTMLInputElement>("name");
const onStage = keepAvatar(portrait.querySelector("canvas")!);
export const star = (): Dangotchi => onStage.avatar;

function showStar() {
  const { name, ...look } = state;
  if (!onStage.show(name, look)) return;
  for (const each of find("reactions").querySelectorAll("[aria-pressed]")) each.ariaPressed = "false";
  portrait.classList.remove("arriving");
  void portrait.offsetWidth;
  portrait.classList.add("arriving");
  if (document.activeElement === nameField) star().follow(nameField);
}

function addReactions() {
  const lasting = (label: string, react: (on: boolean) => void) => {
    const element = button(label, () => {
      const on = element.ariaPressed !== "true";
      element.ariaPressed = String(on);
      react(on);
    });
    element.ariaPressed = "false";
    return element;
  };
  find("reactions").append(
    button("Poke", () => star().poke()),
    button("Cheer", () => star().cheer()),
    button("Wince", () => star().wince()),
    lasting("Listening", (on) => star().listening(on)),
    lasting("Thinking", (on) => star().thinking(on)),
    lasting("Talking", (on) => star().talking(on)),
    lasting("Waiting", (on) => star().waiting(on)),
    lasting("Sleep", (on) => star().sleep(on)),
  );
}

async function save() {
  const { name, cursor: _, interactive: __, still: ___, ...look } = state;
  const file = await png(name, { ...look, size: PNG_SIZE });
  const link = make("a", { href: URL.createObjectURL(new Blob([file], { type: "image/png" })), download: `${name}.png` });
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

export function setUpStage() {
  addReactions();
  onChange(showStar);
  find("crowd").append(...crowd(strangers(CROWD_SIZE)));
  portrait.onclick = fromKeyboard(() => star().poke());
  nameField.onfocus = () => star().follow(nameField);
  nameField.onblur = () => star().follow(null);
  find("shuffle").onclick = () => introduce(strangers(1)[0]!);
  find("download").onclick = save;
}
