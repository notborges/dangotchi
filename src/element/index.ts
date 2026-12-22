import { bodyNames } from "../bodies/catalog";
import { finishNames } from "../finishes";
import { actionNames } from "../motion/actions";
import type { DangotchiOptions } from "./avatar";
import { Keeper } from "./keeper";
import { extentOf, type Reactions } from "./reactions";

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

export interface DangotchiElement extends Reactions {}
export class DangotchiElement extends Base {
  static readonly observedAttributes = ["name", "body", "size", "finish", "background", "marks", "cursor", "social", "interactive", "still", "hover-area", "label", "color"];
  private readonly keeper = new Keeper();
  private advancedSettings: DangotchiOptions["advanced"];

  static {
    for (const action of actionNames) {
      this.prototype[action] = function (...args: unknown[]) {
        this.keeper.tell(action, extentOf(args));
      };
    }
  }
  follow(element: Element | null) {
    this.keeper.follow(element);
  }
  lookAway(element: Element | null) {
    this.keeper.lookAway(element);
  }

  get advanced() {
    return this.advancedSettings;
  }
  set advanced(settings: DangotchiOptions["advanced"]) {
    this.advancedSettings = settings;
    this.keeper.update(this.options);
  }

  connectedCallback() {
    this.create();
  }
  disconnectedCallback() {
    this.keeper.remove();
  }
  attributeChangedCallback(attribute: string) {
    if (attribute === "size") this.resize();
    else if (attribute !== "name" && attribute !== "body") this.keeper.update(this.options);
    else if (!this.keeper.isEmpty) this.create();
  }

  private get options(): DangotchiOptions {
    const label = this.getAttribute("label");
    return {
      finish: oneOf(finishNames, this.getAttribute("finish")),
      body: oneOf(bodyNames, this.getAttribute("body")),
      color: this.getAttribute("color") ?? undefined,
      background: isOn(this.getAttribute("background")),
      marks: isOn(this.getAttribute("marks")),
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
    const root = this.shadowRoot ?? this.attachShadow({ mode: "open" });
    const style = document.createElement("style");
    style.textContent = styles;
    const canvas = document.createElement("canvas");
    root.replaceChildren(style, canvas);
    this.keeper.create(canvas, this.getAttribute("name") ?? "", this.options);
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
