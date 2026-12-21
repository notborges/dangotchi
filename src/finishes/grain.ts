import { mix, type Vec3 } from "../math";

export type Grain = Vec3;

function randomAt(x: number, y: number, z: number) {
  let h = (Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 1440662683)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function noise(x: number, y: number, z: number) {
  const i = Math.floor(x);
  const j = Math.floor(y);
  const k = Math.floor(z);
  const f = fade(x - i);
  const g = fade(y - j);
  const layer = (at: number) => mix(mix(randomAt(i, j, at), randomAt(i + 1, j, at), f), mix(randomAt(i, j + 1, at), randomAt(i + 1, j + 1, at), f), g);
  return mix(layer(k), layer(k + 1), fade(z - k));
}
const fade = (t: number) => t * t * (3 - 2 * t);

export function fibre([x, y, z]: Grain) {
  const swirl = noise(x / 8, y / 8, z / 8) * 6;
  return noise(x / 1.6 + swirl, y / 4.2 + swirl, z / 1.6 + swirl);
}

export const stroke = ([x, y, z]: Grain, length: number, width: number, depth: number) =>
  noise((x * 0.8 - y * 0.6) / length, (y * 0.8 + x * 0.6) / width, z / depth);

export const grainGlsl = `
float ease(float from, float to, float v) { float t = clamp((v - from) / (to - from), 0., 1.); return t * t * (3. - 2. * t); }
float randomAt(ivec3 p) {
  int h = p.x * 374761393 + p.y * 668265263 + p.z * 1440662683;
  uint u = uint(h);
  h = int(u ^ (u >> 13)) * 1274126177;
  u = uint(h);
  return float(u ^ (u >> 16)) / 4294967296.;
}
float noise(vec3 p) {
  vec3 i = floor(p), f = p - i;
  f = f * f * (3. - 2. * f);
  ivec3 c = ivec3(i);
  ivec2 o = ivec2(1, 0);
  return mix(mix(mix(randomAt(c), randomAt(c + o.xyy), f.x), mix(randomAt(c + o.yxy), randomAt(c + o.xxy), f.x), f.y),
             mix(mix(randomAt(c + o.yyx), randomAt(c + o.xyx), f.x), mix(randomAt(c + o.yxx), randomAt(c + o.xxx), f.x), f.y), f.z);
}
float fibre(vec3 p) { return noise(vec3(p.x / 1.6, p.y / 4.2, p.z / 1.6) + noise(p / 8.) * 6.); }
float stroke(vec3 p, float length, float width, float depth) {
  return noise(vec3((p.x * .8 - p.y * .6) / length, (p.y * .8 + p.x * .6) / width, p.z / depth));
}`;
