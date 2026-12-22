import { character, finishNames, type BodyName } from "dangotchi";
import { join } from "node:path";
import { encodePng } from "../../src/png/encode";
import { STROKE, wordmark } from "../../site/wordmark-shape";
import type { ActionName } from "../../src/motion/actions";
import { Canvas, saveAnimation } from "./canvas";
import { FRAMES_PER_SECOND, perform, type Cue } from "./performance";

const docs = join(import.meta.dir, "../../docs");
const crowd = "Kate Ivan Luna Ravi Clara Lucy Hugo Mia Omar Finn Aiko Theo Zoe Sam Jack Tara".split(" ");
const CROWD_COLUMNS = 8;
const CELL = 160;

const cue = (at: number, action: Cue["do"]): Cue => ({ at, do: action });
/** Follows typing from left to right. */
const typing = Array.from({ length: 30 }, (_, i) => cue(0.5 + i * 0.1, (motion) => motion.follow({ x: -0.9 + i * 0.06, y: 0.75 })));

const once = (action: ActionName) => [cue(0.4, (motion) => motion.do(action))];
const between = (from: number, to: number, action: ActionName) => [cue(from, (motion) => motion.do(action, true)), cue(to, (motion) => motion.do(action, false))];

const reactions: Record<string, { name: string; body: BodyName; seconds: number; cues: Cue[]; seed?: number }> = {
  poke: { name: "Finn", body: "bubble", seconds: 3.4, cues: once("poke") },
  cheer: { name: "Kate", body: "bunny", seconds: 3.4, cues: once("cheer") },
  wince: { name: "Mia", body: "kite", seconds: 3.6, cues: once("wince") },
  greet: { name: "Leo", body: "heart", seconds: 3.6, cues: once("greet") },
  listening: { name: "Ravi", body: "frog", seconds: 6, cues: between(0.3, 5.2, "listening") },
  thinking: { name: "Tara", body: "cat", seconds: 6, cues: between(0.3, 5.2, "thinking") },
  talking: { name: "Popo", body: "robot", seconds: 5, cues: between(0.3, 4.2, "talking") },
  asking: { name: "Theo", body: "star", seconds: 5, cues: between(0.3, 4.2, "asking") },
  waiting: { name: "Popo", body: "robot", seconds: 9, cues: between(0.2, 7.6, "waiting") },
  sleep: { name: "Ivan", body: "bear", seconds: 7.4, cues: between(0.3, 6, "sleep") },
  follow: { name: "Hana", body: "mochi", seconds: 4.6, cues: [...typing, cue(3.7, (motion) => motion.follow(null))], seed: 2 },
  lookAway: { name: "Lucy", body: "sprout", seconds: 4, cues: [cue(0.5, (motion) => motion.lookAway(true)), cue(2.7, (motion) => motion.lookAway(false))] },
};

function drawCrowd() {
  const seconds = 6;
  const cast = crowd.map((name, i) => ({ character: character(name), poses: perform(name, undefined, seconds, [], i + 1) }));
  return saveAnimation(join(docs, "crowd.webp"), seconds * FRAMES_PER_SECOND, (frame) => {
    const canvas = new Canvas(CROWD_COLUMNS * CELL, Math.ceil(crowd.length / CROWD_COLUMNS) * CELL);
    cast.forEach(({ character, poses }, i) =>
      canvas.portrait({ character, pose: poses[frame]! }, (i % CROWD_COLUMNS) * CELL, Math.floor(i / CROWD_COLUMNS) * CELL, CELL),
    );
    return canvas;
  });
}

function drawFinishes() {
  const seconds = 5;
  const columns = finishNames.length / 2;
  const model = character("Clara");
  const poses = perform("Clara", undefined, seconds, [cue(1.4, (motion) => motion.twirl())], 4);
  return saveAnimation(join(docs, "finishes.webp"), seconds * FRAMES_PER_SECOND, (frame) => {
    const canvas = new Canvas(columns * CELL, 2 * CELL);
    finishNames.forEach((finish, i) =>
      canvas.portrait({ character: model, pose: poses[frame]!, finish }, (i % columns) * CELL, Math.floor(i / columns) * CELL, CELL),
    );
    return canvas;
  });
}

function drawReaction(reaction: string) {
  const { name, body, seconds, cues, seed } = reactions[reaction]!;
  const model = character(name, body);
  const poses = perform(name, body, seconds, cues, seed);
  return saveAnimation(join(docs, "reactions", `${reaction}.webp`), poses.length, (frame) => {
    const canvas = new Canvas(CELL, CELL);
    canvas.portrait({ character: model, pose: poses[frame]!, marks: true }, 0, 0, CELL);
    return canvas;
  });
}

