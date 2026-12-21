import type { Rgb } from "../color";
import { clamp, smoothstep } from "../math";
import { blend, WHITE, type FinishGlsl, type FinishShader } from "./finish";
import { noise, stroke, type Grain } from "./grain";

export const crayonShader: FinishShader = {
  color({ base, shade, room, darkness, grain, texture }) {
    const [x, y, z] = grain;
    const strokes = stroke(grain, 13, 1.9, 7);
    const wax = noise(x / 1.3, y / 1.3, z / 1.3);
    const colored = blend(base, shade, clamp(darkness * 0.75 + smoothstep(0.6, 0.85, strokes) * 0.35, 0, 1));
    const bare = smoothstep(0.4, 0.24, strokes * 0.72 + wax * 0.38 - darkness * 0.12) * Math.min(1, texture) * 0.8;
    return blend(colored, blend(room, WHITE, 0.3), bare);
  },
  edge: (rim, [x, y, z], texture) => smoothstep(0, 0.1, rim - 0.02 - noise(x / 3.2, y / 3.2, z / 3.2) * 0.3 * texture),
  marking: (outside, grain, texture) => smoothstep(0.05, -0.05, outside + (stroke(grain, 9, 1.8, 6) - 0.5) * 0.22 * texture),
};

export function crayonEye(color: Rgb, grain: Grain, texture: number): Rgb {
  const amount = smoothstep(0.5, 0.25, stroke(grain, 9, 1.7, 6)) * Math.min(1, texture);
  const isPale = (color[0] + color[1] + color[2]) * 0.33 > 0.5;
  return blend(color, color.map((v) => (isPale ? v * 0.94 : v + 0.09)) as Rgb, amount);
}

export const crayonGlsl: FinishGlsl = {
  color: `
    float strokes = stroke(grain, 13., 1.9, 7.), wax = noise(grain / 1.3);
    color = mix(base, shade, clamp(darkness * .75 + ease(.6, .85, strokes) * .35, 0., 1.));
    float bare = ease(.4, .24, strokes * .72 + wax * .38 - darkness * .12) * min(1., strength) * .8;
    color = mix(color, mix(room, vec3(1.), .3), bare);`,
  edge: "ease(0., .1, rim - .02 - noise(grain / 3.2) * .3 * strength)",
  marking: "ease(.05, -.05, outside + (stroke(grain, 9., 1.8, 6.) - .5) * .22 * strength)",
};

export const crayonEyeGlsl = `
    float amount = ease(.5, .25, stroke(grain, 9., 1.7, 6.)) * min(1., strength);
    color = mix(color, dot(color, vec3(.33)) > .5 ? color * .94 : color + .09, amount);`;
