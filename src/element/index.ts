import { bodyNames } from "../bodies/catalog";
import { finishNames } from "../finishes";
import { dangotchi, type Dangotchi, type DangotchiOptions, type Reactions } from "./avatar";

const TAG = "dango-tchi";
const DEFAULT_SIZE = 64;
const styles = `
  :host { display: inline-block; width: ${DEFAULT_SIZE}px; height: ${DEFAULT_SIZE}px }
  canvas { display: block; width: 100%; height: 100% }
`;

/** Servers have no HTMLElement, but may still import this. */
const Base = globalThis.HTMLElement ?? (class {} as typeof HTMLElement);

const isOn = (value: string | null) => (value === null ? undefined : value !== "false");
const oneOf = <T extends string>(options: readonly T[], value: string | null) => options.find((option) => option === value);

export class DangotchiElement extends Base implements Reactions {
  static readonly observedAttributes = ["name", "body", "size", "finish", "background", "cursor", "social", "interactive", "still", "hover-area", "label", "color"];
  private avatar: Dangotchi | null = null;
  private advancedSettings: DangotchiOptions["advanced"];

  get advanced() {
    return this.advancedSettings;
  }
  set advanced(settings: DangotchiOptions["advanced"]) {
    this.advancedSettings = settings;
    this.avatar?.update(this.options);
  }

  connectedCallback() {
    this.create();
  }
  disconnectedCallback() {
    this.avatar?.remove();
    this.avatar = null;
  }
  attributeChangedCallback(attribute: string) {
    if (attribute === "size") this.resize();
    else if (!this.avatar) return;
    else if (attribute === "name" || attribute === "body") this.create();
    else this.avatar.update(this.options);
  }

  cheer() {
    this.avatar?.cheer();
  }
  wince() {
    this.avatar?.wince();
  }
  poke() {
    this.avatar?.poke();
  }
  listening(on: boolean) {
    this.avatar?.listening(on);
  }
  thinking(on: boolean) {
    this.avatar?.thinking(on);
  }
  talking(on: boolean) {
    this.avatar?.talking(on);
  }
  waiting(on: boolean) {
    this.avatar?.waiting(on);
  }
  sleep(on: boolean) {
    this.avatar?.sleep(on);
  }
  follow(element: Element | null) {
    this.avatar?.follow(element);
  }
  lookAway(element: Element | null) {
    this.avatar?.lookAway(element);
  }

  private get options(): DangotchiOptions {
    const label = this.getAttribute("label");
    return {
      finish: oneOf(finishNames, this.getAttribute("finish")),
      body: oneOf(bodyNames, this.getAttribute("body")),
      color: this.getAttribute("color") ?? undefined,
      background: isOn(this.getAttribute("background")),
      cursor: isOn(this.getAttribute("cursor")),
      social: isOn(this.getAttribute("social")),
      interactive: isOn(this.getAttribute("interactive")),
      still: isOn(this.getAttribute("still")),
      hoverArea: this.getAttribute("hover-area") ?? undefined,
      label: label === "" ? false : (label ?? undefined),
      advanced: this.advancedSettings,
    };
  }

  private create() {
    this.avatar?.remove();
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = styles;
    const canvas = document.createElement("canvas");
    root.replaceChildren(style, canvas);
    this.avatar = dangotchi(canvas, this.getAttribute("name") ?? "", this.options);
  }

  private resize() {
    const size = Number(this.getAttribute("size"));
    this.style.width = this.style.height = size > 0 ? `${size}px` : "";
  }
}

if (globalThis.customElements && !customElements.get(TAG)) customElements.define(TAG, DangotchiElement);

declare global {
  interface HTMLElementTagNameMap {
    [TAG]: DangotchiElement;
  }
}
