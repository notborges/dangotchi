import type { FinishName } from "dangotchi";
import { mkdir, mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import type { Character } from "../../src/character/character";
import type { Pose } from "../../src/motion/pose";
import { encodePng } from "../../src/png/encode";
import { renderPixels } from "../../src/png/pixels";
import { defaultSettings, type Settings } from "../../src/settings";
import { FRAMES_PER_SECOND } from "./performance";

export interface Portrait {
  character: Character;
  pose: Pose;
  finish?: FinishName;
  marks?: boolean;
  settings?: Partial<Settings>;
}

export class Canvas {
  readonly data: Uint8ClampedArray;

  constructor(readonly width: number, readonly height: number) {
    this.data = new Uint8ClampedArray(width * height * 4);
  }

  copy() {
    const copy = new Canvas(this.width, this.height);
    copy.data.set(this.data);
    return copy;
  }

  portrait({ character, pose, finish = "soft", marks = false, settings }: Portrait, left: number, top: number, size: number) {
    const subject = { character, pose, finish, background: false, marks, settings: { ...defaultSettings, ...settings } };
    const drawn = renderPixels(subject, size);
    for (let y = Math.max(0, -top); y < Math.min(size, this.height - top); y++) {
      for (let x = Math.max(0, -left); x < Math.min(size, this.width - left); x++) {
        const from = (y * size + x) * 4;
        this.cover(left + x, top + y, [drawn[from]!, drawn[from + 1]!, drawn[from + 2]!], drawn[from + 3]! / 255);
      }
    }
  }

  cover(x: number, y: number, color: readonly number[], opacity: number) {
    if (opacity <= 0) return;
    const at = (y * this.width + x) * 4;
    const behind = (this.data[at + 3]! / 255) * (1 - opacity);
    const total = opacity + behind;
    for (let i = 0; i < 3; i++) this.data[at + i] = (color[i]! * opacity + this.data[at + i]! * behind) / total;
    this.data[at + 3] = total * 255;
  }
}

const SHADOW_STEP = 8;
const DARKEST_SHADOW = 103;

/** WebP keeps transparency exactly, so a soft shadow weighs more than everything else unless it has fewer steps. */
function simplifyShadows({ data }: Canvas) {
  for (let i = 3; i < data.length; i += 4) if (data[i]! <= DARKEST_SHADOW) data[i] = Math.round(data[i]! / SHADOW_STEP) * SHADOW_STEP;
}

/** Packs the frames with img2webp, which comes with libwebp. */
export async function saveAnimation(path: string, frames: number, draw: (frame: number) => Canvas, quality = 70) {
  const folder = await mkdtemp(join(tmpdir(), "dangotchi-"));
  const files: string[] = [];
  for (let frame = 0; frame < frames; frame++) {
    const canvas = draw(frame);
    simplifyShadows(canvas);
    const { data, width, height } = canvas;
    const file = join(folder, `${String(frame).padStart(4, "0")}.png`);
    await Bun.write(file, await encodePng(data, width, height));
    files.push(file);
  }
  await mkdir(join(path, ".."), { recursive: true });
  const options = ["-loop", "0", "-min_size", "-lossy", "-q", String(quality), "-m", "4", "-d", String(1000 / FRAMES_PER_SECOND)];
  const { exitCode, stderr } = Bun.spawnSync(["img2webp", ...options, ...files, "-o", path]);
  await rm(folder, { recursive: true });
  if (exitCode !== 0) throw new Error(stderr.toString());
}
