import { smoothstep } from "../math";
import { blend, type FinishGlsl, type FinishShader } from "./finish";
import { bell } from "./lighting";

export const softShader: FinishShader = {
  color({ base, shade, highlight, glow, darkness, brightness, normal, rim }) {
    const lit = blend(blend(base, shade, darkness), highlight, brightness);
    const bounced = smoothstep(0.35, 1, -normal[1]);
    return blend(blend(lit, base, bounced * 0.35), glow, bounced * bell(rim, 0.25, 0.22) * 0.45);
  },
};

export const softGlsl: FinishGlsl = {
  color: `
    float bounced = ease(.35, 1., -normal.y);
    color = mix(mix(base, shade, darkness), highlight, brightness);
    color = mix(mix(color, base, bounced * .35), glow, bounced * bell(rim, .25, .22) * .45);`,
};
