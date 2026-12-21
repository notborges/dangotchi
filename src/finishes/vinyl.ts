import { clamp, smoothstep } from "../math";
import { blend, WHITE, type FinishGlsl, type FinishShader } from "./finish";
import { bell, sideOf, softbox } from "./lighting";

export const vinylShader: FinishShader = {
  color({ base, deep, highlight, glow, normal, rim, light, towardLight, brightness, texture }) {
    const lit = towardLight * 0.74 + 0.67 * normal[2];
    let color = blend(blend(base, deep, smoothstep(0.5, -0.5, lit)), highlight, brightness * 0.35);
    const away = smoothstep(0.1, 0.8, -sideOf(normal, light));
    color = blend(color, glow, clamp(bell(rim, 0.2, 0.1) * away * 0.85 * texture, 0, 1));
    const lamp = softbox(normal, light, 1.42, 0.5, 0.3, 0.035);
    const halo = softbox(normal, light, 1.5, 0.95, 0.65, 0.5) * 0.14;
    return blend(color, WHITE, clamp((lamp * 0.9 + halo) * texture, 0, 1));
  },
};

export const vinylGlsl: FinishGlsl = {
  color: `
    color = mix(mix(base, deep, ease(.5, -.5, towardLight * .74 + .67 * normal.z)), highlight, brightness * .35);
    color = mix(color, glow, clamp(bell(rim, .2, .1) * ease(.1, .8, -sideOf(normal)) * .85 * strength, 0., 1.));
    float lamp = softbox(normal, 1.42, vec2(.5, .3), .035), halo = softbox(normal, 1.5, vec2(.95, .65), .5) * .14;
    color = mix(color, vec3(1.), clamp((lamp * .9 + halo) * strength, 0., 1.));`,
};
