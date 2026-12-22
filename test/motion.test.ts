import { expect, test } from "bun:test";
import { bodyNames, character, defaultSettings, temperaments, type TemperamentName } from "dangotchi";
import { Motion } from "../src/motion/motion";
import { restingPose, type Pose } from "../src/motion/pose";
import { Settling } from "../src/motion/settling";

const FRAME = 1 / 60;
const SETTLING_SECONDS = 12;

function run(motion: Motion, seconds: number, onFrame: (pose: Pose) => void) {
  for (let time = 0; time < seconds; time += FRAME) onFrame(motion.step(FRAME, defaultSettings));
}

function isSane(pose: Pose) {
  const values = Object.values(pose).flat(3).filter((value) => typeof value === "number");
  return values.every(Number.isFinite) && pose.stretch > 0.4 && pose.stretch < 1.8 && pose.height > -1 && pose.height < 80;
}

test("whatever happens to it, it stays in one piece and settles down again", () => {
  for (const body of bodyNames) {
    for (const temperament of Object.keys(temperaments) as TemperamentName[]) {
      const motion = new Motion({ ...character("Pedro", body), temperament });
      const check = (pose: Pose) => {
        if (!isSane(pose)) throw new Error(`${temperament} ${body}: ${JSON.stringify(pose)}`);
      };
      const react = [
        () => motion.poke(),
        () => motion.cheer(),
        () => motion.wince(),
        () => motion.follow({ x: 1, y: 1 }),
        () => motion.lookAway(true),
        () => motion.waiting(true),
        () => motion.do("listening", true),
        () => motion.do("thinking", true),
        () => motion.do("talking", true),
        () => motion.sleep(true),
        () => motion.poke(),
      ];
      for (const reaction of react) {
        reaction();
        run(motion, 1, check);
      }
      motion.follow(null);
      motion.lookAway(false);
      motion.waiting(false);
      for (const task of ["listening", "thinking", "talking"] as const) motion.do(task, false);
      motion.sleep(false);

      let hasOpenEyes = false;
      let isStanding = false;
      run(motion, SETTLING_SECONDS, (pose) => {
        check(pose);
        hasOpenEyes ||= pose.shut < 0.1;
        isStanding ||= Math.abs(pose.stretch - 1) < 0.05 && Math.abs(Math.sin(pose.yaw / 2)) < 0.35;
      });
      expect({ body, temperament, hasOpenEyes, isStanding }).toEqual({ body, temperament, hasOpenEyes: true, isStanding: true });
    }
  }
}, 30_000);

test("a still one always comes to rest again after a reaction, without a jump", () => {
  for (const body of bodyNames) {
    for (const temperament of Object.keys(temperaments) as TemperamentName[]) {
      const someone = { ...character("Pedro", body), temperament };
      const motion = new Motion(someone);
      const settling = new Settling(restingPose(someone), 0);
      motion.cheer();
      let last = restingPose(someone);
      let seconds = 0;
      do {
        const live = motion.step(FRAME, defaultSettings);
        const pose = settling.between(live, motion.isBusy, FRAME);
        const turned = Math.abs(Math.sin((pose.yaw - last.yaw) / 2));
        if (!isSane(pose) || turned > 0.35) throw new Error(`${temperament} ${body} turned ${turned}: ${JSON.stringify(pose)}`);
        last = pose;
        seconds += FRAME;
      } while (!settling.isDone && seconds < SETTLING_SECONDS);
      expect({ body, temperament, isDone: settling.isDone }).toEqual({ body, temperament, isDone: true });
      expect(last).toEqual(restingPose(someone));
    }
  }
}, 30_000);
