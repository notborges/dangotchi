import { clamp, smoothstep } from "../math";

/**
 * Every eye is an inner shape traced with a round pen, so it can never have a sharp corner or a hairline. Changing
 * expression blends both the inner shape and the pen, which keeps everything in between whole too.
 */
export interface EyeShape {
  x: number[];
  top: number[];
  bottom: number[];
  pen: number;
}
export interface Expression {
  lid: number;
  /** Positive looks cross, negative worried. */
  slope: number;
  joy: number;
  shut: number;
}

const SEGMENTS = 48;
const positions = Array.from({ length: SEGMENTS + 1 }, (_, i) => Math.sin(((i / (SEGMENTS / 2) - 1) * Math.PI) / 2));

export function eyeShape(width: number, height: number, side: number, expression: Expression): EyeShape {
  const reach = Math.max(width * 0.52, (width + height) * 0.2);
  const { joy } = expression;
  const lid = clamp(expression.lid, 0, 1);
  const shut = Math.max(expression.shut, smoothstep(0, 1, (lid - 0.62) / 0.33));
  const openHeight = height + (Math.min(height, reach * 2.1) - height) * joy;
  const open = openEye(width, openHeight, side, lid, clamp(expression.slope, -1.3, 1.3));
  const smile = curvedStroke({ reach, rise: reach * 0.92, y: height * 0.04 + reach * 0.4, pen: reach * 0.29, sweep: 1.28, progress: joy });
  const closed = curvedStroke({ reach: reach * 0.88, rise: -reach * 0.3, y: height * 0.17, pen: reach * 0.22, sweep: 0.9, progress: shut });
  return blendShapes(blendShapes(open, smile, joy), closed, shut);
}

function openEye(width: number, height: number, side: number, lid: number, slope: number): EyeShape {
  const radius = Math.min(width, height) / 2;
  const thinnest = width * 0.1;
  const tilt = Math.atan(-side * slope * 0.62);
  const lowered = smoothstep(0, 1, (lid + Math.abs(slope) * 0.3) / 0.16);
  const firstTouch = 4 * lowered * (1 - lowered);

  const clearance = (1 - lowered) * (Math.abs(Math.tan(tilt)) * width * 0.5 + height * 0.02);
  const wantedLid = -height / 2 + height * lid + Math.abs(slope) * height * 0.1 - clearance;
  const lowestLid = height / 2 - thinnest * 2.6 - Math.abs(slope) * width * 0.1;
  const lidY = Math.min(wantedLid, lowestLid);

  const pen = clamp(Math.min(radius * (0.38 + 0.4 * firstTouch), (height / 2 - lidY) * (0.34 + 0.1 * firstTouch)), thinnest, radius * 0.98);
  const inner = radius - pen;
  const straightX = width / 2 - radius;
  const straightY = height / 2 - radius;
  const halfWidth = width / 2 - pen;
  const bottomAt = (x: number) => straightY + Math.sqrt(Math.max(0, inner * inner - Math.max(0, Math.abs(x) - straightX) ** 2));
  const lidAt = (x: number) => lidY + pen / Math.cos(tilt) + Math.tan(tilt) * x;
  const isOpenAt = (x: number) => bottomAt(x) - lidAt(x) > 0;

  const middle = clamp(-Math.sin(tilt) * inner, -halfWidth, halfWidth);
  const cornerTowards = (end: number) => {
    if (bottomAt(end) - lidAt(end) >= 0) return end;
    let inside = middle;
    let outside = end;
    for (let i = 0; i < 18; i++) {
      const between = (inside + outside) / 2;
      if (isOpenAt(between)) inside = between;
      else outside = between;
    }
    return inside;
  };
  const left = cornerTowards(-halfWidth);
  const right = cornerTowards(halfWidth);
  const x = positions.map((u) => (left + right) / 2 + (u * (right - left)) / 2);
  const bottom = x.map(bottomAt);
  return { x, top: x.map((v, i) => Math.min(bottom[i]!, Math.max(-bottomAt(v), lidAt(v)))), bottom, pen };
}

interface Curve {
  reach: number;
  rise: number;
  y: number;
  pen: number;
  sweep: number;
  progress: number;
}

/** The hollow side only bends as the change completes, so an eye never grows horns on the way. */
function curvedStroke({ reach, rise, y, pen, sweep, progress }: Curve): EyeShape {
  const full = 1 - Math.cos(sweep);
  const curve = positions.map((u) => (rise * (Math.cos(u * sweep) - Math.cos(sweep))) / full);
  const outer = curve.map((v) => y - v);
  const hollow = curve.map((v) => y - v * progress * progress);
  return {
    x: positions.map((u) => (reach * Math.sin(u * sweep)) / Math.sin(sweep)),
    top: rise > 0 ? outer : hollow,
    bottom: rise > 0 ? hollow : outer,
    pen,
  };
}

function blendShapes(from: EyeShape, to: EyeShape, amount: number): EyeShape {
  if (amount <= 0) return from;
  if (amount >= 1) return to;
  const between = (a: number[], b: number[]) => a.map((v, i) => v + (b[i]! - v) * amount);
  return {
    x: between(from.x, to.x),
    top: between(from.top, to.top),
    bottom: between(from.bottom, to.bottom),
    pen: from.pen + (to.pen - from.pen) * amount,
  };
}
