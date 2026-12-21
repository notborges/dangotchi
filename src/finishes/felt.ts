import { clamp, smoothstep } from "../math";
import { blend, type FinishGlsl, type FinishShader } from "./finish";
import { fibre, noise } from "./grain";

export const feltShader: FinishShader = {
  color({ base, shade, highlight, darkness, brightness, grain, rim, texture }) {
    const [x, y, z] = grain;
    const swirl = 40 + noise(y / 7, z / 7, x / 7) * 5;
    const along = fibre(grain);
    const across = noise(x / 4 + swirl, y / 1.6 + swirl, z / 4 + swirl);
    const lit = blend(blend(base, shade, darkness * 0.8), highlight, brightness * 0.6);
    const woven = blend(lit, along > across ? highlight : shade, clamp(Math.abs(along - across) * 0.62 * texture, 0, 1));
    return blend(woven, highlight, smoothstep(0.6, 0.1, rim) * 0.55);
  },
  edge: (rim, [x, y, z], texture) => smoothstep(0, 0.12, rim - 0.02 - noise(x / 2.2, y / 2.2, z / 2.2) * 0.36 * Math.min(1.4, texture)),
  marking: (outside, grain, texture) => smoothstep(0.06, -0.06, outside + (fibre(grain) - 0.5) * 0.16 * Math.min(1.4, texture)),
};

export const feltGlsl: FinishGlsl = {
  color: `
    float along = fibre(grain);
    float across = noise(vec3(grain.x / 4., grain.y / 1.6, grain.z / 4.) + 40. + noise(grain.yzx / 7.) * 5.);
    color = mix(mix(base, shade, darkness * .8), highlight, brightness * .6);
    color = mix(color, along > across ? highlight : shade, clamp(abs(along - across) * .62 * strength, 0., 1.));
    color = mix(color, highlight, ease(.6, .1, rim) * .55);`,
  edge: "ease(0., .12, rim - .02 - noise(grain / 2.2) * .36 * min(1.4, strength))",
  marking: "ease(.06, -.06, outside + (fibre(grain) - .5) * .16 * min(1.4, strength))",
};
