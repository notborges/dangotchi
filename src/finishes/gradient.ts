import { smoothstep } from "../math";
import { blend, type FinishGlsl, type FinishShader } from "./finish";

/** Runs from one colour into the next, straight across the body. Markings keep their own colour. */
export const gradientShader: FinishShader = {
  color({ base, shade, neighbour, position, light, marking }) {
    const across = 0.5 - (position[0] * light[0] + position[1] * light[1]) / 135;
    const colored = blend(blend(base, neighbour, 1 - marking), base, smoothstep(0, 0.72, across));
    return blend(colored, shade, smoothstep(0.62, 1.15, across) * 0.7);
  },
};

export const gradientGlsl: FinishGlsl = {
  color: `
    float across = .5 - dot(position.xy, light) / 135.;
    color = mix(mix(base, neighbour, 1. - marking), base, ease(0., .72, across));
    color = mix(color, shade, ease(.62, 1.15, across) * .7);`,
};
