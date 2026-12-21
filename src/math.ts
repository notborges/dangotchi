export type Vec3 = [number, number, number];

export const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));
export const mix = (from: number, to: number, amount: number) => from + (to - from) * amount;
export const random = (min: number, max: number) => min + Math.random() * (max - min);

export function smoothstep(from: number, to: number, value: number) {
  const t = clamp((value - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
}
