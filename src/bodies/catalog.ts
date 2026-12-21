import type { GaitName } from "../motion/gaits";
import type { Hem } from "./hem";
import { box, capsule, circle, cut, join, mirrored, pebble, polygon, ring, type Shape } from "./shapes";

export type Face = "patch" | "low" | "markings";
export type Markings = "panda" | "tips" | "belly";

/** Everything is drawn in a 200 by 200 frame with y pointing down. */
export interface Body {
  shape: Shape;
  /** Spun around its middle to make the body. Without it, the shape is inflated like a balloon. */
  turned?: Shape;
  /** Goes through a turned body from front to back. */
  hole?: Shape;
  hem?: Hem;
  eyes: { x: number; y: number; spacing?: number; exactGap?: number; range?: number };
  faces?: readonly Face[];
  gait?: GaitName;
  markings?: Markings;
  /** Without a radius, everything above y counts as ear. */
  ear?: { aside: number; y: number; radius: number };
  /** The part that hangs loose: bends from `from` to `to`, `aside` from the middle when there are two. */
  loose?: { from: number; to: number; aside?: number };
}

const antenna = (x: number, bottom: number, top: number) => join(5, capsule(x, bottom, 9, x, top, 9), circle(x, top, 14.5));
const oval = (height: number, squareness: number) => ({ height, squareness });

const turned = (shape: Shape, hole?: Shape) => ({ shape: hole ? cut(9, shape, hole) : shape, turned: shape, hole });

const catalog = <Name extends string>(entries: Record<Name, Body>) => entries;

