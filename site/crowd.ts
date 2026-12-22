import type { DangotchiOptions } from "dangotchi";
import { make } from "./dom";
import { change, keepAvatar, onChange, state } from "./state";

const names = [
  ..."Kate Ivan Luna Ravi Clara Lucy Hugo Mia Noah Vera Omar Rosa Finn Aiko Theo Zoe".split(" "),
  ..."Sam Ines Jack Tara Emil Bea Yuri Gita Paul Dora Will Nina Leo Maya Otis Iris".split(" "),
];

export const strangers = (count: number) =>
  names.filter((name) => name !== state.name).sort(() => Math.random() - 0.5).slice(0, count);
export const introduce = (name: string) => change({ name, body: undefined, color: undefined });

/** People to swap places with. */
export function crowd(firstNames: string[], options: DangotchiOptions = {}) {
  const members = firstNames.map((name) => {
    const canvas = make("canvas");
    const label = make("span", { textContent: name });
    const member = { name, label, slot: keepAvatar(canvas), element: make("button", { type: "button" }, canvas, label) };
    member.element.onclick = () => {
      const next = member.name;
      if (state.name.trim()) member.name = state.name;
      introduce(next);
    };
    return member;
  });
  onChange(() => {
    const present = members.map(({ name }) => name);
    for (const member of members) {
      if (member.name === state.name) member.name = strangers(names.length).find((name) => !present.includes(name))!;
      member.label.textContent = member.name;
      member.slot.show(member.name, { finish: state.finish, advanced: state.advanced, social: true, label: false, ...options });
    }
  });
  return members.map(({ element }) => element);
}
