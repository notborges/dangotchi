import type { Vec3 } from "../math";
import type { Figure } from "./figure";

/** How far a spot on the skin is outside the markings, as a share of their size. `markingsGlsl` must do the same. */
export function outsideMarkings(skin: Vec3, figure: Figure): number {
  const { markings, face } = figure;
  if (markings) return animalMarkings(skin, figure) / 34;
  const x = Math.abs((skin[0] - face.x) / (face.eyeDistance + 25));
  const y = Math.abs((skin[1] - face.y + 5) / 34);
  return (x ** 2.6 + y ** 2.6) ** (1 / 2.6) - 1;
}

function animalMarkings([x, y, z]: Vec3, { markings, face, eyePatch, ear }: Figure) {
  if (markings === "tips") return ear.height - y;
  if (markings === "belly") return z < 0 ? 99 : ellipse(x - face.x, y - face.y * 0.2, face.eyeDistance * 1.12, face.y * 0.44);
  const toEar = Math.hypot(Math.abs(x) - ear.aside, y - ear.height, z) - ear.radius;
  if (z <= 0 || eyePatch.width === 0) return toEar;
  const eyeX = Math.abs(x - face.x) - face.eyeDistance - 4;
  const eyeY = y - face.y + 5;
  const toEye = ellipse(
    eyeX * 0.88 + eyeY * 0.47,
    eyeY * 0.88 - eyeX * 0.47,
    eyePatch.width + 10.5,
    Math.max(eyePatch.height + 7.5, eyePatch.width + 14),
  );
  return Math.min(toEye, toEar);
}

const ellipse = (x: number, y: number, radiusX: number, radiusY: number) =>
  (Math.hypot(x / radiusX, y / radiusY) - 1) * Math.min(radiusX, radiusY);

export const markingIndex = (markings: Figure["markings"]) => (markings ? ["panda", "tips", "belly"].indexOf(markings) + 1 : 0);

export const markingsGlsl = `
float ellipse(vec2 p, vec2 radius) { return (length(p / radius) - 1.) * min(radius.x, radius.y); }
float animalMarkings(vec3 p) {
  if (markings == 2) return ear.y - p.y;
  if (markings == 3) return p.z < 0. ? 99. : ellipse(vec2(p.x - face.x, p.y - face.y * .2), vec2(face.z * 1.12, face.y * .44));
  float toEar = length(vec3(abs(p.x) - ear.x, p.y - ear.y, p.z)) - ear.z;
  if (p.z <= 0. || eyePatch.x == 0.) return toEar;
  vec2 eye = vec2(abs(p.x - face.x) - face.z - 4., p.y - face.y + 5.);
  eye = vec2(eye.x * .88 + eye.y * .47, eye.y * .88 - eye.x * .47);
  return min(ellipse(eye, vec2(eyePatch.x + 10.5, max(eyePatch.y + 7.5, eyePatch.x + 14.))), toEar);
}
float outsideMarkings(vec3 p) {
  if (markings > 0) return animalMarkings(p) / 34.;
  vec2 q = abs((p.xy - face.xy - vec2(0., -5.)) / vec2(face.z + 25., 34.));
  return pow(pow(q.x, 2.6) + pow(q.y, 2.6), 1. / 2.6) - 1.;
}`;
