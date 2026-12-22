import { expect, test } from "bun:test";
import { bodyNames, finishNames, pixels, type Pixels } from "dangotchi/png";
import { handler } from "dangotchi/server";
import { character } from "../src/character/character";
import { stillMoments, type MarkName } from "../src/marks/mark";
import { restingPose } from "../src/motion/pose";
import { renderPixels } from "../src/png/pixels";
import { defaultSettings } from "../src/settings";

const SIZE = 64;

function drawnShare({ data }: Pixels) {
  let drawn = 0;
  for (let i = 3; i < data.length; i += 4) if (data[i]! > 128) drawn++;
  return drawn / (data.length / 4);
}

function touchesEdge({ data, size }: Pixels) {
  const isDrawn = (x: number, y: number) => data[(y * size + x) * 4 + 3]! > 128;
  return Array.from({ length: size }, (_, i) => i).some((i) => isDrawn(i, 0) || isDrawn(i, size - 1) || isDrawn(0, i) || isDrawn(size - 1, i));
}

test("every body in every finish is drawn whole", () => {
  for (const body of bodyNames) {
    for (const finish of finishNames) {
      const picture = pixels("Pedro", { body, finish, size: SIZE });
      const look = `${finish} ${body}`;
      expect(drawnShare(picture), look).toBeGreaterThan(0.15);
      expect(touchesEdge(picture), look).toBe(false);
    }
  }
}, 60_000);

test("a mark is never cut off and never covers an eye, not even in the middle of a jump", () => {
  const isAtEdge = (pixel: number) => [pixel % SIZE, Math.floor(pixel / SIZE)].some((at) => at === 0 || at === SIZE - 1);
  for (const body of bodyNames) {
    for (const leaning of [1, -1]) {
      const someone = { ...character("Pedro", body), color: "#2f6bff", eyeColor: "#ffffff" };
      const pose = { ...restingPose(someone), height: 28, tilt: leaning * 10, lean: leaning * 0.4, lid: 0, squint: 0 };
      const subject = { character: someone, finish: "flat" as const, pose, background: false, settings: { ...defaultSettings, facePatches: 0, animalMarkings: 0 } };
      const bare = renderPixels({ ...subject, marks: false }, SIZE);
      for (const name of Object.keys(stillMoments) as MarkName[]) {
        const marked = renderPixels({ ...subject, pose: { ...pose, mark: { name, seconds: 1, presence: 1, speechTime: 1 } }, marks: true }, SIZE);
        const look = `${name} ${body} ${leaning}`;
        let changed = 0;
        for (let pixel = 0; pixel < SIZE * SIZE; pixel++) {
          const at = pixel * 4;
          if (marked.subarray(at, at + 4).every((value, i) => value === bare[at + i])) continue;
          changed++;
          expect(isAtEdge(pixel), look).toBe(false);
          expect(bare[at]! > 240 && bare[at + 3] === 255, look).toBe(false);
        }
        expect(changed, look).toBeGreaterThan(10);
      }
    }
  }
}, 60_000);

const ask = (path: string, init?: RequestInit) => handler({ maxSize: 128 })(new Request(`http://localhost${path}`, init));

test("the server answers with the picture that was asked for", async () => {
  const response = await ask("/avatars/Zo%C3%AB.png?size=96&finish=felt&body=cat&background");
  expect(response.headers.get("content-type")).toBe("image/png");
  const file = new DataView(await response.arrayBuffer());
  expect(file.getUint32(0)).toBe(0x89504e47);
  expect([file.getUint32(16), file.getUint32(20)]).toEqual([96, 96]);
});

test("the server turns down what it can't draw", async () => {
  const statusOf = async (path: string, init?: RequestInit) => (await ask(path, init)).status;
  expect(await statusOf("/Pedro.png?size=4000")).toBe(400);
  expect(await statusOf("/Pedro.png?finish=gold")).toBe(400);
  expect(await statusOf("/Pedro.png?color=red")).toBe(400);
  expect(await statusOf("/Pedro.png?body=toString")).toBe(400);
  expect(await statusOf("/%E0%A4%A.png")).toBe(404);
  expect(await statusOf("/")).toBe(404);
  expect(await statusOf("/Pedro.png", { method: "POST" })).toBe(405);
});

test("a colour of your own is used, and one that isn't a colour is ignored", () => {
  const middleOf = (color?: string) => {
    const { data } = pixels("Pedro", { body: "ball", finish: "flat", color, size: SIZE });
    const at = (SIZE * 0.75 * SIZE + SIZE / 2) * 4;
    return [...data.subarray(at, at + 3)];
  };
  const [red, green, blue] = middleOf("#0a0");
  expect(green).toBeGreaterThan(Math.max(red!, blue!) + 50);
  expect(middleOf("#0a0")).toEqual(middleOf("#00AA00"));
  expect(middleOf("nonsense")).toEqual(middleOf());
});
