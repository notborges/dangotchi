import { blob, puff, tube, type Path } from "./mesh";

const TURN = 2 * Math.PI;

const arc = (x: number, y: number, radius: number, from: number, to: number): Path => {
  const steps = Math.max(2, Math.ceil((Math.abs(to - from) / TURN) * 40));
  return Array.from({ length: steps + 1 }, (_, i) => {
    const angle = from + ((to - from) * i) / steps;
    return [x + radius * Math.cos(angle), y + radius * Math.sin(angle)] as const;
  });
};

const BEND_STEPS = 6;
/** Straight lines between points, going round every corner in a curve that starts `reach` before it. */
function bent(reach: number, ...corners: Path): Path {
  const last = corners.length - 1;
  return corners.flatMap((corner, i) => {
    if (i === 0 || i === last) return [corner];
    const toward = ([x, y]: Path[number]) => {
      const share = reach / Math.hypot(x - corner[0], y - corner[1]);
      return [corner[0] + (x - corner[0]) * share, corner[1] + (y - corner[1]) * share] as const;
    };
    const start = toward(corners[i - 1]!);
    const end = toward(corners[i + 1]!);
    return Array.from({ length: BEND_STEPS + 1 }, (_, step) => {
      const t = step / BEND_STEPS;
      const [a, b, c] = [(1 - t) ** 2, 2 * t * (1 - t), t ** 2];
      return [a * start[0] + b * corner[0] + c * end[0], a * start[1] + b * corner[1] + c * end[1]] as const;
    });
  });
}

const ball = (radius: number) => tube([[0, 0]], radius);

const hook = (): Path => [...arc(0, 10, 10, TURN * 0.46, -TURN * 0.13), [3.6, -0.4], [1, -2.6], [0, -5]];

/** Rounded all over, but with waists narrow enough to still sparkle when it is small. */
const starOutline = (angle: number) => 17 * (0.69 + 0.25 * Math.cos(4 * angle) + 0.06 * Math.cos(8 * angle));

/** Every solid the marks are made of, in the units of the 200 wide frame with y pointing up. */
export const forms = {
  hook: tube(hook(), 5.2),
  stroke: tube([[0, -10], [0, 11]], (along) => 4.6 + along * 2.6),
  point: ball(6.1),
  z: tube(bent(4.5, [-8, 8], [8, 8], [-8, -8], [8, -8]), 4.3),
  star: puff(starOutline, 9.5),
  drop: tube([[0, 0], [0, 17]], (along) => 8.6 - along * 6.8),
  waves: [11, 17, 23].map((radius, i) => tube(arc(i * 11.5 - radius, 0, radius, -0.74, 0.74), 4)),
  cloud: blob([[-6, 5, 1, 13], [7, 6, -1, 13.5], [-13.5, -2.5, 0, 14], [13.5, -2.5, 0, 14], [0, -3.5, 3, 12.5]]),
  puff: ball(5.6),
};
