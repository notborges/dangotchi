import { clamp, smoothstep } from "../math";
import { speechAt } from "../motion/speech";
import { forms, type MarkForm } from "./forms";
import type { MarkName } from "./mark";
import type { Circle } from "./mesh";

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
}

export interface Mark {
  /** What it needs around its middle. Mirrored when it is on the left. */
  room: readonly Circle[];
  /** Where it would rather be, seen from the face: 0 is beside it and 90 above it, and more than 90 is on its other side. */
  toward: number;
  /** Runs down along the edge of the head instead of staying in one place: how far it is by now, from 0 to 1. */
  slidAt?(seconds: number): number;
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
  room: [[-13, -1, 13], [0, 3, 17], [13, -1, 13], [-14, -20, 6], [-24, -29, 4]],
  toward: 62,
  play(moment) {
    const { seconds, side } = moment;
    const puffs = [0, 0.5].map((ahead): Part => {
      const t = cycle(seconds + ahead * PUFF_SECONDS, PUFF_SECONDS);
      return {
        form: forms.puff,
        x: side * (-25.5 + 14.5 * t),
        y: -29.5 + 12 * t,
        size: popped(moment) * (0.42 + 0.52 * t) * smoothstep(0, 0.14, t) * smoothstep(1, 0.84, t),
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
  room: [[0, 10, 15.5], [0, -8, 7], [0, -19.2, 6.4]],
  toward: 48,
  play(moment) {
    const { seconds, side } = moment;
    const bob = wave(seconds, 2.2);
    const tilt = side * 0.12 + wave(seconds, 3.1) * 0.09 + shaken(seconds - 0.1, 15, 5) * 0.3;
    const size = popped(moment);
    return [
      { isStroke: true, form: forms.point, x: 0, y: -19.2 * size + Math.max(0, bob) * 1.5, size: popped(moment, 0.09) },
      { isStroke: true, form: forms.hook, x: 0, y: bob * 1.6, size, tilt, turn: wave(seconds, 4.4) * 0.4, stretch: 1 + shaken(seconds - 0.14, 19, 7) * 0.12 },
    ];
  },
};

const exclamation: Mark = {
  room: [[0, 11, 8], [0, 0, 7], [0, -19.4, 6.4]],
  toward: 55,
  play(moment) {
    const { seconds, side } = moment;
    const tilt = side * 0.2 + shaken(seconds - 0.05, 30, 5) * 0.35;
    const size = popped(moment);
    const hop = Math.abs(shaken(seconds - 0.08, 13, 4)) * 5;
    return [
      { isStroke: true, form: forms.point, x: Math.sin(tilt) * -19.4 * size, y: Math.cos(tilt) * -19.4 * size, size: popped(moment, 0.07) },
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
      const size = (isSmall ? 0.6 + 0.4 * t : 0.36 + 0.68 * t) * smoothstep(0, 0.12, t);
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
const DROP_SIZE = 0.86;
const sweat: Mark = {
  room: [[0, 0, 8.8 * DROP_SIZE], [0, 8 * DROP_SIZE, 6 * DROP_SIZE], [0, 17 * DROP_SIZE, 2.8 * DROP_SIZE]],
  toward: 0,
  slidAt: (seconds) => smoothstep(0.24, 0.95, cycle(seconds, DRIP_PERIOD)),
  play(moment) {
    const t = cycle(moment.seconds, DRIP_PERIOD);
    const seconds = t * DRIP_PERIOD;
    const speed = Math.sin(Math.PI * clamp((t - 0.24) / 0.71, 0, 1));
    return [
      {
        form: forms.drop,
        x: 0,
        y: 0,
        size: DROP_SIZE * popped({ ...moment, seconds }) * smoothstep(1, 0.86, t),
        stretch: 1 + speed * 0.14 + shaken(seconds - 0.1, 20, 7) * 0.12,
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
