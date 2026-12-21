import type { Rgb } from "../color";
import { clamp, mix, smoothstep, type Vec3 } from "../math";
import { blend, WHITE, type FinishGlsl, type FinishShader, type Surface } from "./finish";
import { bell, sideOf, softbox } from "./lighting";

/** Red, green and blue bend a little differently. */
const DISPERSION = [0.03, 0, -0.03] as const;

const lightsOf = ({ normal, rim, light, position, texture, shading }: Surface) => {
  const side = sideOf(normal, light);
  const behind: Vec3 = [-normal[0], -normal[1], normal[2]];
  return {
    /** Some of that light spreads through the whole body. */
    spread: smoothstep(-0.35, 1, -(position[0] * light[0] + position[1] * light[1]) / 62),
    /** Glass turns what is behind it upside down, so its edge is dark towards the lamp and bright away from it. */
    dark: clamp(bell(rim, 0.3, 0.2) * mix(0.35, 1, smoothstep(-0.7, 0.8, side)) * shading, 0, 1),
    gathered: DISPERSION.map((shift) => clamp(bell(rim, 0.42 + shift, 0.13) * smoothstep(0, 0.9, -side) * texture, 0, 1)) as Rgb,
    edge: smoothstep(0.17, 0.05, rim) * mix(0.45, 1, Math.abs(side)),
    lamp: clamp((softbox(normal, light, 1.95, 0.85, 0.1, 0.035) + softbox(behind, light, 1.75, 0.4, 0.08, 0.04) * 0.75) * texture, 0, 1),
  };
};

export const glassShader: FinishShader = {
  color(surface) {
    const { base, shade, glow, deep, isFarSide, rim } = surface;
    if (isFarSide) return blend(base, deep, bell(rim, 0.3, 0.2));
    const { dark, spread, gathered, edge, lamp } = lightsOf(surface);
    const tinted = blend(blend(base, glow, 0.15 + spread * 0.75), blend(shade, deep, 0.4), dark);
    const brightest = blend(glow, WHITE, 0.7);
    const lit = tinted.map((v, i) => mix(v, brightest[i]!, gathered[i]!)) as Rgb;
    return blend(blend(lit, WHITE, edge * 0.8), WHITE, lamp);
  },
  opacity(surface) {
    const { isFarSide, marking, rim } = surface;
    if (isFarSide) return mix(0.12, 0.42, bell(rim, 0.3, 0.2));
    const { dark, spread, gathered, edge, lamp } = lightsOf(surface);
    const body = mix(mix(0.36 + spread * 0.24, 0.85, dark), 0.9, marking * 0.8);
    return Math.max(body, gathered[1] * 0.85, edge * 0.8, lamp * 0.97);
  },
};

export const glassGlsl: FinishGlsl = {
  color: `
    if (isFarSide) {
      float band = bell(rim, .3, .2);
      color = mix(base, deep, band);
      alpha = mix(.12, .42, band);
    } else {
      float side = sideOf(normal);
      float dark = clamp(bell(rim, .3, .2) * mix(.35, 1., ease(-.7, .8, side)) * shading, 0., 1.);
      vec3 bent = (rim - .42 - vec3(${DISPERSION.map((shift) => shift.toFixed(2)).join(", ")})) / .13;
      vec3 gathered = clamp(exp(-bent * bent) * ease(0., .9, -side) * strength, 0., 1.);
      float edge = ease(.17, .05, rim) * mix(.45, 1., abs(side));
      float spread = ease(-.35, 1., -dot(position.xy, light) / 62.);
      float lamp = softbox(normal, 1.95, vec2(.85, .1), .035) + softbox(vec3(-normal.xy, normal.z), 1.75, vec2(.4, .08), .04) * .75;
      lamp = clamp(lamp * strength, 0., 1.);
      color = mix(mix(base, glow, .15 + spread * .75), mix(shade, deep, .4), dark);
      color = mix(color, mix(glow, vec3(1.), .7), gathered);
      color = mix(mix(color, vec3(1.), edge * .8), vec3(1.), lamp);
      alpha = max(max(mix(mix(.36 + spread * .24, .85, dark), .9, marking * .8), gathered.g * .85), max(edge * .8, lamp * .97));
    }`,
};
