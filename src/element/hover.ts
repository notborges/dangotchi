import { warnOnce } from "../warn";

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

function areaOf({ canvas, hoverArea }: Hoverable): Element {
  if (!hoverArea) return canvas;
  try {
    return around(canvas, hoverArea) ?? canvas;
  } catch {
    warnOnce(`"${hoverArea}" is not a selector, so hoverArea is left out`);
    return canvas;
  }
}

function* rootsAround(node: Node): Generator<Node> {
  const root = node.getRootNode();
  yield root;
  if (root instanceof ShadowRoot) yield* rootsAround(root.host);
}

/** What happens between two parts of a web component is never heard outside of it, so that needs ears of its own. */
export class HoverWatch {
  private readonly heard = new WeakSet<Node>();

  constructor(private readonly hoverables: () => Iterable<Hoverable>) {}

  /** One listener for each root, so rows can come and go without anything to clean up. */
  listenAround(canvas: HTMLCanvasElement) {
    for (const root of rootsAround(canvas)) {
      if (this.heard.has(root)) continue;
      this.heard.add(root);
      root.addEventListener("pointerover", (event) => this.moveTo(event as PointerEvent), { capture: true, passive: true });
      root.addEventListener("pointerout", (event) => this.leave(event as PointerEvent), { capture: true, passive: true });
    }
  }

  private moveTo(event: PointerEvent) {
    const path = event.composedPath();
    const at = { x: event.clientX, y: event.clientY };
    for (const hoverable of this.hoverables()) {
      const { canvas, isTouchable, onHover } = hoverable;
      // A finger that is only scrolling past doesn't count.
      const isOver = event.pointerType === "touch" ? isTouchable && path.includes(canvas) : path.includes(areaOf(hoverable));
      onHover(isOver ? at : null);
    }
  }

  private leave({ relatedTarget }: PointerEvent) {
    if (relatedTarget === null) for (const { onHover } of this.hoverables()) onHover(null);
  }
}
