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
  stopReacting();
  portrait.classList.remove("arriving");
  void portrait.offsetWidth;
  portrait.classList.add("arriving");
  if (document.activeElement === nameField) star().follow(nameField);
}

let stopReacting = () => {};

/** One at a time. The ones that last until they are told to stop only get a few seconds here. */
function addReactions() {
  const once = (label: string, react: () => void) =>
    button(label, () => {
      stopReacting();
      react();
    });
  const lasting = (label: string, seconds: number, react: (avatar: Dangotchi, on: boolean) => void) => {
    const element = once(label, () => {
      const avatar = star();
      react(avatar, true);
      element.classList.add("playing");
      const timer = setTimeout(() => stopReacting(), seconds * 1000);
      stopReacting = () => {
        clearTimeout(timer);
        react(avatar, false);
        element.classList.remove("playing");
        stopReacting = () => {};
      };
    });
    return element;
  };
  find("reactions").append(
    once("Poke", () => star().poke()),
    once("Cheer", () => star().cheer()),
    once("Wince", () => star().wince()),
    lasting("Listen", 6, (avatar, on) => avatar.listening(on)),
    lasting("Think", 6, (avatar, on) => avatar.thinking(on)),
    lasting("Talk", 5, (avatar, on) => avatar.talking(on)),
    lasting("Wait", 10, (avatar, on) => avatar.waiting(on)),
    lasting("Sleep", 6, (avatar, on) => avatar.sleep(on)),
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
