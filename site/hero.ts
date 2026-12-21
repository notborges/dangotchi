import { crowd } from "./crowd";
import { find, fromKeyboard, make } from "./dom";
import { keepAvatar, onChange, state } from "./state";

const LEFT = ["Sam", "Emil", "Mia", "Ravi", "Clara"];
const RIGHT = ["Jack", "Finn", "Luna", "Theo", "Iris"];

/** Everyone stands on one line, the tallest in the middle. */
export function setUpHero() {
  const canvas = make("canvas");
  const host = make("button", { type: "button", className: "host", ariaLabel: "Poke" }, canvas);
  const others = crowd([...LEFT, ...RIGHT], { cursor: true });
  [...others.slice(0, LEFT.length), host, ...others.slice(LEFT.length)].forEach((element, i) => {
    element.style.setProperty("--away", String(Math.abs(i - LEFT.length)));
    find("cast").append(element);
  });

  const slot = keepAvatar(canvas);
  const field = find<HTMLInputElement>("host-name");
  onChange(() => {
    const { name, ...look } = state;
    if (slot.show(name, { ...look, label: false, background: false }) && document.activeElement === field) slot.avatar.follow(field);
  });
  host.onclick = fromKeyboard(() => slot.avatar.poke());
  field.onfocus = () => slot.avatar.follow(field);
  field.onblur = () => slot.avatar.follow(null);
}
