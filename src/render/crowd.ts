import { FLOOR, FRAME } from "../bodies/layout";
import type { Character } from "../character/character";
import { marksOf } from "../marks/figures";
import { restingPose } from "../motion/pose";
import { figureOf, type Subject } from "./figure";
import { hasPool, POOL, shadowOf } from "./floor";
import { stage } from "./webgl/stage";

export interface Part extends Subject {
  context: CanvasRenderingContext2D;
}

/** Draws everyone at once. Returns false if something it needs is still loading, so ask again later. */
export function drawCrowd(parts: readonly Part[]): boolean {
  const theatre = stage();
  for (const part of parts) drawFloor(part);
  if (!theatre.isReady) return drawStills(parts);
  const drawings = parts.map((part) => {
    const pixels = part.context.canvas.width;
    const figure = figureOf(part, pixels);
    return { figure, marks: marksOf(part, figure, pixels), pixels };
  });
  theatre.draw(drawings, (index, picture, x, y) => {
    const { context } = parts[index]!;
    const { pixels } = drawings[index]!;
    context.setTransform(1, 0, 0, 1, 0, 0);
    context.drawImage(picture, x, y, pixels, pixels, 0, 0, pixels, pixels);
  });
  return true;
}

const withOpacity = (hex: string, opacity: number) => hex + Math.round(opacity * 255).toString(16).padStart(2, "0");

function drawFloor(part: Part) {
  const { context, character, background } = part;
  const scale = context.canvas.width / FRAME;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.clearRect(0, 0, FRAME, FRAME);
  if (background) {
    context.fillStyle = character.backgroundColor;
    context.fillRect(0, 0, FRAME, FRAME);
  }
  if (hasPool(part)) {
    const pool = context.createRadialGradient(POOL.x, POOL.y, 0, POOL.x, POOL.y, POOL.radius);
    pool.addColorStop(0, `rgba(255, 255, 255, ${POOL.centerOpacity})`);
    pool.addColorStop(1, withOpacity(character.color, POOL.edgeOpacity));
    context.fillStyle = pool;
    context.fillRect(0, 0, FRAME, FRAME);
  }
  const shadow = shadowOf(part);
  if (!shadow.isVisible) return;
  context.translate(shadow.x, shadow.y);
  context.scale(shadow.radiusX, shadow.radiusY);
  const gradient = context.createRadialGradient(0, 0, 0, 0, 0, 1);
  for (const [at, opacity] of shadow.stops) gradient.addColorStop(at, withOpacity(shadow.color, opacity));
  context.fillStyle = gradient;
  context.fillRect(-1, -1, 2, 2);
}

type PixelsModule = typeof import("../png/pixels");
let pixelsModule: PixelsModule | null = null;
let isLoading = false;
const stills = new WeakMap<Character, { key: string; canvas: HTMLCanvasElement }>();

/** Without WebGL, each one is a still picture that hops, tips and breathes. */
function drawStills(parts: readonly Part[]) {
  if (!pixelsModule) {
    if (!isLoading) {
      isLoading = true;
      import("../png/pixels").then((module) => (pixelsModule = module), () => (isLoading = false));
    }
    return false;
  }
  for (const part of parts) {
    drawStill(part, pixelsModule);
    if (part.marks && part.pose.mark) drawStillMarks(part, pixelsModule);
  }
  return true;
}

function drawStill(part: Part, { renderPixels }: PixelsModule) {
  const { context, character, finish, settings } = part;
  const size = context.canvas.width;
  const { pose } = figureOf(part, size);
  const key = `${size}/${finish}/${JSON.stringify(settings)}`;
  let still = stills.get(character);
  if (still?.key !== key) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = size;
    const subject = { character, finish, background: false, marks: false, settings: { ...settings, shadow: 0 }, pose: { ...restingPose(character), height: 0 } };
    canvas.getContext("2d")!.putImageData(new ImageData(renderPixels(subject, size), size), 0, 0);
    still = { key, canvas };
    stills.set(character, still);
  }
  const scale = size / FRAME;
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.translate(100 + pose.drift, FLOOR - pose.height);
  context.rotate((pose.tilt * Math.PI) / 180);
  context.scale(1, pose.stretch);
  context.translate(-100, -FLOOR);
  context.drawImage(still.canvas, 0, 0, FRAME, FRAME);
}

let scratch: HTMLCanvasElement | null = null;

function drawStillMarks(part: Part, { renderMarks }: PixelsModule) {
  const { context } = part;
  scratch ??= document.createElement("canvas");
  context.setTransform(1, 0, 0, 1, 0, 0);
  for (const { data, left, top, width, height } of renderMarks(part, context.canvas.width)) {
    Object.assign(scratch, { width, height });
    scratch.getContext("2d")!.putImageData(new ImageData(data, width, height), 0, 0);
    context.drawImage(scratch, left, top);
  }
}
