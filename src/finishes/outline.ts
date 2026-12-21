import { blend, crispMarking, crispMarkingGlsl, WHITE, type FinishGlsl, type FinishShader } from "./finish";

export const outlineShader: FinishShader = {
  color({ room, line, isMarked, filled }) {
    const paper = blend(room, WHITE, 0.55);
    return isMarked ? blend(blend(paper, line, 0.3), WHITE, 1 - filled) : paper;
  },
  marking: crispMarking,
};

export const outlineGlsl: FinishGlsl = {
  color: `
    color = mix(room, vec3(1.), .55);
    if (isMarked) color = mix(mix(color, line, .3), vec3(1.), 1. - filled);`,
  marking: crispMarkingGlsl,
};