function drawLetters(scale: number, ink: number[]) {
  const { width, height, strokes, dot } = wordmark;
  const letters = new Canvas(Math.ceil(width * scale), Math.ceil(height * scale));
  for (let y = 0; y < letters.height; y++) {
    for (let x = 0; x < letters.width; x++) {
      const [px, py] = [(x + 0.5) / scale, (y + 0.5) / scale];
      let distance = Math.hypot(px - dot.x, py - dot.y) - dot.radius;
      for (const points of strokes) {
        for (let i = 1; i < points.length; i++) {
          const [ax, ay] = points[i - 1]!;
          const [dx, dy] = [points[i]![0] - ax, points[i]![1] - ay];
          const along = Math.min(1, Math.max(0, ((px - ax) * dx + (py - ay) * dy) / (dx * dx + dy * dy || 1)));
          distance = Math.min(distance, Math.hypot(px - ax - dx * along, py - ay - dy * along) - STROKE / 2);
        }
      }
      letters.cover(x, y, ink, Math.min(1, Math.max(0, 0.5 - distance * scale)));
    }
  }
  return letters;
}

/** The square that puts the ball exactly where the o goes. */
function placeOfO(scale: number) {
  const { o } = wordmark;
  const size = Math.round((o.radius / wordmark.ball.radius) * 200 * scale);
  const left = Math.round(o.x * scale - size / 2);
  const top = Math.round(o.y * scale - (wordmark.ball.y / 200) * size);
  return { left, top, size };
}

function drawWordmark(theme: "light" | "dark") {
  const scale = 2;
  const letters = drawLetters(scale, theme === "light" ? [27, 26, 31] : [243, 241, 246]);
  const { left, top, size } = placeOfO(scale);
  const seconds = 6;
  const poses = perform("Hana", "ball", seconds, [cue(2.6, (motion) => motion.do("cheer"))], 3);
  return saveAnimation(join(docs, `wordmark-${theme}.webp`), seconds * FRAMES_PER_SECOND, (frame) => {
    const canvas = letters.copy();
    canvas.portrait({ character: character("Hana", "ball"), pose: poses[frame]!, settings: { shadow: 0 } }, left, top, size);
    return canvas;
  });
}

/** What shows when somebody shares the site. */
async function drawShareCard() {
  const canvas = new Canvas(1200, 630);
  for (let y = 0; y < canvas.height; y++) for (let x = 0; x < canvas.width; x++) canvas.cover(x, y, [255, 210, 222], 1);
  const scale = 1.42;
  const letters = drawLetters(scale, [66, 10, 33]);
  const at = { x: Math.round((canvas.width - letters.width) / 2), y: 76 };
  for (let y = 0; y < letters.height; y++) {
    for (let x = 0; x < letters.width; x++) {
      const from = (y * letters.width + x) * 4;
      canvas.cover(at.x + x, at.y + y, [...letters.data.subarray(from, from + 3)], letters.data[from + 3]! / 255);
    }
  }
  const portrait = (name: string, body: BodyName | undefined, x: number, y: number, size: number, settings = {}) =>
    canvas.portrait({ character: character(name, body), pose: perform(name, body, 1)[0]!, settings }, x, y, size);
  const { left, top, size } = placeOfO(scale);
  portrait("Hana", "ball", at.x + left, at.y + top, size, { shadow: 0 });
  "Mia Ravi Kate Jack Finn Luna".split(" ").forEach((name, i) => portrait(name, undefined, 33 + i * 179, 342, 240));
  await Bun.write(join(docs, "../site/public/og.png"), await encodePng(canvas.data, canvas.width, canvas.height));
}

const pictures: Record<string, () => Promise<void>> = {
  crowd: drawCrowd,
  finishes: drawFinishes,
  "wordmark-light": () => drawWordmark("light"),
  "wordmark-dark": () => drawWordmark("dark"),
  share: drawShareCard,
  reactions: async () => {
    for (const reaction of Object.keys(reactions)) await drawReaction(reaction);
  },
};

const [only] = process.argv.slice(2);
if (only) await pictures[only]!();
else {
  const running = Object.keys(pictures).map((name) => Bun.spawn(["bun", import.meta.path, name], { stdout: "inherit", stderr: "inherit" }));
  const exitCodes = await Promise.all(running.map(({ exited }) => exited));
  if (exitCodes.some((code) => code !== 0)) process.exit(1);
}
