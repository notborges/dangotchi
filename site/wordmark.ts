import { dangotchi } from "dangotchi";
import { make } from "./dom";
import { STROKE, wordmark, wordmarkPath } from "./wordmark-shape";

/** The o in the name is somebody. */
export function addWordmarks() {
  const { width, height, dot, o, ball } = wordmark;
  const size = (o.radius / ball.radius) * 200;
  const percent = (part: number, whole: number) => `${(part / whole) * 100}%`;
  for (const host of document.querySelectorAll<HTMLElement>(".wordmark")) {
    const canvas = make("canvas");
    Object.assign(canvas.style, {
      width: percent(size, width),
      height: percent(size, height),
      left: percent(o.x - size / 2, width),
      top: percent(o.y - (size * ball.y) / 200, height),
    });
    host.innerHTML = `<svg viewBox="0 0 ${width} ${height}">
      <path d="${wordmarkPath}" style="stroke-width: ${STROKE}" />
      <circle class="solid" cx="${dot.x}" cy="${dot.y}" r="${dot.radius}" stroke="none" />
    </svg>`;
    host.append(canvas);
    dangotchi(canvas, "Hana", { body: "ball", cursor: true, label: false, advanced: { shadow: 0 } });
  }
}
