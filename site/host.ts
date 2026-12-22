import { character } from "dangotchi";
import { find } from "./dom";
import { change, onChange, state } from "./state";

/** Whoever is named hosts the page: every name field follows along, and the colours are theirs. */
export function setUpHost() {
  const fields = document.querySelectorAll<HTMLInputElement>("[data-name]");
  for (const field of fields) field.oninput = () => change({ name: field.value });
  onChange(() => {
    const { name } = state;
    const { body, temperament, color } = character(name, state.body);
    document.documentElement.style.setProperty("--body", state.color ?? color);
    for (const element of document.querySelectorAll("[data-traits]")) element.textContent = `A ${temperament} ${body}`;
    for (const field of fields) {
      if (document.activeElement !== field) field.value = name;
      field.style.setProperty("--letters", String(Math.max(4, field.value.length)));
    }
  });
  find("theme").onclick = () => {
    const root = document.documentElement;
    const isDark = root.dataset.theme ? root.dataset.theme === "dark" : matchMedia("(prefers-color-scheme: dark)").matches;
    root.dataset.theme = isDark ? "light" : "dark";
  };
}
