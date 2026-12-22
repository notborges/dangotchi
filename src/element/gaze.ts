import { clamp } from "../math";
import type { Cursor } from "../motion/attention";
import type { Direction } from "../motion/moment";
import type { Point } from "./hover";

export const centerOf = (element: Element): Point => {
  const box = element.getBoundingClientRect();
  return { x: box.left + box.width / 2, y: box.top + box.height / 2 };
};

const faceOf = (box: DOMRect): Point => ({ x: box.left + box.width / 2, y: box.top + box.height * 0.55 });

export function directionTo(point: Point, box: DOMRect): Direction {
  const face = faceOf(box);
  const reach = Math.max(box.width * 0.9, Math.hypot(point.x - face.x, point.y - face.y) * 0.9);
  return { x: clamp((point.x - face.x) / reach, -1, 1), y: clamp((point.y - face.y) / reach, -1, 1) };
}

const HOVERED_FROM_AFAR = 0.4;

export function cursorFrom(point: Point, box: DOMRect, isHovered: boolean): Cursor | null {
  const face = faceOf(box);
  const x = point.x - face.x;
  const y = point.y - face.y;
  const radius = box.width / 2;
  const nearness = 1 - Math.max(0, Math.hypot(x, y) - radius * 0.6) / (radius * 4.2);
  const closeness = isHovered ? Math.max(HOVERED_FROM_AFAR, nearness) : nearness;
  if (closeness <= 0) return null;
  return { x: clamp(x / (radius * 1.7), -1, 1), y: clamp(y / (radius * 1.7), -1, 1), closeness };
}

/** Roughly where the typing is, from how many letters come before it. What they say is never read. */
export function typingPoint(element: Element): Point {
  const center = centerOf(element);
  const isInput = element instanceof HTMLInputElement;
  if (!isInput && !(element instanceof HTMLTextAreaElement)) return center;
  const position = caretPosition(element);
  if (position === null) return center;

  const box = element.getBoundingClientRect();
  const style = getComputedStyle(element);
  const fontSize = parseFloat(style.fontSize);
  const letterWidth = fontSize * 0.5;
  const left = parseFloat(style.paddingLeft);
  const width = Math.max(letterWidth, box.width - left - parseFloat(style.paddingRight));
  if (isInput) return { x: box.left + left + Math.min(width, position * letterWidth), y: center.y };

  const lettersPerLine = Math.max(1, Math.floor(width / letterWidth));
  const lineHeight = parseFloat(style.lineHeight) || fontSize * 1.4;
  const line = Math.floor(position / lettersPerLine);
  const y = box.top + parseFloat(style.paddingTop) + (line + 0.5) * lineHeight - element.scrollTop;
  return { x: box.left + left + (position % lettersPerLine) * letterWidth, y: Math.min(box.bottom, y) };
}

function caretPosition(field: HTMLInputElement | HTMLTextAreaElement) {
  try {
    return field.selectionEnd;
  } catch {
    return null;
  }
}
