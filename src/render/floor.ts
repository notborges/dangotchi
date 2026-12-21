import { FLOOR, layoutOf } from "../bodies/layout";
import { hexToOklch, oklch } from "../color";
import { traitsOf } from "../finishes";
import { mix } from "../math";
import type { Subject } from "./figure";

export const POOL = { x: 76, y: 52, radius: 190, centerOpacity: 0.5, edgeOpacity: 42 / 255 };
export const hasPool = ({ background, finish }: Subject) => background && traitsOf(finish).litBackground === true;

export function shadowOf({ character, finish, pose, settings }: Subject) {
  const { seeThrough } = traitsOf(finish);
  const lift = 1 / (1 + pose.height / 26);
  const spread = mix(0.7, 1, lift);
  const { l, c, h } = hexToOklch(character.color);
  const opacity = Math.min(1, 0.5 * settings.shadow * lift);
  return {
    x: 100 + pose.lean * 3 + pose.drift,
    y: FLOOR + 1,
    radiusX: (layoutOf(character.body).footRadius * 0.72 + 26) * settings.scale * spread,
    radiusY: 13 * spread,
    color: seeThrough ? oklch(l * 0.85, c, h) : oklch(l * 0.55, c * 0.7, h),
    stops: [[0, opacity * 0.8], [0.55, opacity * 0.32], [1, 0]] as const,
    isVisible: settings.shadow > 0,
  };
}
