import type { BodyName } from "./bodies/catalog";
import type { FinishName } from "./finishes";
import { defaultSettings, type Settings } from "./settings";

export type Advanced = Partial<Settings>;

export interface LookOptions {
  finish?: FinishName;
  /** Picks the body yourself. The rest still comes from the name. */
  body?: BodyName;
  /** A hex colour, like `#ff5500`. Otherwise it comes from the name. */
  color?: string;
  background?: boolean;
  advanced?: Advanced;
}

export interface Defaults extends Omit<LookOptions, "body"> {
  /** Shows a sign over its head for what it is doing, like a question mark. */
  marks?: boolean;
  /** Notices the cursor when it comes near. */
  cursor?: boolean;
  /** Now and then catches the eye of a neighbour that is social too. */
  social?: boolean;
  /** Clicking pokes it and dragging turns it around. */
  interactive?: boolean;
  /** Holds still until someone hovers over it or it has something to react to. */
  still?: boolean;
  /** Selects an element around it, like `li`. Hovering anywhere in there wakes a still one too. */
  hoverArea?: string;
}

let defaults: Defaults = {};
let onDefaultsChange = () => {};

export function whenDefaultsChange(listener: () => void) {
  onDefaultsChange = listener;
}

/** What every avatar uses unless it says otherwise, the ones already on the page included. Replaces the defaults set before. */
export function setDefaults(options: Defaults) {
  defaults = options;
  onDefaultsChange();
}

export const resolve = (options: Defaults) => ({
  finish: options.finish ?? defaults.finish ?? "soft",
  color: options.color ?? defaults.color,
  background: options.background ?? defaults.background ?? false,
  marks: options.marks ?? defaults.marks ?? false,
  cursor: options.cursor ?? defaults.cursor ?? false,
  social: options.social ?? defaults.social ?? false,
  interactive: options.interactive ?? defaults.interactive ?? false,
  still: options.still ?? defaults.still ?? false,
  hoverArea: options.hoverArea ?? defaults.hoverArea,
  settings: { ...defaultSettings, ...defaults.advanced, ...options.advanced } satisfies Settings,
});
