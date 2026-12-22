import type { EyeShape } from "./eyes";

const ROWS = 12;
const COLUMNS = 48;
export const EYE_VERTICES = ROWS * COLUMNS;
/** Closer together at the top and bottom, where the skin under a tall eye curves away the most. */
const rowPositions = Array.from({ length: ROWS }, (_, row) => (1 - Math.cos((row / (ROWS - 1)) * Math.PI)) / 2);

export interface PlacedEye {
  shape: EyeShape;
  /** What it looks like without blinking or frowning, which decides where there is room for it. */
  open: EyeShape;
  x: number;
  y: number;
  scale: number;
}

/** Triangles for both eyes, whose vertices follow one another. */
export const eyeTriangles = [0, 1].flatMap((eye) =>
  Array.from({ length: (ROWS - 1) * (COLUMNS - 1) }, (_, cell) => {
    const row = Math.floor(cell / (COLUMNS - 1));
    const o = eye * EYE_VERTICES + row * COLUMNS + (cell % (COLUMNS - 1));
    return [o, o + 1, o + COLUMNS, o + 1, o + COLUMNS + 1, o + COLUMNS];
  }).flat(),
);

const rims = new WeakMap<EyeShape, { above: Float64Array; below: Float64Array }>();

/** Writes a grid of x, y pairs covering the eye, fine enough to lie along a curved skin. */
export function writeEyeVertices({ shape, x, y, scale }: PlacedEye, out: Float32Array, offset: number) {
  const rim = rims.get(shape) ?? { above: traceRim(shape, -1), below: traceRim(shape, 1) };
  rims.set(shape, rim);
  const { above, below } = rim;
  let o = offset;
  for (const t of rowPositions) {
    for (let i = 0; i < COLUMNS * 2; i += 2) {
      out[o++] = x + (above[i]! + (below[i]! - above[i]!) * t) * scale;
      out[o++] = y + (above[i + 1]! + (below[i + 1]! - above[i + 1]!) * t) * scale;
    }
  }
}

/** Rolls the pen along one side of the shape, going round every bend instead of cutting across it. */
function traceRim({ x, top, bottom, pen }: EyeShape, direction: 1 | -1): Float64Array {
  const line = direction < 0 ? top : bottom;
  const other = direction < 0 ? bottom : top;
  const last = x.length - 1;
  const pathX: number[] = [];
  const pathY: number[] = [];
  const addPoint = (px: number, py: number) => {
    const n = pathX.length - 1;
    if (n >= 0 && Math.abs(pathX[n]! - px) + Math.abs(pathY[n]! - py) <= 1e-3) return;
    pathX.push(px);
    pathY.push(py);
  };
  addPoint(x[0]!, (line[0]! + other[0]!) / 2);
  for (let i = 0; i <= last; i++) addPoint(x[i]!, line[i]!);
  addPoint(x[last]!, (line[last]! + other[last]!) / 2);

  const outwardAt = (leg: number) =>
    Math.atan2(pathY[leg + 1]! - pathY[leg]!, pathX[leg + 1]! - pathX[leg]!) + (direction * Math.PI) / 2;
  const tipAngle = (tip: number, inner: number, straightOut: number) => {
    const isBlunt = Math.abs(line[tip]! - other[tip]!) > 2e-3;
    if (isBlunt || Math.abs(x[inner]! - x[tip]!) < 1e-6) return straightOut;
    return Math.atan2((line[tip]! + other[tip]! - line[inner]! - other[inner]!) / 2, x[tip]! - x[inner]!);
  };

  const rimX: number[] = [];
  const rimY: number[] = [];
  const distances: number[] = [];
  let angle = tipAngle(0, 1, Math.PI);
  let length = 0;
  const addRimPoint = (at: number, direction: number, turned: number) => {
    const px = pathX[at]! + Math.cos(direction) * pen;
    const py = pathY[at]! + Math.sin(direction) * pen;
    const n = rimX.length - 1;
    if (n >= 0) length += Math.hypot(px - rimX[n]!, py - rimY[n]!) + Math.abs(turned) * 5;
    rimX.push(px);
    rimY.push(py);
    distances.push(length);
  };
  const rollTo = (at: number, target: number) => {
    const turn = target - angle - Math.round((target - angle) / (2 * Math.PI)) * 2 * Math.PI;
    const steps = Math.max(1, Math.ceil(Math.abs(turn) / 0.2));
    for (let k = 1; k <= steps; k++) addRimPoint(at, angle + (turn * k) / steps, turn / steps);
    angle += turn;
  };
  const legs = pathX.length - 1;
  addRimPoint(0, angle, 0);
  for (let leg = 0; leg < legs; leg++) {
    rollTo(leg, outwardAt(leg));
    addRimPoint(leg + 1, angle, 0);
  }
  rollTo(legs, tipAngle(last, last - 1, 0));

  const out = new Float64Array(COLUMNS * 2);
  for (let k = 0, i = 0; k < COLUMNS; k++) {
    const wanted = (length * k) / (COLUMNS - 1);
    while (i < distances.length - 2 && distances[i + 1]! < wanted) i++;
    const t = Math.min(1, (wanted - distances[i]!) / (distances[i + 1]! - distances[i]! || 1));
    out[k * 2] = rimX[i]! + (rimX[i + 1]! - rimX[i]!) * t;
    out[k * 2 + 1] = rimY[i]! + (rimY[i + 1]! - rimY[i]!) * t;
  }
  return out;
}
