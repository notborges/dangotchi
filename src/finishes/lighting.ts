import { clamp, smoothstep, type Vec3 } from "../math";

type Light = readonly [x: number, y: number];

/** A window reflected in something round: a strip that follows its edge. */
export function reflection(x: number, y: number, light: readonly [number, number], tilt: number, thickness: number, length: number) {
  const radius = Math.hypot(x, y);
  const angle = Math.acos(Math.min(1, Math.max(-1, (x * light[0] + y * light[1]) / Math.max(radius, 1e-4))));
  return smoothstep(1.12, 0.8, Math.hypot((radius - tilt) / thickness, angle / length));
}

/**
 * How much of a rectangular studio lamp is mirrored at a spot. `tilt` is how far the lamp stands from the camera in
 * radians, so it bends with whatever it is mirrored in.
 */
export function softbox([x, y, z]: Vec3, light: Light, tilt: number, width: number, height: number, blur: number) {
  const mirrored = [2 * z * x, 2 * z * y, 2 * z * z - 1] as const;
  const along = mirrored[0] * light[0] + mirrored[1] * light[1];
  const facing = along * Math.sin(tilt) + mirrored[2] * Math.cos(tilt);
  if (facing <= 0.05) return 0;
  const across = (mirrored[1] * light[0] - mirrored[0] * light[1]) / facing;
  const up = (along * Math.cos(tilt) - mirrored[2] * Math.sin(tilt)) / facing;
  const corner = Math.min(width, height) * 0.45;
  const outX = Math.max(Math.abs(across) - width + corner, 0);
  const outY = Math.max(Math.abs(up) - height + corner, 0);
  return smoothstep(blur, -blur, Math.hypot(outX, outY) - corner);
}

/** 1 on the side of a round edge that faces the light, -1 on the other. */
export const sideOf = ([x, y]: Vec3, light: Light) => clamp((x * light[0] + y * light[1]) / Math.max(Math.hypot(x, y), 1e-4), -1, 1);

export const bell = (value: number, middle: number, width: number) => Math.exp(-(((value - middle) / width) ** 2));

export const lightingGlsl = `
float reflection(vec2 n, float tilt, float thickness, float along) {
  float radius = length(n), angle = acos(clamp(dot(n, light) / max(radius, 1e-4), -1., 1.));
  return ease(1.12, .8, length(vec2((radius - tilt) / thickness, angle / along)));
}
float softbox(vec3 n, float tilt, vec2 size, float blur) {
  vec3 mirrored = vec3(2. * n.z * n.xy, 2. * n.z * n.z - 1.);
  float along = dot(mirrored.xy, light), facing = along * sin(tilt) + mirrored.z * cos(tilt);
  if (facing <= .05) return 0.;
  vec2 at = vec2(mirrored.y * light.x - mirrored.x * light.y, along * cos(tilt) - mirrored.z * sin(tilt)) / facing;
  float corner = min(size.x, size.y) * .45;
  return ease(blur, -blur, length(max(abs(at) - size + corner, 0.)) - corner);
}
float sideOf(vec3 n) { return clamp(dot(n.xy, light) / max(length(n.xy), 1e-4), -1., 1.); }
float bell(float value, float middle, float width) { float t = (value - middle) / width; return exp(-t * t); }`;
