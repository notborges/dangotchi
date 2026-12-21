type Point = readonly [x: number, y: number];

const RADIUS = 30;
const GAP = 8;
const X_HEIGHT = RADIUS * 2;
const ASCENDER = 94.5;
const SHOULDER = 25.8;
export const STROKE = 29;

const line = (...points: Point[]) => points;

/** Part of an oval. Angles are in turns, clockwise from the right. */
function arc(x: number, y: number, radiusX: number, radiusY: number, from: number, to: number): Point[] {
  return Array.from({ length: 49 }, (_, i) => {
    const angle = (from + ((to - from) * i) / 48) * Math.PI * 2;
    return [x + radiusX * Math.cos(angle), y + radiusY * Math.sin(angle)];
  });
}

const bowl = arc(RADIUS, -RADIUS, RADIUS, RADIUS, 0, 1);
const arch = [...arc(SHOULDER, SHOULDER - X_HEIGHT, SHOULDER, SHOULDER, 0.5, 1), [SHOULDER * 2, 0] as const];
const tail = [...arc(RADIUS, 12.6, RADIUS, 27.6, 0, 0.25), ...arc(RADIUS, 10.2, 33, 30, 0.25, 0.375)];

/** Each letter stands on y = 0 with its left edge at x = 0. The o is left open for somebody to move in. */
const letters = {
  d: { width: X_HEIGHT, strokes: [bowl, line([X_HEIGHT, -ASCENDER], [X_HEIGHT, 0])] },
  a: { width: X_HEIGHT, strokes: [bowl, line([X_HEIGHT, -X_HEIGHT], [X_HEIGHT, 0])] },
  n: { width: SHOULDER * 2, strokes: [line([0, -X_HEIGHT], [0, 0]), arch] },
  g: { width: X_HEIGHT, strokes: [bowl, line([X_HEIGHT, -X_HEIGHT], ...tail)] },
  o: { width: X_HEIGHT, strokes: [] },
  t: { width: 39, strokes: [line([13.4, -87.9], ...arc(32, -18.6, 18.6, 18.6, 0.5, 0.25), [35, 0]), line([0, -X_HEIGHT], [39, -X_HEIGHT])] },
  c: { width: 52.5, strokes: [arc(RADIUS, -RADIUS, RADIUS, RADIUS, 0.885, 0.115)] },
  h: { width: SHOULDER * 2, strokes: [line([0, -ASCENDER], [0, 0]), arch] },
  i: { width: 0, strokes: [line([0, -X_HEIGHT], [0, 0])] },
};

const MARGIN = STROKE / 2 + 4;
const BASELINE = ASCENDER + STROKE / 2 + 9;
const strokes: Point[][] = [];
const start = { x: MARGIN, o: 0 };
for (const letter of "dangotchi") {
  const { width, strokes: drawn } = letters[letter as keyof typeof letters];
  if (letter === "o") start.o = start.x + width / 2;
  for (const stroke of drawn) strokes.push(stroke.map(([x, y]) => [start.x + x, BASELINE + y]));
  start.x += width + STROKE + GAP;
}

export const wordmark = {
  width: start.x - GAP - STROKE + MARGIN,
  height: BASELINE + 40.2 + STROKE / 2 + 4,
  strokes,
  dot: { x: start.x - GAP - STROKE, y: BASELINE - X_HEIGHT - 36, radius: 16.8 },
  o: { x: start.o, y: BASELINE - RADIUS, radius: RADIUS + STROKE / 2 },
  /** Where the ball body sits in the 200 by 200 frame of an avatar. */
  ball: { y: 108.2, radius: 65.8 },
};

export const wordmarkPath = strokes.map((points) => `M${points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join("L")}`).join("");
