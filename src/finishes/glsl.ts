import { finishNames, type FinishName } from ".";
import { celGlsl } from "./cel";
import { crayonEyeGlsl, crayonGlsl } from "./crayon";
import { feltGlsl } from "./felt";
import { softMarkingGlsl, type FinishGlsl } from "./finish";
import { flatGlsl } from "./flat";
import { glassGlsl } from "./glass";
import { gradientGlsl } from "./gradient";
import { jellyGlsl } from "./jelly";
import { outlineGlsl } from "./outline";
import { softGlsl } from "./soft";
import { vinylGlsl } from "./vinyl";

const glsl: Record<FinishName, FinishGlsl> = {
  soft: softGlsl,
  vinyl: vinylGlsl,
  jelly: jellyGlsl,
  glass: glassGlsl,
  felt: feltGlsl,
  gradient: gradientGlsl,
  flat: flatGlsl,
  cel: celGlsl,
  outline: outlineGlsl,
  crayon: crayonGlsl,
};

const forEachFinish = (statement: (finish: FinishGlsl) => string) =>
  finishNames.map((name, index) => `if (finish == ${index}) { ${statement(glsl[name])} }`).join("\n  else ");

export const finishGlsl = {
  color: forEachFinish(({ color }) => color),
  edge: forEachFinish(({ edge }) => (edge ? `alpha = ${edge};` : "")),
  marking: forEachFinish(({ marking }) => `marking = ${marking ?? softMarkingGlsl};`),
  eye: `if (finish == ${finishNames.indexOf("crayon")}) { ${crayonEyeGlsl} }`,
};
