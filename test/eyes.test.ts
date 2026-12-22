import { expect, test } from "bun:test";
import { bodyNames, character, defaultSettings, settingGroups } from "dangotchi";
import { layoutOf } from "../src/bodies/layout";
import { temperaments, type TemperamentName } from "../src/character/temperaments";
import { restingPose } from "../src/motion/pose";
import { EYE_VERTICES, eyeTriangles, writeEyeVertices } from "../src/render/eye-mesh";
import { figureOf } from "../src/render/figure";
import { skinUnder } from "../src/render/skin";

/** Eyes are drawn a little off the skin, and a little nearer than that. */
const LIFT = 0.45;
const NEARER = 0.88;

test("eyes stay on the body and the skin never comes through them, however large they get", () => {
  const flat = new Float32Array(EYE_VERTICES * 4);
  for (const body of bodyNames) {
    const { shape } = layoutOf(body);
    for (const temperament of Object.keys(temperaments) as TemperamentName[]) {
      for (const eyeSize of [1, settingGroups.Eyes.eyeSize.max]) {
        const someone = { ...character("Pedro", body), temperament };
        const pose = { ...restingPose(someone), eyeScale: 1.35, lid: 0, squint: 0, joy: 0, lookX: 0.5, lookY: -0.5 };
        const settings = { ...defaultSettings, eyeSize };
        const { eyes, solid } = figureOf({ character: someone, finish: "soft", background: false, marks: false, settings, pose }, 600);
        eyes.forEach((eye, side) => writeEyeVertices(eye, flat, side * EYE_VERTICES * 2));

        const look = `${temperament} ${body} ${eyeSize}`;
        const points = Array.from({ length: EYE_VERTICES * 2 }, (_, i) => {
          const [x, y] = [flat[i * 2]!, flat[i * 2 + 1]!];
          expect(shape(x, y), look).toBeLessThan(0);
          const { point, normal } = skinUnder(solid.field, x, y);
          return { x: x + normal[0] * LIFT, y: y - normal[1] * LIFT, z: point[2] + normal[2] * LIFT };
        });
        for (let t = 0; t < eyeTriangles.length; t += 3) {
          const [a, b, c] = [0, 1, 2].map((corner) => points[eyeTriangles[t + corner]!]!) as [(typeof points)[0], (typeof points)[0], (typeof points)[0]];
          const skin = skinUnder(solid.field, (a.x + b.x + c.x) / 3, (a.y + b.y + c.y) / 3).point[2];
          expect(skin - (a.z + b.z + c.z) / 3, look).toBeLessThan(NEARER);
        }
      }
    }
  }
}, 30_000);
