import { prepareSolid } from "../bodies/solid";
import { inColor, type Character } from "../character/character";
import { clamp, random } from "../math";
import { LONGEST_STEP, type Motion } from "../motion/motion";
import { restingPose } from "../motion/pose";
import type { Settling } from "../motion/settling";
import { resolve, whenDefaultsChange } from "../options";
import { drawCrowd, type Part } from "../render/crowd";
import type { DangotchiOptions } from "./avatar";
import { centerOf, cursorFrom, directionTo, typingPoint } from "./gaze";
import { watchHover, type Hoverable, type Point } from "./hover";

export interface Member {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  character: Character;
  motion: Motion;
  settling: Settling;
  options: DangotchiOptions;
  following: Element | null;
  avoiding: Element | null;
  isVisible: boolean;
  isInteractive: boolean;
  isHovered: boolean;
  drawnAt: number;
  /** What its resting picture was drawn with. Empty while it moves. */
  stillKey: string;
}

const PREPARE_BUDGET = 10;
const FRAME = 1000 / 60;
const SMALL_FRAME = 1000 / 30;
/** Something may still resize or cover the ones at rest, so look again this often. */
const REST_CHECK = 250;
const SMALL_WIDTH = 44;
/** Screens don't tick exactly, so a little early counts as on time. */
const TOLERANCE = 4;
const MIN_PIXELS = 32;
const MAX_PIXELS = 1024;
const MAX_PIXEL_RATIO = 2;
const NEIGHBOUR_DISTANCE = 1.35;

const members = new Set<Member>();
let isRunning = false;
let restCheck: ReturnType<typeof setTimeout> | undefined;
let nextMeeting = 0;
let pointer: Point | null = null;
let isWatchingPointer = false;
let visibility: IntersectionObserver | null = null;
let reducedMotion: MediaQueryList | null = null;

export function join(member: Member) {
  if (!visibility) watchHover(hoverables);
  reducedMotion ??= matchMedia("(prefers-reduced-motion: reduce)");
  visibility ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      for (const each of members) if (each.canvas === target) each.isVisible = isIntersecting;
    }
    wake();
  });
  members.add(member);
  visibility.observe(member.canvas);
  wake();
}

export function leave(member: Member) {
  members.delete(member);
  visibility?.unobserve(member.canvas);
}

/** Draws it again, even if it was at rest. */
export function rouse(member: Member) {
  member.stillKey = "";
  wake();
}

whenDefaultsChange(() => members.forEach(rouse));

function* hoverables(): Generator<Hoverable> {
  for (const member of members) {
    const { still, hoverArea, interactive } = resolve(member.options);
    if (!still && !member.isHovered) continue;
    const onHover = (at: Point | null) => {
      if (at) pointer = at;
      if (member.isHovered === (at !== null)) return;
      member.isHovered = at !== null;
      rouse(member);
    };
    yield { canvas: member.canvas, hoverArea, isTouchable: interactive, onHover };
  }
}

function watchPointer() {
  if (isWatchingPointer) return;
  isWatchingPointer = true;
  window.addEventListener("pointermove", ({ clientX, clientY }) => (pointer = { x: clientX, y: clientY }), { passive: true });
}

function wake() {
  clearTimeout(restCheck);
  if (isRunning) return;
  isRunning = true;
  requestAnimationFrame(tick);
}

function tick(now: number) {
  const visible = [...members].filter((member) => member.isVisible);
  if (visible.length === 0) {
    isRunning = false;
    return;
  }
  if (visible.every(({ stillKey }) => stillKey !== "")) {
    isRunning = false;
    restCheck = setTimeout(wake, REST_CHECK);
  } else requestAnimationFrame(tick);
  if (now >= nextMeeting && !reducedMotion?.matches) {
    introduce(
      visible.filter(({ options }) => {
        const { social, still } = resolve(options);
        return social && !still;
      }),
    );
    nextMeeting = now + random(500, 2100);
  }
  const deadline = performance.now() + PREPARE_BUDGET;
  const parts = visible.map((member) => partFor(member, now, deadline)).filter((part) => part !== null);
  if (parts.length > 0 && !drawCrowd(parts)) for (const member of members) member.stillKey = "";
}

function partFor(member: Member, now: number, deadline: number): Part | null {
  const { canvas, context, motion, settling, options, following, avoiding } = member;
  const elapsed = now - member.drawnAt;
  if (elapsed < FRAME - TOLERANCE) return null;
  const box = canvas.getBoundingClientRect();
  if (box.width < 1 || (box.width < SMALL_WIDTH && elapsed < SMALL_FRAME - TOLERANCE)) return null;
  const pixels = clamp(Math.round(box.width * Math.min(MAX_PIXEL_RATIO, devicePixelRatio)), MIN_PIXELS, MAX_PIXELS);
  if (!prepareSolid(member.character.body, pixels, deadline - performance.now())) {
    member.stillKey = "";
    return null;
  }
  member.drawnAt = now;

  const { finish, color, background, cursor: isCurious, interactive, still, settings } = resolve(options);
  if (interactive !== member.isInteractive) {
    member.isInteractive = interactive;
    // Dragging up and down still scrolls the page on a phone.
    Object.assign(canvas.style, interactive ? { cursor: "grab", touchAction: "pan-y" } : { cursor: "", touchAction: "" });
  }
  const isAwake = !still || member.isHovered || following !== null || avoiding !== null || motion.isBusy;
  const isStill = reducedMotion?.matches || (!isAwake && settling.isDone);
  const stillKey = isStill ? JSON.stringify([pixels, finish, color, background, settings]) : "";
  if (isStill && stillKey === member.stillKey) return null;
  member.stillKey = stillKey;

  if (canvas.width !== pixels || canvas.height !== pixels) canvas.width = canvas.height = pixels;
  const character = inColor(member.character, color);
  const look = { context, character, finish, background, settings };
  if (isStill) return { ...look, pose: restingPose(character) };

  motion.lookAway(avoiding !== null);
  if (avoiding) motion.follow(directionTo(centerOf(avoiding), box));
  else motion.follow(following && directionTo(typingPoint(following), box));
  const isLooking = isCurious || (still && member.isHovered);
  if (isLooking) watchPointer();
  const cursor = isLooking && pointer ? cursorFrom(pointer, box, member.isHovered) : null;
  const seconds = clamp(elapsed / 1000, 0, LONGEST_STEP);
  return { ...look, pose: settling.between(motion.step(seconds, settings, cursor), isAwake, seconds) };
}

function introduce(social: Member[]) {
  const one = social[Math.floor(Math.random() * social.length)];
  if (!one) return;
  const { width } = one.canvas.getBoundingClientRect();
  const from = centerOf(one.canvas);
  const neighbours = social.filter((other) => {
    const to = centerOf(other.canvas);
    return other !== one && Math.hypot(to.x - from.x, to.y - from.y) < width * NEIGHBOUR_DISTANCE;
  });
  const other = neighbours[Math.floor(Math.random() * neighbours.length)];
  if (!other) return;
  const to = centerOf(other.canvas);
  const x = Math.sign(Math.round((to.x - from.x) / width));
  const y = Math.sign(Math.round((to.y - from.y) / width));
  one.motion.meet({ x, y });
  setTimeout(() => other.motion.meet({ x: -x, y: -y }), random(260, 610));
}