/** The order decides who gets which body, so new ones change everyone's avatar. */
export const bodies = catalog({
  mochi: {
    shape: pebble({ y: 106, halfWidth: 63, top: oval(54, 2.5), bottom: oval(48, 3), flare: 0.05 }),
    eyes: { x: 100, y: 106, spacing: 1.12 },
    faces: ["patch", "low"],
  },
  ball: { shape: circle(100, 100, 60), eyes: { x: 100, y: 98, spacing: 1.12 }, faces: ["low"], gait: "bounce" },
  block: {
    shape: pebble({ y: 100, halfWidth: 58, top: oval(58, 4), bottom: oval(58, 4) }),
    eyes: { x: 100, y: 96, spacing: 1.1 },
    faces: ["patch", "low"],
    gait: "tip",
  },
  pill: { shape: capsule(100, 76, 44, 100, 124, 44), eyes: { x: 100, y: 82, spacing: 0.95, range: 0.5 }, gait: "rock" },
  pillow: {
    shape: capsule(74, 100, 47, 126, 100, 47),
    eyes: { x: 100, y: 100, spacing: 1.2 },
    faces: ["patch", "low"],
    gait: "rock",
  },
  hex: { shape: polygon(24, ...ring(6, 42, 0)), eyes: { x: 100, y: 97, spacing: 1.1 }, gait: "flip" },
  wedge: { shape: polygon(30, [100, 66], [71, 124], [129, 124]), eyes: { x: 100, y: 112, spacing: 1.05 }, gait: "tip" },
  plus: {
    shape: join(10, capsule(100, 66, 30, 100, 134, 30), capsule(66, 100, 30, 134, 100, 30)),
    eyes: { x: 100, y: 98, spacing: 1.1 },
  },
  flower: {
    shape: join(9, circle(100, 100, 48), ...ring(5, 41).map(([x, y]) => circle(x, y, 34))),
    eyes: { x: 100, y: 103, spacing: 1.05 },
    faces: ["patch"],
  },
  star: { shape: join(20, ...ring(5, 52).map(([x, y]) => capsule(100, 100, 40, x, y, 20))), eyes: { x: 100, y: 103 } },
  heart: { shape: join(8, mirrored((side) => capsule(100, 124, 34, 100 + side * 29, 90, 37))), eyes: { x: 100, y: 100, spacing: 1.08 } },
  moon: { shape: cut(12, circle(100, 100, 62), circle(150, 66, 44)), eyes: { x: 80, y: 114, spacing: 0.9, range: 0.5 } },
  robot: {
    shape: join(4, pebble({ y: 110, halfWidth: 60, top: oval(44, 3.6), bottom: oval(44, 3.6) }), antenna(100, 72, 44)),
    eyes: { x: 100, y: 108, spacing: 1.15 },
    faces: ["patch", "low"],
    gait: "motor",
    loose: { from: 66, to: 50 },
  },
  sprout: {
    shape: join(
      5,
      pebble({ y: 120, halfWidth: 60, top: oval(46, 2.2), bottom: oval(42, 2.7) }),
      capsule(100, 80, 9, 100, 64, 9),
      mirrored((side) => capsule(100 + side * 4, 62, 9, 100 + side * 24, 48, 14.5)),
    ),
    eyes: { x: 100, y: 120, spacing: 1.12 },
    faces: ["patch", "low"],
    gait: "glide",
    loose: { from: 73, to: 58 },
  },
  bulb: { ...turned(join(9, circle(100, 86, 52), box(72, 118, 128, 158, 16))), eyes: { x: 100, y: 88, spacing: 1.1 } },
  ghost: {
    ...turned(pebble({ y: 96, halfWidth: 56, top: oval(60, 2.05), bottom: oval(59, 5), flare: 0.09 })),
    hem: { waves: 6, depth: 13 },
    eyes: { x: 100, y: 94, spacing: 1.08 },
    faces: ["patch", "low"],
    gait: "float",
    loose: { from: 118, to: 164 },
  },
  bear: {
    shape: join(4, pebble({ y: 110, halfWidth: 60, top: oval(50, 2.5), bottom: oval(44, 2.8) }), mirrored((side) => circle(100 + side * 42, 67, 18))),
    eyes: { x: 100, y: 108, spacing: 1.1 },
    faces: ["patch", "low", "markings"],
    markings: "panda",
    ear: { aside: 44, y: 64, radius: 21 },
  },
  bunny: {
    shape: join(
      5,
      pebble({ y: 120, halfWidth: 56, top: oval(44, 2.4), bottom: oval(40, 2.8) }),
      mirrored((side) => capsule(100 + side * 24, 90, 14, 100 + side * 28, 48, 15)),
    ),
    eyes: { x: 100, y: 118, spacing: 1.1 },
    faces: ["patch", "low"],
    gait: "ears",
    loose: { from: 78, to: 50, aside: 26 },
  },
  frog: {
    shape: join(9, pebble({ y: 122, halfWidth: 66, top: oval(36, 2.5), bottom: oval(36, 2.8) }), mirrored((side) => circle(100 + side * 33, 84, 28))),
    eyes: { x: 100, y: 85, exactGap: 66, range: 0.6 },
    faces: ["markings"],
    markings: "belly",
    gait: "leap",
  },
  arch: {
    ...turned(pebble({ y: 100, halfWidth: 60, top: oval(58, 2.15), bottom: oval(54, 5) }), join(12, capsule(100, 140, 18, 100, 190, 18), circle(100, 190, 45))),
    eyes: { x: 100, y: 88, spacing: 1.12 },
    faces: ["patch"],
  },
  kite: { shape: polygon(30, [100, 56], [144, 100], [100, 144], [56, 100]), eyes: { x: 100, y: 98, spacing: 1.12 }, gait: "balance" },
  bubble: {
    shape: join(1, circle(100, 100, 58), polygon(17, [59, 100], [100, 100], [100, 141], [59, 141])),
    eyes: { x: 102, y: 97, spacing: 1.12 },
    faces: ["low"],
  },
  trefoil: {
    shape: join(12, circle(100, 70, 37), circle(65, 121, 37), circle(135, 121, 37), circle(100, 104, 34)),
    eyes: { x: 100, y: 106, range: 0.5 },
  },
  cat: {
    shape: cut(12, pebble({ y: 100, halfWidth: 60, top: oval(54, 4), bottom: oval(54, 2.3) }), circle(100, 38, 34)),
    eyes: { x: 100, y: 108, spacing: 1.12 },
    faces: ["patch", "low", "markings"],
    markings: "tips",
    ear: { aside: 46, y: 64, radius: 0 },
    gait: "stalk",
    loose: { from: 72, to: 50, aside: 46 },
  },
});

export type BodyName = keyof typeof bodies;
export const bodyNames = Object.keys(bodies) as BodyName[];
