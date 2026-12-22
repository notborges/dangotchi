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
import { HoverWatch, type Hoverable, type Point } from "./hover";
import type { Orders } from "./orders";

export interface Member {
  canvas: HTMLCanvasElement;
  context: CanvasRenderingContext2D;
  character: Character;
  motion: Motion;
  settling: Settling;
  options: DangotchiOptions;
  orders: Orders;
  isVisible: boolean;
  isInteractive: boolean;
  isHovered: boolean;
  /** Nothing about it changes from frame to frame. */
  isResting: boolean;
  /** It can't be drawn with these options. */
  hasFailed: boolean;
  drawnAt: number;
  /** What its resting picture was drawn with. Empty while it moves. */
  stillKey: string;
}

const PREPARE_BUDGET = 10;
const FRAME = 1000 / 60;
const SMALL_FRAME = 1000 / 30;
/** Something may still resize or cover the ones at rest, so look again this often. */
const REST_CHECK = 250;
/** In seconds. Longer than that and nobody was looking. */
const LONGEST_REST = 0.5;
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
  reducedMotion ??= matchMedia("(prefers-reduced-motion: reduce)");
  visibility ??= new IntersectionObserver((entries) => {
    for (const { target, isIntersecting } of entries) {
      for (const each of members) if (each.canvas === target) each.isVisible = isIntersecting;
      hoverWatch.listenAround(target as HTMLCanvasElement);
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
  allowDragging(member, false);
}

/** Something about it may have changed. */
export function rouse(member: Member) {
  member.hasFailed = false;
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

const hoverWatch = new HoverWatch(hoverables);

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
  isRunning = false;
  const present = [...members].filter(({ isVisible, hasFailed }) => isVisible && !hasFailed);
  if (present.length === 0) return;
  if (now >= nextMeeting && !reducedMotion?.matches) {
    introduce(
      present.filter(({ options }) => {
        const { social, still } = resolve(options);
        return social && !still;
      }),
    );
    nextMeeting = now + random(500, 2100);
  }
  const deadline = performance.now() + PREPARE_BUDGET;
  const drawings: Drawing[] = [];
  for (const member of present) {
    attempt(member, () => {
      const part = partFor(member, now, deadline);
      if (part) drawings.push({ member, part });
    });
  }
  if (drawings.length > 0 && !draw(drawings)) {
    for (const member of members) {
      member.stillKey = "";
      member.isResting = false;
    }
  }
  if (present.every(({ isResting, hasFailed }) => isResting || hasFailed)) restCheck = setTimeout(wake, REST_CHECK);
  else wake();
}

interface Drawing {
  member: Member;
  part: Part;
}

/** One that can't be drawn is left out, so the others go on. */
function attempt(member: Member, action: () => void) {
  try {
    action();
  } catch (error) {
    member.hasFailed = true;
    member.stillKey = "";
    console.error(`dangotchi: ${member.character.name} can't be drawn`, error);
  }
}

/** Returns false if something it needs is still loading. */
function draw(drawings: readonly Drawing[]) {
  try {
    return drawCrowd(drawings.map(({ part }) => part));
  } catch {
    let isReady = true;
    for (const { member, part } of drawings) attempt(member, () => (isReady = drawCrowd([part]) && isReady));
    return isReady;
  }
}

/** What has to be drawn of it now, if anything. */
function partFor(member: Member, now: number, deadline: number): Part | null {
  const { canvas, context, motion, settling, options, orders } = member;
  const elapsed = now - member.drawnAt;
  if (!member.isResting && elapsed < FRAME - TOLERANCE) return null;
  const box = canvas.getBoundingClientRect();
  if (box.width < 1) {
    member.isResting = true;
    return null;
  }
  if (!member.isResting && box.width < SMALL_WIDTH && elapsed < SMALL_FRAME - TOLERANCE) return null;
  member.isResting = false;
  const pixels = clamp(Math.round(box.width * Math.min(MAX_PIXEL_RATIO, devicePixelRatio)), MIN_PIXELS, MAX_PIXELS);
  if (!prepareSolid(member.character.body, pixels, deadline - performance.now())) {
    member.stillKey = "";
    return null;
  }
  member.drawnAt = now;

  const { finish, color, background, marks, cursor: isCurious, interactive, still, settings } = resolve(options);
  allowDragging(member, interactive);
  lookWhereTold(motion, orders, box);
  const isReduced = reducedMotion!.matches;
  const isAwake = !still || member.isHovered || motion.isBusy;
  const mark = isReduced ? motion.sitStill(clamp(elapsed / 1000, 0, LONGEST_REST), settings) : null;
  member.isResting = isReduced || (!isAwake && settling.isDone);
  const stillKey = member.isResting ? JSON.stringify([pixels, finish, color, background, marks, marks && mark?.name, settings]) : "";
  if (member.isResting && stillKey === member.stillKey) return null;
  member.stillKey = stillKey;

  if (canvas.width !== pixels || canvas.height !== pixels) canvas.width = canvas.height = pixels;
  const character = inColor(member.character, color);
  const look = { context, character, finish, background, marks, settings };
  if (member.isResting) return { ...look, pose: { ...restingPose(character), mark } };

  const isLooking = isCurious || (still && member.isHovered);
  if (isLooking) watchPointer();
  const cursor = isLooking && pointer ? cursorFrom(pointer, box, member.isHovered) : null;
  const seconds = clamp(elapsed / 1000, 0, LONGEST_STEP);
  return { ...look, pose: settling.between(motion.step(seconds, settings, cursor), isAwake, seconds) };
}

function allowDragging(member: Member, isInteractive: boolean) {
  if (isInteractive === member.isInteractive) return;
  member.isInteractive = isInteractive;
  // Dragging up and down still scrolls the page on a phone.
  Object.assign(member.canvas.style, isInteractive ? { cursor: "grab", touchAction: "pan-y" } : { cursor: "", touchAction: "" });
}

function lookWhereTold(motion: Motion, { following, avoiding }: Orders, box: DOMRect) {
  motion.lookAway(avoiding !== null);
  if (avoiding) motion.follow(directionTo(centerOf(avoiding), box));
  else motion.follow(following && directionTo(typingPoint(following), box));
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
