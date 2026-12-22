export type MarkName = "thought" | "question" | "exclamation" | "snooze" | "sparkles" | "sweat" | "sound";

/** The mark over its head, if what it is doing has one. */
export interface MarkMoment {
  name: MarkName;
  /** Since it appeared. */
  seconds: number;
  /** 0 gone, 1 fully there. */
  presence: number;
  /** Where it is in what it is saying, for `speechAt`. */
  speechTime: number;
}

/** The `seconds` at which each mark looks best when it has to hold still. */
export const stillMoments: Record<MarkName, number> = {
  thought: 1.65,
  question: 2,
  exclamation: 2,
  snooze: 2.1,
  sparkles: 1.5,
  sweat: 0.9,
  sound: 1,
};
