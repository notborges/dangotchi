import { button, find, make, option } from "./dom";
import { highlighted, snippets, type Platform } from "./snippets";
import { onChange } from "./state";

export function copyButton(label: string, read: () => string) {
  const element = button(label, async () => {
    await navigator.clipboard.writeText(read());
    element.textContent = "Copied";
    setTimeout(() => (element.textContent = label), 1500);
  });
  element.className = "pill strong";
  return element;
}

/** The same example for every platform, kept up to date with what is on screen. Returns a way to refresh it. */
export function codeExamples(host: HTMLElement, group: string, write: (platform: Platform) => string) {
  let platform: Platform = "HTML";
  const code = make("code");
  const show = () => code.replaceChildren(...highlighted(write(platform)));
  const chips = make("div", { className: "chips", role: "radiogroup", ariaLabel: "Where you use it" });
  for (const each of Object.keys(snippets) as Platform[]) {
    const { input, element } = option(`${group}-platform`, each, () => {
      platform = each;
      show();
    }, each);
    input.checked = each === platform;
    chips.append(element);
  }
  host.append(chips, make("pre", {}, code), copyButton("Copy", () => code.textContent!));
  onChange(show);
  return show;
}

export const showCode = (id: string, code: string) => find(id).replaceChildren(...highlighted(code));
