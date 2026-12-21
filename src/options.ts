import type { BodyName } from "./bodies/catalog";
import type { FinishName } from "./finishes";
import { defaultSettings, type Settings } from "./settings";

export type Advanced = Partial<Settings>;

export interface LookOptions {
  finish?: FinishName;
  /** Picks the body yourself. The rest still comes from the name. */
  body?: BodyName;
  background?: boolean;
  advanced?: Advanced;
}

export interface Defaults extends Omit<LookOptions, "body"> {
  /** Notices the cursor when it comes near. */
  cursor?: boolean;
  /** Now and then catches the eye of a neighbour that is social too. */
  social?: boolean;
  /** Clicking pokes it and dragging turns it around. */
  interactive?: boolean;
}

let defaults: Defaults = {};

/** What every avatar uses unless it says otherwise, the ones already on the page included. Replaces the defaults set before. */
export function setDefaults(options: Defaults) {
  defaults = options;
}

export const resolve = (options: Defaults) => ({
  finish: options.finish ?? defaults.finish ?? "soft",
  background: options.background ?? defaults.background ?? false,
  cursor: options.cursor ?? defaults.cursor ?? false,
  social: options.social ?? defaults.social ?? false,
  interactive: options.interactive ?? defaults.interactive ?? false,
  settings: { ...defaultSettings, ...defaults.advanced, ...options.advanced } satisfies Settings,
});
