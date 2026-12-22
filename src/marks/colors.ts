import type { Character } from "../character/character";
import { hexToOklch, oklch, oklchRgb, type Rgb } from "../color";
import { traitsOf, type FinishName } from "../finishes";
import { paintsFor, unit, type Paints } from "../finishes/paints";
import { clamp } from "../math";
import type { Figure } from "../render/figure";

/** Light enough for a dark page and dark enough for a white one. */
const DARKEST = 0.58;
const LIGHTEST = 0.75;
const LIGHTEST_THROUGH_GLASS = 0.68;
const DARKEST_LINE = 0.6;
const LIGHTEST_LINE = 0.68;
/** Yellow turns to olive when it gets darker, unless its hue moves towards orange. */
const WARMER = 170;

export interface MarkColors {
  paints: Paints;
  lineColor: Rgb;
}

export function markColors({ finish, paints, settings }: Figure, character: Character): MarkColors {
  if (finish === "outline") {
    const { l, c, h } = hexToOklch(character.color);
    return { paints, lineColor: unit(oklchRgb(clamp(l, DARKEST_LINE, LIGHTEST_LINE), c, h)) };
  }
  const own = paintsFor(seenColor(character.color, finish), character.backgroundColor, settings);
  return { paints: own, lineColor: own.ink };
}

/** The body's own colour, but never so pale or dark that it is lost on a page. */
function seenColor(color: string, finish: FinishName) {
  const { l, c, h } = hexToOklch(color);
  const seen = clamp(l, DARKEST, traitsOf(finish).seeThrough ? LIGHTEST_THROUGH_GLASS : LIGHTEST);
  const darker = Math.max(0, l - seen);
  const isYellow = h > 60 && h < 110;
  return oklch(seen, c * (1 + darker), h - (isYellow ? darker * WARMER : 0));
}
