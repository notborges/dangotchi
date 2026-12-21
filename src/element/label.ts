const OWN_ATTRIBUTES = ["role", "aria-label", "aria-hidden"];
const labelled = new WeakSet<Element>();

/** Tells screen readers who it is, unless the page already says something about it. */
export function setLabel(canvas: HTMLCanvasElement, label: string | false) {
  const isTaken = [...OWN_ATTRIBUTES, "aria-labelledby"].some((name) => canvas.hasAttribute(name));
  if (isTaken && !labelled.has(canvas)) return;
  labelled.add(canvas);
  for (const name of OWN_ATTRIBUTES) canvas.removeAttribute(name);
  if (label === false) {
    canvas.setAttribute("aria-hidden", "true");
    return;
  }
  canvas.setAttribute("role", "img");
  canvas.setAttribute("aria-label", label);
}
