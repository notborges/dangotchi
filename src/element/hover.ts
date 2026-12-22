export interface Point {
  x: number;
  y: number;
}

export interface Hoverable {
  canvas: HTMLCanvasElement;
  /** Selects the closest element around it that counts as part of it. */
  hoverArea?: string;
  isTouchable: boolean;
  onHover(at: Point | null): void;
}

/** Like `closest`, but also finds what is outside of a web component. */
function around(element: Element, selector: string): Element | null {
  const root = element.getRootNode();
  return element.closest(selector) ?? (root instanceof ShadowRoot ? around(root.host, selector) : null);
}

/** One listener for the whole page, so rows can come and go without anything to clean up. */
export function watchHover(hoverables: () => Iterable<Hoverable>) {
  document.addEventListener(
    "pointerover",
    (event) => {
      const path = event.composedPath();
      const at = { x: event.clientX, y: event.clientY };
      for (const { canvas, hoverArea, isTouchable, onHover } of hoverables()) {
        // A finger that is only scrolling past doesn't count.
        const isOver =
          event.pointerType === "touch" ? isTouchable && path.includes(canvas) : path.includes((hoverArea && around(canvas, hoverArea)) || canvas);
        onHover(isOver ? at : null);
      }
    },
    { capture: true, passive: true },
  );
  document.addEventListener(
    "pointerout",
    ({ relatedTarget }) => {
      if (relatedTarget === null) for (const { onHover } of hoverables()) onHover(null);
    },
    { capture: true, passive: true },
  );
}
