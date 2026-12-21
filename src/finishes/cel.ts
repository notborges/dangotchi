import { smoothstep, type Vec3 } from "../math";
import { blend, crispMarking, crispMarkingGlsl, type FinishGlsl, type FinishShader } from "./finish";
import { reflection } from "./lighting";

const normalize = ([x, y, z]: Vec3): Vec3 => {
  const length = Math.hypot(x, y, z) || 1;
  return [x / length, y / length, z / length];
};

/** The shine is drawn on in one stroke, whatever the bumps underneath. */
const SHINE_REACH = 72;

/** The cuts follow the whole figure more than its lumps, so they don't break into scraps. */
const smoothedNormal = (normal: Vec3, outward: Vec3, detail: number) =>
  normalize([
    normal[0] * detail + outward[0] * (1 - detail),
    normal[1] * detail + outward[1] * (1 - detail),
    normal[2] * detail + outward[2] * (1 - detail),
  ]);

export const celShader: FinishShader = {
  color({ base, shade, highlight, normal, position, light }) {
    const outward = normalize(position);
    const [x, y, z] = smoothedNormal(normal, outward, 0.42);
    const lit = (x * light[0] + y * light[1]) * 0.74 + 0.67 * z;
    const shine = reflection(position[0] / SHINE_REACH, position[1] / SHINE_REACH, light, 0.7, 0.08, 0.42);
    return blend(blend(base, shade, smoothstep(0.104, 0.096, lit) * 0.8), highlight, smoothstep(0.48, 0.52, shine));
  },
  marking: crispMarking,
};

export const celGlsl: FinishGlsl = {
  color: `
    vec3 outward = normalize(position), smoothed = normalize(normal * .42 + outward * .58);
    float lit = dot(smoothed.xy, light) * .74 + .67 * smoothed.z;
    float shine = reflection(position.xy / ${SHINE_REACH}., .7, .08, .42);
    float litEdge = max(fwidth(lit), .004), shineEdge = max(fwidth(shine), .02);
    color = mix(base, shade, smoothstep(.1 + litEdge, .1 - litEdge, lit) * .8);
    color = mix(color, highlight, smoothstep(.5 - shineEdge, .5 + shineEdge, shine));`,
  marking: crispMarkingGlsl,
};
