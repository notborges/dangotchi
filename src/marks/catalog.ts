import { clamp, smoothstep } from "../math";
import { speechAt } from "../motion/speech";
import { forms } from "./forms";
import type { MarkName } from "./mark";
import type { Circle, MarkForm } from "./mesh";

/** Where one solid of a mark is, from the mark's own middle with y pointing up. Angles are in radians. */
export interface Part {
  form: MarkForm;
  x: number;
  y: number;
  size: number;
  tilt?: number;
  turn?: number;
  stretch?: number;
  opacity?: number;
  /** One stroke, which is all there is of it in a drawing made of lines. */
  isStroke?: boolean;
}

interface Moment {
  seconds: number;
  presence: number;
  speechTime: number;
  /** The side of the head it is on: -1 left, 1 right. */
  side: 1 | -1;
  /** There are few pixels, so fewer and larger solids read better. */
  isSmall: boolean;
  /** How far the edge of the head has moved out after sliding down it, from 0 to 1. */
  edgeAt(slid: number): number;
}

export interface Mark {
  /** What it needs around its middle. Mirrored when it is on the left. */
  room: readonly Circle[];
  /** Where it would rather be, seen from the face: 0 is beside it and 90 above it, and more than 90 is on its other side. */
  toward: number;
  /** Runs down the side of the head instead of floating next to it, and stands out from it by its colour. */
  slides?: boolean;
  /** Left out where there are too few pixels for it. */
  isExtra?: boolean;
  play(moment: Moment): Part[];
}

/** Pops up a little too large, and the same way backwards. */
const ENTRANCE = 0.26;
function popped({ seconds, presence }: Moment, delay = 0) {
  const t = clamp(Math.min(presence, (seconds - delay) / ENTRANCE), 0, 1) - 1;
  return 1 + 3 * t ** 3 + 2 * t ** 2;
}

/** Rocks after something shook it, and comes to rest. */
const shaken = (seconds: number, pace: number, rest: number) => (seconds <= 0 ? 0 : Math.sin(seconds * pace) * Math.exp(-seconds * rest));
const wave = (seconds: number, period: number) => Math.sin((seconds / period) * 2 * Math.PI);
const cycle = (seconds: number, period: number) => (seconds / period) % 1;

const PUFF_SECONDS = 2.2;
/** Puffs rise from the head, and the cloud swells a little with each one it takes in. */
const thought: Mark = {
  room: [[-13, -1, 13], [0, 3, 17], [13, -1, 13], [-15, -19, 6], [-22, -27, 4]],
  toward: 62,
  play(moment) {
    const { seconds, side } = moment;
    const puffs = [0, 0.5].map((ahead): Part => {
      const t = cycle(seconds + ahead * PUFF_SECONDS, PUFF_SECONDS);
      return {
        form: forms.puff,
        x: side * (-24 + 14 * t),
        y: -29 + 19 * t,
        size: popped(moment) * (0.5 + 0.6 * t) * smoothstep(0, 0.14, t),
      };
    });
    const sinceFed = cycle(seconds, PUFF_SECONDS / 2);
    const fed = seconds < PUFF_SECONDS / 2 ? 0 : shaken(sinceFed, 11, 4.5);
    return [
      ...puffs,
      {
        form: forms.cloud,
        x: 0,
        y: 1 + wave(seconds, 2.8) * 1.3,
        size: popped(moment, 0.1) * (1 + fed * 0.1),
        stretch: 1 + fed * 0.12,
        tilt: wave(seconds, 4.3) * 0.07,
        turn: wave(seconds, 3.6) * 0.3,
      },
    ];
  },
};

const question: Mark = {
  room: [[0, 10, 15.5], [0, -8, 7], [0, -18.5, 6.5]],
  toward: 48,
  play(moment) {
    const { seconds, side } = moment;
    const bob = wave(seconds, 2.2);
    const tilt = side * 0.12 + wave(seconds, 3.1) * 0.09 + shaken(seconds - 0.1, 15, 5) * 0.3;
    const size = popped(moment);
    return [
      { isStroke: true, form: forms.point, x: 0, y: -18.5 * size + Math.max(0, bob) * 1.5, size: popped(moment, 0.09) },
      { isStroke: true, form: forms.hook, x: 0, y: bob * 1.6, size, tilt, turn: wave(seconds, 4.4) * 0.4, stretch: 1 + shaken(seconds - 0.14, 19, 7) * 0.12 },
    ];
  },
};

