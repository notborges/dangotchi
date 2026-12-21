import type { FinishName } from ".";
import { celShader } from "./cel";
import { crayonShader } from "./crayon";
import { feltShader } from "./felt";
import type { FinishShader } from "./finish";
import { flatShader } from "./flat";
import { glassShader } from "./glass";
import { gradientShader } from "./gradient";
import { jellyShader } from "./jelly";
import { outlineShader } from "./outline";
import { softShader } from "./soft";
import { vinylShader } from "./vinyl";

export const finishShaders: Record<FinishName, FinishShader> = {
  soft: softShader,
  vinyl: vinylShader,
  jelly: jellyShader,
  glass: glassShader,
  felt: feltShader,
  gradient: gradientShader,
  flat: flatShader,
  cel: celShader,
  outline: outlineShader,
  crayon: crayonShader,
};
