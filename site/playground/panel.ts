import { bodyNames, defaultSettings, finishes, finishNames, settingGroups, type Setting, type SettingName } from "dangotchi";
import { codeExamples, copyButton } from "../code";
import { button, capitalized, find, make, option } from "../dom";
import { literal, snippets } from "../snippets";
import { change, keepAvatar, onChange, ownBody, state } from "../state";
import { star, stopActing } from "./stage";

/** Thirty-four of them side by side would be a lot of fidgeting. */
const CALM = { still: true, hoverArea: "label", label: false } as const;
const COLORS = ["#f04e23", "#ff9f1a", "#ffd84d", "#35b85a", "#12b5cb", "#2f6bff", "#7a55ff", "#f552a8", "#ffb3cf", "#8a5a3c", "#26262b", "#ffffff"];
const HEX = /^#?((?:[\da-f]{3}){1,2})$/i;

function setUpTabs() {
  const tabs = document.querySelector<HTMLElement>(".tabs")!;
  const sections = [...document.querySelectorAll<HTMLElement>(".panel section")];
  const buttons = sections.map((section, index) => {
    const tab = button(capitalized(section.id), () => select(index));
    return Object.assign(tab, { id: `${section.id}-tab`, role: "tab" });
  });
  const select = (index: number) => {
    tabs.style.setProperty("--selected", String(index));
    sections.forEach((section, i) => (section.hidden = i !== index));
    buttons.forEach((tab, i) => {
      tab.ariaSelected = String(i === index);
      tab.tabIndex = i === index ? 0 : -1;
    });
  };
  tabs.onkeydown = ({ key }) => {
    const step = { ArrowRight: 1, ArrowLeft: -1 }[key];
    if (!step) return;
    const next = (buttons.findIndex((tab) => tab.ariaSelected === "true") + step + buttons.length) % buttons.length;
    select(next);
    buttons[next]!.focus();
  };
  tabs.style.setProperty("--count", String(buttons.length));
  tabs.append(...buttons);
  select(0);
}

function setUpLook() {
  for (const finish of finishNames) {
    const canvas = make("canvas");
    const { label } = finishes[finish];
    const { input, element } = option("finish", label, () => change({ finish }), canvas, label);
    const slot = keepAvatar(canvas);
    find("finishes").append(element);
    onChange(() => {
      input.checked = state.finish === finish;
      slot.show(state.name, { finish, body: state.body, color: state.color, advanced: state.advanced, ...CALM });
    });
  }
  for (const body of bodyNames) {
    const canvas = make("canvas");
    const pick = () => change({ body: body === ownBody() ? undefined : body });
    const { input, element } = option("body", capitalized(body), pick, canvas);
    const slot = keepAvatar(canvas);
    find("bodies").append(element);
    onChange(() => {
      input.checked = (state.body ?? ownBody()) === body;
      slot.show(state.name, { finish: state.finish, body, color: state.color, advanced: state.advanced, ...CALM });
    });
  }
  find("own-body").onclick = () => change({ body: undefined });
  onChange(() => (find("own-body").hidden = state.body === undefined));

  for (const color of COLORS) {
    const { input, element } = option("color", color, () => change({ color }));
    element.style.setProperty("--color", color);
    find("colors").append(element);
    onChange(() => (input.checked = state.color === color));
  }
  const hex = find<HTMLInputElement>("hex");
  hex.oninput = () => {
    const [, digits] = HEX.exec(hex.value.trim()) ?? [];
    if (digits) change({ color: `#${digits.toLowerCase()}` });
  };
  hex.onblur = () => (hex.value = state.color ?? "");
  find("own-color").onclick = () => change({ color: undefined });
  onChange(() => {
    find("own-color").hidden = state.color === undefined;
    if (document.activeElement !== hex) hex.value = state.color ?? "";
  });

  for (const name of ["background", "marks", "cursor", "interactive", "still"] as const) {
    const field = find<HTMLInputElement>(name);
    field.checked = state[name];
    field.onchange = () => change({ [name]: field.checked });
  }
}

function slider(name: SettingName, { label, min, max, step, default: usual }: Setting) {
  const output = make("output");
  const input = make("input", { type: "range", min: String(min), max: String(max), step: String(step) });
  const element = make("label", { className: "slider" }, make("span", { textContent: label }), output, input);
  input.oninput = () => {
    const { [name]: _, ...others } = state.advanced;
    const value = Number(input.value);
    change({ advanced: value === usual ? others : { ...others, [name]: value } });
  };
  onChange(() => {
    const value = state.advanced[name] ?? defaultSettings[name];
    input.value = output.value = String(value);
    element.style.setProperty("--filled", String((value - min) / (max - min)));
    element.classList.toggle("changed", value !== usual);
  });
  return element;
}

function setUpTune() {
  for (const [title, settings] of Object.entries(settingGroups)) {
    const sliders = Object.entries(settings).map(([name, setting]) => slider(name as SettingName, setting));
    find("sliders").append(make("h3", { textContent: title }), ...sliders);
  }
  find("reset").onclick = () => change({ advanced: {} });
  find("copy-settings").replaceWith(copyButton("Copy settings", () => literal(state.advanced, true)));
}

function setUpTry() {
  const email = find<HTMLInputElement>("email");
  const password = find<HTMLInputElement>("password");
  email.onfocus = () => star().follow(email);
  email.onblur = () => star().follow(null);
  password.onfocus = () => star().lookAway(password);
  password.onblur = () => star().lookAway(null);
  find("sign-in").onsubmit = (event) => {
    event.preventDefault();
    const isComplete = email.value !== "" && password.value !== "";
    stopActing();
    if (isComplete) star().cheer();
    else star().wince();
    find("answer").textContent = isComplete ? "You're in!" : "Fill in both fields.";
  };
}

function setUpCode() {
  const forEveryone = find<HTMLInputElement>("for-everyone");
  const refresh = codeExamples(find("playground-code"), "playground", (platform) => {
    const { finish, color, background, marks, cursor, interactive, still, advanced, name, body } = state;
    const look = {
      finish: finish === "soft" ? undefined : finish,
      color,
      background: background || undefined,
      marks: marks || undefined,
      cursor: cursor || undefined,
      interactive: interactive || undefined,
      still: still || undefined,
      advanced: Object.keys(advanced).length > 0 ? advanced : undefined,
    };
    return forEveryone.checked ? snippets[platform]({ name, body }, look) : snippets[platform]({ name, body, ...look });
  });
  forEveryone.onchange = refresh;
}

export function setUpPanel() {
  setUpTabs();
  setUpLook();
  setUpTune();
  setUpTry();
  setUpCode();
}