const exclamation: Mark = {
  room: [[0, 11, 8], [0, 0, 7], [0, -17, 6.5]],
  toward: 55,
  play(moment) {
    const { seconds, side } = moment;
    const tilt = side * 0.2 + shaken(seconds - 0.05, 30, 5) * 0.35;
    const size = popped(moment);
    const hop = Math.abs(shaken(seconds - 0.08, 13, 4)) * 5;
    return [
      { isStroke: true, form: forms.point, x: Math.sin(tilt) * -17.5, y: -17.5 * size, size: popped(moment, 0.07) },
      { isStroke: true, form: forms.stroke, x: 0, y: hop, size, tilt, stretch: 1 + shaken(seconds, 22, 6) * 0.2 },
    ];
  },
};

const SNOOZE_PERIOD = 2.8;
const snooze: Mark = {
  room: [[-10, -20, 5], [-5, -5, 8], [9, 16, 13.5]],
  toward: 50,
  play(moment) {
    const { seconds, side, presence, isSmall } = moment;
    return [0, 1].flatMap((order): Part[] => {
      const age = seconds - (order * SNOOZE_PERIOD) / 2;
      if (age < 0) return [];
      const t = cycle(age, SNOOZE_PERIOD);
      const size = (isSmall ? 0.7 + 0.45 * t : 0.36 + 0.68 * t) * smoothstep(0, 0.12, t);
      return [
        {
          form: forms.z,
          isStroke: true,
          x: side * (-13 + 22 * t ** 1.3 + wave(t, 0.9) * 2),
          y: -27 + 43 * t ** 1.15,
          size: size * popped({ ...moment, seconds: 1 }),
          tilt: side * 0.1 + wave(t, 0.8) * 0.2,
          turn: wave(t, 1) * 0.35,
          opacity: smoothstep(1, 0.84, t) * smoothstep(0, 0.3, presence),
        },
      ];
    });
  },
};

const sparkle = (toward: number, scale: number, delay: number, isExtra = false): Mark => ({
  room: [[0, 0, 15 * scale]],
  toward,
  isExtra,
  play(moment) {
    const seconds = moment.seconds - delay;
    const twinkle = 0.84 + 0.16 * wave(seconds + 0.2, 0.62 + delay);
    return [
      {
        form: forms.star,
        x: 0,
        y: wave(seconds, 1.9) * 1.5,
        size: scale * popped(moment, delay) * twinkle,
        tilt: shaken(seconds, 9, 3) * 0.9 + wave(seconds, 2.3) * 0.12,
        turn: wave(seconds, 1.7) * 0.5,
      },
    ];
  },
});

const DRIP_PERIOD = 1.9;
export const SLIDE_LENGTH = 27;
const sweat: Mark = {
  room: [[0, 0, 8.6], [0, 10, 6]],
  toward: 180,
  slides: true,
  play(moment) {
    const { seconds, edgeAt } = moment;
    const t = cycle(seconds, DRIP_PERIOD);
    const slid = smoothstep(0.24, 0.95, t);
    const speed = Math.sin(Math.PI * clamp((t - 0.24) / 0.71, 0, 1));
    return [
      {
        form: forms.drop,
        x: edgeAt(slid),
        y: -slid * SLIDE_LENGTH,
        size: popped({ ...moment, seconds: t * DRIP_PERIOD }) * smoothstep(1, 0.86, t),
        stretch: 1 + speed * 0.14 + shaken(t * DRIP_PERIOD - 0.1, 20, 7) * 0.12,
      },
    ];
  },
};

const SOUND_ANGLE = 0.6;
const sound: Mark = {
  room: [[-9, -6, 8], [0, 0, 13], [9, 6, 15]],
  toward: 34,
  play(moment) {
    const { side, speechTime } = moment;
    const { loudness, beat } = speechAt(speechTime);
    const volume = 0.66 + 0.2 * loudness + 0.12 * beat;
    return forms.waves.map((form, order): Part => {
      // Each one is only a little behind the last, or they would run into each other.
      const ripple = 0.05 * speechAt(speechTime - order * 0.07).beat;
      const size = popped(moment, order * 0.08) * (volume + ripple);
      return {
        form,
        isStroke: true,
        x: side * -12 * Math.cos(SOUND_ANGLE),
        y: -12 * Math.sin(SOUND_ANGLE),
        size,
        tilt: side > 0 ? -SOUND_ANGLE : SOUND_ANGLE + Math.PI,
      };
    });
  },
};

export const marks: Record<MarkName, readonly Mark[]> = {
  thought: [thought],
  question: [question],
  exclamation: [exclamation],
  snooze: [snooze],
  sparkles: [sparkle(48, 1, 0), sparkle(135, 0.8, 0.12), sparkle(8, 0.62, 0.22, true)],
  sweat: [sweat],
  sound: [sound],
};
