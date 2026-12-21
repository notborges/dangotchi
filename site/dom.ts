export const find = <T extends HTMLElement = HTMLElement>(id: string) => document.getElementById(id) as T;

export function make<K extends keyof HTMLElementTagNameMap>(
  tag: K,
  properties: Partial<HTMLElementTagNameMap[K]> = {},
  ...children: (Node | string)[]
): HTMLElementTagNameMap[K] {
  const element = document.createElement(tag);
  Object.assign(element, properties);
  element.append(...children);
  return element;
}

export const button = (label: string, onclick: () => void) => make("button", { type: "button", textContent: label, onclick });

/** The mouse is taken care of by the avatar itself. */
export const fromKeyboard = (act: () => void) => ({ detail }: MouseEvent) => {
  if (detail === 0) act();
};

/** One of several, drawn however `children` look. */
export function option(group: string, label: string, onPick: () => void, ...children: (Node | string)[]) {
  const input = make("input", { type: "radio", name: group, ariaLabel: label, onchange: onPick });
  return { input, element: make("label", { title: label }, input, ...children) };
}

export const capitalized = (text: string) => text[0]!.toUpperCase() + text.slice(1);
