import type { Motion } from "../motion/motion";

/** Shorter than this is a click. */
const CLICK_DISTANCE = 5;
/** Half the width of a typical body, as a share of the canvas, so the skin stays under the finger. */
const BODY_RADIUS = 0.35;

/** Lets someone poke it with a click and turn it by dragging. When they let go, it swings back to the front. */
export function letTouch(canvas: HTMLCanvasElement, motion: Motion, isAllowed: () => boolean, onPoke: () => void) {
  let drag: { id: number; x: number; y: number; hasMoved: boolean } | null = null;

  canvas.addEventListener("pointerdown", ({ pointerId, clientX, clientY, button }) => {
    if (drag || button !== 0 || !isAllowed()) return;
    drag = { id: pointerId, x: clientX, y: clientY, hasMoved: false };
  });
  canvas.addEventListener("pointermove", ({ pointerId, clientX, clientY }) => {
    if (drag?.id !== pointerId) return;
    const x = clientX - drag.x;
    const y = clientY - drag.y;
    if (!drag.hasMoved) {
      if (Math.hypot(x, y) < CLICK_DISTANCE) return;
      drag.hasMoved = true;
      canvas.setPointerCapture(pointerId);
      motion.grab();
    }
    const radius = canvas.getBoundingClientRect().width * BODY_RADIUS;
    motion.drag(x / radius, y / radius);
    Object.assign(drag, { x: clientX, y: clientY });
  });
  const end = ({ pointerId }: PointerEvent) => {
    if (drag?.id !== pointerId) return;
    if (drag.hasMoved) {
      motion.release();
      canvas.addEventListener("click", ignore, { capture: true, once: true });
      setTimeout(() => canvas.removeEventListener("click", ignore, { capture: true }));
    }
    drag = null;
  };
  canvas.addEventListener("click", () => {
    if (!isAllowed()) return;
    motion.poke();
    onPoke();
  });
  canvas.addEventListener("pointerup", end);
  canvas.addEventListener("pointercancel", end);
}

/** A finger that is only scrolling past doesn't count. */
export function watchHover(canvas: HTMLCanvasElement, isInteractive: () => boolean, onHover: (at: { x: number; y: number } | null) => void) {
  canvas.addEventListener("pointerenter", ({ pointerType, clientX, clientY }) => {
    if (pointerType !== "touch" || isInteractive()) onHover({ x: clientX, y: clientY });
  });
  canvas.addEventListener("pointerleave", () => onHover(null));
}

const ignore = (event: Event) => {
  event.stopPropagation();
  event.preventDefault();
};
