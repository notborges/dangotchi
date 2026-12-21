/** Signed distance from a point to the outline, negative inside. */
export type Shape = (x: number, y: number) => number;
type Point = readonly [x: number, y: number];

export const circle = (cx: number, cy: number, radius: number): Shape => (x, y) => Math.hypot(x - cx, y - cy) - radius;

export function capsule(x1: number, y1: number, r1: number, x2: number, y2: number, r2: number): Shape {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const lengthSquared = dx * dx + dy * dy;
  const taper = r1 - r2;
  const side = Math.sqrt(lengthSquared - taper * taper);
  return (x, y) => {
    const px = x - x1;
    const py = y - y1;
    const across = Math.abs(px * dy - py * dx) / lengthSquared;
    const along = (px * dx + py * dy) / lengthSquared;
    const k = side * along - taper * across;
    if (k < 0) return Math.sqrt(lengthSquared * (across * across + along * along)) - r1;
    if (k > side) return Math.sqrt(lengthSquared * (across * across + along * along + 1 - 2 * along)) - r2;
    return side * across + taper * along - r1;
  };
}

interface Pebble {
  y: number;
  halfWidth: number;
  top: { height: number; squareness: number };
  bottom: { height: number; squareness: number };
  flare?: number;
}

/** Each half sits between an oval (squareness 2) and a box, and they meet seamlessly at the widest line. */
export const pebble = ({ y: middle, halfWidth, top, bottom, flare = 0 }: Pebble): Shape => (x, y) => {
  const { height, squareness: n } = y < middle ? top : bottom;
  const width = halfWidth * (1 + (flare * (y - middle)) / height);
  const px = Math.abs((x - 100) / width);
  const py = Math.abs((y - middle) / height);
  const f = (px ** n + py ** n) ** (1 / n);
  if (f < 0.05) return -Math.min(halfWidth, height);
  return (f - 1) / Math.hypot((px / f) ** (n - 1) / width, (py / f) ** (n - 1) / height);
};

export const polygon = (radius: number, ...points: Point[]): Shape => (x, y) => {
  let nearest = Infinity;
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i]!;
    const [bx, by] = points[j]!;
    const ex = bx - ax;
    const ey = by - ay;
    const px = x - ax;
    const py = y - ay;
    const t = Math.min(1, Math.max(0, (px * ex + py * ey) / (ex * ex + ey * ey || 1)));
    nearest = Math.min(nearest, (px - ex * t) ** 2 + (py - ey * t) ** 2);
    if (ay > y !== by > y && x < (ex * (y - ay)) / ey + ax) inside = !inside;
  }
  return (inside ? -1 : 1) * Math.sqrt(nearest) - radius;
};

export const box = (left: number, top: number, right: number, bottom: number, radius: number): Shape =>
  polygon(radius, [left + radius, top + radius], [right - radius, top + radius], [right - radius, bottom - radius], [left + radius, bottom - radius]);

export const join = (smoothness: number, ...shapes: Shape[]): Shape => (x, y) => {
  let distance = shapes[0]!(x, y);
  for (let i = 1; i < shapes.length; i++) {
    const other = shapes[i]!(x, y);
    const h = Math.max(0, smoothness - Math.abs(distance - other)) / smoothness;
    distance = Math.min(distance, other) - (h * h * h * smoothness) / 6;
  }
  return distance;
};

export const cut = (smoothness: number, from: Shape, away: Shape): Shape => (x, y) => {
  const distance = from(x, y);
  const other = -away(x, y);
  const h = Math.max(0, smoothness - Math.abs(distance - other)) / smoothness;
  return Math.max(distance, other) + (h * h * h * smoothness) / 6;
};

export function mirrored(make: (side: 1 | -1) => Shape): Shape {
  const left = make(-1);
  const right = make(1);
  return (x, y) => Math.min(left(x, y), right(x, y));
}

export const ring = (count: number, radius: number, startAngle = -90): Point[] =>
  Array.from({ length: count }, (_, i) => {
    const angle = ((startAngle + (i * 360) / count) * Math.PI) / 180;
    return [100 + radius * Math.cos(angle), 100 + radius * Math.sin(angle)];
  });
