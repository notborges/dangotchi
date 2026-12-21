import { clamp, mix, smoothstep } from "../math";
import { blend, WHITE, type FinishGlsl, type FinishShader } from "./finish";
import { softbox } from "./lighting";

/** Light gets in everywhere, so it is richest where it is thick, and thin parts and the side away from the lamp glow. */
export const jellyShader: FinishShader = {
  color({ base, juice, glow, normal, rim, light, position, marking, shading, texture }) {
    const thickness = (1 - Math.exp(-1.9 * rim * shading)) * smoothstep(100, 40, Math.hypot(...position));
    const through = smoothstep(0.75, -0.75, (position[0] * light[0] + position[1] * light[1]) / 62) * Math.min(1.3, texture);
    const glowing = blend(base, glow, 0.55);
    let color = blend(glowing, blend(base, blend(juice, base, marking), 0.9), thickness);
    color = blend(color, glowing, clamp(through * through * 0.85, 0, 1));
    return blend(color, WHITE, clamp(softbox(normal, light, 1.35, 0.5, 0.24, 0.4) * 0.5 * texture, 0, 1));
  },
  opacity: ({ rim }) => mix(0.8, 0.97, smoothstep(0, 0.5, rim)),
};

export const jellyGlsl: FinishGlsl = {
  color: `
    float thickness = (1. - exp(-1.9 * rim * shading)) * ease(100., 40., length(position));
    float through = ease(.75, -.75, dot(position.xy, light) / 62.) * min(1.3, strength);
    vec3 glowing = mix(base, glow, .55);
    color = mix(glowing, mix(base, mix(juice, base, marking), .9), thickness);
    color = mix(color, glowing, clamp(through * through * .85, 0., 1.));
    color = mix(color, vec3(1.), clamp(softbox(normal, 1.35, vec2(.5, .24), .4) * .5 * strength, 0., 1.));
    alpha *= mix(.8, .97, ease(0., .5, rim));`,
};
