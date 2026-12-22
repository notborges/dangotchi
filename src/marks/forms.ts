import type { Form } from "../bodies/mesh";
import { meshOf, type Circle } from "./mesh";
import { arc, ball, flatUnder, line, melt, stroke, type Solid } from "./solids";

/** What a mark is made of, in the units of the 200 wide frame with y pointing up. */
export interface MarkForm {
  solid: Solid;
  /** Together they cover it from the front, and the largest one covers it from the side. */
  circles: readonly Circle[];
}

const single = (radius: number): MarkForm => ({ solid: ball([0, 0, 0], radius), circles: [[0, 0, radius]] });

const HOOK = { y: 10.5, radius: 9.6, tailRadius: 8 };
/** Where the bow runs over into the tail, so that the tail ends straight down in the middle. */
const hookTurn = Math.acos(HOOK.tailRadius / (HOOK.radius + HOOK.tailRadius));
const hookReach = HOOK.radius + HOOK.tailRadius;
const hook: MarkForm = {
  solid: stroke(
    (along) => 4.7 + 0.9 * Math.sin(Math.PI * along) ** 2,
    arc([0, HOOK.y], HOOK.radius, Math.PI * 0.95, -hookTurn),
    arc([HOOK.tailRadius, HOOK.y - hookReach * Math.sin(hookTurn)], HOOK.tailRadius, Math.PI - hookTurn, Math.PI),
  ),
  circles: [[0, 10.5, 15.2], [4.5, 0, 6], [0.4, -5, 5]],
};

const zEnds = { x: 7.8, y: 8 };
const zStroke = (from: readonly [number, number], to: readonly [number, number]) => stroke(() => 4.5, line(from, to));
const z: MarkForm = {
  solid: melt(
    3,
    zStroke([-zEnds.x, zEnds.y], [zEnds.x, zEnds.y]),
    zStroke([zEnds.x, zEnds.y], [-zEnds.x, -zEnds.y]),
    zStroke([-zEnds.x, -zEnds.y], [zEnds.x, -zEnds.y]),
  ),
  circles: [-1, 0, 1].flatMap((x) => [-1, 1].map((y): Circle => [x * zEnds.x, y * zEnds.y, 4.8])),
};

const ray = (toX: number, toY: number) => stroke((along) => 1.7 + 4.9 * (1 - (along * 2 - 1) ** 2), line([-toX, -toY], [toX, toY]));
const star: MarkForm = { solid: melt(10, ray(15.3, 0), ray(0, 15.3)), circles: [[0, 0, 17]] };

const waveOf = (order: number): MarkForm => {
  const radius = 11 + order * 6;
  const thickness = 3.7 + order * 0.35;
  const x = order * 11.5 - radius;
  const [endX, endY] = [x + radius * Math.cos(0.72), radius * Math.sin(0.72)];
  return {
    solid: stroke(() => thickness, arc([x, 0], radius, -0.72, 0.72)),
    circles: [[endX, endY, thickness], [order * 11.5, 0, thickness], [endX, -endY, thickness]],
  };
};

const lobes: readonly (readonly [x: number, y: number, z: number, radius: number])[] = [
  [-15.5, -3, 0, 10.5],
  [-5.5, 4.5, 0, 11.5],
  [7, 5.5, 0, 12.5],
  [16.5, -3.5, 0, 10],
  [1, -5, 2, 14],
];
const cloud: MarkForm = {
  solid: flatUnder(-12, 5, melt(5, ...lobes.map(([x, y, z, radius]) => ball([x, y, z], radius)))),
  circles: lobes.map(([x, y, z, radius]) => [x, y, radius + z + 1]),
};

export const forms = {
  hook,
  z,
  star,
  cloud,
  stroke: {
    solid: stroke((along) => 6.1 - 1.6 * Math.cos(Math.PI * along), line([0, -5.4], [0, 12.4])),
    circles: [[0, 12.2, 8], [0, 3, 7], [0, -5.4, 4.8]],
  },
  drop: {
    solid: stroke((along) => 1.3 + 7.3 * (1 - along) * (1 + 0.8 * along), line([0, 0], [0, 18.5])),
    circles: [[0, 0, 8.8], [0, 8, 6], [0, 17, 2.8]],
  },
  point: single(6),
  puff: single(5.6),
  waves: [0, 1, 2].map(waveOf),
} satisfies Record<string, MarkForm | MarkForm[]>;

/** How fine the skin is, in units of the frame: nothing may look like it has corners, and small ones stay cheap. */
const cubeFor = (pixels: number) => (pixels > 480 ? 0.85 : pixels > 170 ? 1.25 : 1.9);
const meshes = new Map<number, WeakMap<MarkForm, Form>>();

export function meshFor(form: MarkForm, pixels: number): Form {
  const cube = cubeFor(pixels);
  const known = meshes.get(cube) ?? new WeakMap<MarkForm, Form>();
  meshes.set(cube, known);
  const mesh = known.get(form) ?? meshOf(form.solid, form.circles, cube);
  known.set(form, mesh);
  return mesh;
}
