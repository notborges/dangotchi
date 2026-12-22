import { expect, test } from "bun:test";
import { bodyNames, character, defaultSettings, settingGroups } from "dangotchi";
import { VERTEX_SIZE } from "../src/bodies/mesh";
import { Motion } from "../src/motion/motion";
import { figureOf } from "../src/render/figure";
import { PLACED, placer } from "../src/render/placement";

const SIZE = 200;

test("even the largest one never leaves its picture, whatever it does", () => {
  const settings = { ...defaultSettings, scale: settingGroups.Body.scale.max };
  const out = new Float64Array(PLACED.size);
  for (const body of bodyNames) {
    const someone = character("Pedro", body);
    const motion = new Motion(someone);
    let room = SIZE;
    for (const action of ["cheer", "poke", "wince"] as const) {
      motion.do(action, "once");
      for (let frame = 0; frame < 120; frame++) {
        const pose = motion.step(1 / 60, settings);
        if (frame % 6) continue;
        const figure = figureOf({ character: someone, finish: "soft", background: false, marks: false, settings, pose }, SIZE);
        const place = placer(figure, SIZE);
        const { vertices } = figure.solid;
        for (let v = 0; v < vertices.length; v += VERTEX_SIZE) {
          place([vertices[v]!, vertices[v + 1]!, vertices[v + 2]!], [0, 0, 1], 0, out, 0);
          room = Math.min(room, out[PLACED.screenX]!, SIZE - out[PLACED.screenX]!, out[PLACED.screenY]!);
        }
      }
    }
    expect(room, body).toBeGreaterThan(0);
  }
}, 30_000);
