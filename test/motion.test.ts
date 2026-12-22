import { expect, test } from "bun:test";
import { bodyNames, character, defaultSettings, temperaments, type TemperamentName } from "dangotchi";
import { reactionsOf } from "../src/element/reactions";
import { actionNames, type ActionName } from "../src/motion/actions";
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
      const changes = [
        ...actionNames.map((action) => () => motion.do(action)),
        ...actionNames.map((action) => () => motion.do(action, true)),
        () => motion.follow({ x: 1, y: 1 }),
        () => motion.lookAway(true),
        () => motion.do("poke"),
      ];
      for (const change of changes) {
        change();
        run(motion, 0.8, check);
      }
      motion.follow(null);
      motion.lookAway(false);
      for (const action of actionNames) motion.do(action, false);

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

const newMotion = (temperament: TemperamentName = "curious") => new Motion({ ...character("Pedro", "mochi"), temperament });
const markAfter = (motion: Motion, seconds: number) => {
  let mark: Pose["mark"] = null;
  run(motion, seconds, (pose) => (mark = pose.mark));
  return (mark as Pose["mark"])?.name ?? null;
};

test.each(actionNames)("%s ends by itself once, and lasts until it is turned off", (action) => {
  for (const temperament of Object.keys(temperaments) as TemperamentName[]) {
    const motion = newMotion(temperament);
    motion.do(action);
    run(motion, 0.5, () => {});
    expect(motion.isBusy).toBe(true);
    run(motion, SETTLING_SECONDS, () => {});
    expect(motion.isBusy).toBe(false);

    motion.do(action, true);
    run(motion, 40, () => {});
    expect(motion.isBusy).toBe(true);
    motion.do(action, false);
    run(motion, 3, () => {});
    expect(motion.isBusy).toBe(false);
  }
});

test("the latest one counts, and it goes back to the one before", () => {
  const motion = newMotion();
  motion.do("thinking", true);
  motion.do("asking", true);
  expect(markAfter(motion, 1)).toBe("question");
  motion.do("wince", false);
  expect(markAfter(motion, 1)).toBe("question");
  motion.do("talking");
  expect(markAfter(motion, 1)).toBe("sound");
  expect(markAfter(motion, 5)).toBe("question");
  motion.do("asking", false);
  expect(markAfter(motion, 1)).toBe("thought");
});

test.each<ActionName>(["cheer", "wince"])("%s puts an end to waiting and sleeping, but not to thinking and asking", (news) => {
  for (const action of ["thinking", "waiting", "sleep", "asking"] as const) {
    const motion = newMotion();
    motion.do(action, true);
    run(motion, 5, () => {});
    motion.do(news);
    run(motion, 5, () => {});
    expect(motion.isActing).toBe(action === "thinking" || action === "asking");
  }
});

test("one that it can't do now gives way to the one below it", () => {
  const motion = newMotion();
  motion.do("thinking", true);
  motion.do("sleep", true);
  motion.follow({ x: 1, y: 0 });
  expect(markAfter(motion, 5)).toBe("thought");
  motion.follow(null);
  expect(markAfter(motion, 5)).toBe("snooze");
});

test("no argument or an event means once, and anything else counts as yes or no", () => {
  const told: unknown[] = [];
  const { waiting } = reactionsOf({ tell: (_action, extent) => told.push(extent), follow() {}, lookAway() {} });
  const call: (...args: any[]) => void = waiting;
  call();
  for (const on of [{ type: "click" }, true, 1, "yes", false, undefined, null, 0, ""]) call(on);
  expect(told).toEqual(["once", "once", true, true, true, false, false, false, false, false]);
});

test("a mark comes and goes smoothly, and one is gone before the next appears", () => {
  const motion = newMotion();
  let last: Pose["mark"] = null;
  const check = ({ mark }: Pose) => {
    const [before, now] = [last?.presence ?? 0, mark?.presence ?? 0];
    expect(Math.abs(now - before)).toBeLessThan(0.15);
    if (mark?.name !== last?.name) expect(Math.max(before, now)).toBeLessThan(0.15);
    last = mark;
  };
  for (const action of ["thinking", "poke", "cheer", "talking", "sleep", "wince"] as const) {
    motion.do(action);
    run(motion, 1.3, check);
  }
});

test("a still one always comes to rest again after a reaction, without a jump", () => {
  for (const body of bodyNames) {
    for (const temperament of Object.keys(temperaments) as TemperamentName[]) {
      const action = actionNames[(bodyNames.indexOf(body) + Object.keys(temperaments).indexOf(temperament)) % actionNames.length]!;
      const someone = { ...character("Pedro", body), temperament };
      const motion = new Motion(someone);
      const settling = new Settling(restingPose(someone), 0);
      motion.do(action);
      let last = restingPose(someone);
      let seconds = 0;
      do {
        const live = motion.step(FRAME, defaultSettings);
        const pose = settling.between(live, motion.isBusy, FRAME);
        const turned = Math.abs(Math.sin((pose.yaw - last.yaw) / 2));
        if (!isSane(pose) || turned > 0.35) throw new Error(`${temperament} ${body} turned ${turned}: ${JSON.stringify(pose)}`);
        last = pose;
        seconds += FRAME;
      } while (!settling.isDone && seconds < 2 * SETTLING_SECONDS);
      expect({ body, temperament, action, isDone: settling.isDone }).toEqual({ body, temperament, action, isDone: true });
      expect(last).toEqual(restingPose(someone));
    }
  }
}, 30_000);
