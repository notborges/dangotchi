import { smoothstep } from "../math";

/** Phrases with a breath in between, and never an even beat. `time` runs faster for someone who talks faster. */
export function speechAt(time: number) {
  const loudness = smoothstep(-0.75, -0.3, Math.sin(time * 1.7 + 0.4 + Math.sin(time * 0.61) * 0.7));
  const syllable = Math.sin(time * 17 + Math.sin(time * 5.3));
  return { loudness, beat: syllable * (0.7 + 0.3 * Math.sin(time * 7.1)) * loudness, sway: Math.sin(time * 2.3) };
}
