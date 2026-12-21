import { crispMarking, crispMarkingGlsl, type FinishGlsl, type FinishShader } from "./finish";

export const flatShader: FinishShader = { color: ({ base }) => base, marking: crispMarking };
export const flatGlsl: FinishGlsl = { color: "color = base;", marking: crispMarkingGlsl };
