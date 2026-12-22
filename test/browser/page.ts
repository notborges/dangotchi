import { dangotchi, finishNames, bodyNames, setDefaults, type DangotchiOptions, type Reactions } from "dangotchi";
import { DangotchiElement } from "dangotchi/element";
import { pixels } from "dangotchi/png";
import { Dangotchi as ReactDangotchi } from "dangotchi/react";
import { Dangotchi as VueDangotchi } from "dangotchi/vue";
import { createElement, createRef, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createApp, h, reactive, ref } from "vue";
import { character } from "../../src/character/character";
import { stillMoments, type MarkName } from "../../src/marks/mark";
import { restingPose } from "../../src/motion/pose";
import { stillMark } from "../../src/motion/sign";
import { renderPixels } from "../../src/png/pixels";
import { drawCrowd } from "../../src/render/crowd";
import { defaultSettings } from "../../src/settings";

type Props = Pick<DangotchiOptions, "finish" | "advanced" | "marks" | "still"> & { name: string; size: number };
interface Mounted {
  set(props: Props): void;
  canvas(): HTMLCanvasElement | null | undefined;
  avatar(): Reactions;
  unmount(): void;
}

const host = document.getElementById("host")!;
const frame = () => new Promise(requestAnimationFrame);

const mounts = {
  element(props: Props): Mounted {
    const element = document.createElement("dango-tchi");
    const set = ({ name, size, finish, advanced, marks = false, still = false }: Props) => {
      element.setAttribute("name", name);
      element.setAttribute("size", String(size));
      if (finish) element.setAttribute("finish", finish);
      element.toggleAttribute("marks", marks);
      element.toggleAttribute("still", still);
      element.advanced = advanced;
    };
    set(props);
    host.append(element);
    return { set, canvas: () => element.shadowRoot?.querySelector("canvas"), avatar: () => element, unmount: () => element.remove() };
  },
  react(props: Props): Mounted {
    const root = createRoot(host);
    const avatar = createRef<Reactions>();
    const set = (next: Props) => root.render(createElement(StrictMode, null, createElement(ReactDangotchi, { ...next, ref: avatar })));
    set(props);
    return { set, canvas: () => host.querySelector("canvas"), avatar: () => avatar.current!, unmount: () => root.unmount() };
  },
  vue(props: Props): Mounted {
    const current = reactive({ ...props });
    const avatar = ref<Reactions>();
    const app = createApp({ render: () => h(VueDangotchi, { ...current, ref: avatar }) });
    app.mount(host);
    return {
      set: (next) => Object.assign(current, next),
      canvas: () => host.querySelector("canvas"),
      avatar: () => avatar.value!,
      unmount: () => app.unmount(),
    };
  },
};
export type MountName = keyof typeof mounts;

const pictureOf = (canvas: HTMLCanvasElement) => canvas.getContext("2d")!.getImageData(0, 0, canvas.width, canvas.height).data;

/** The share of the light in one picture that is different from the other. */
function differenceBetween(live: Uint8ClampedArray, still: Uint8ClampedArray) {
  let difference = 0;
  for (let i = 0; i < live.length; i++) {
    const isAlpha = i % 4 === 3;
    const light = (data: Uint8ClampedArray) => (isAlpha ? data[i]! : (data[i]! * data[i | 3]!) / 255);
    difference += Math.abs(light(live) - light(still));
  }
  return difference / live.length / 255;
}

const differenceFromPng = (canvas: HTMLCanvasElement, { name, ...options }: DangotchiOptions & { name: string }) =>
  differenceBetween(pictureOf(canvas), pixels(name, { ...options, size: canvas.width }).data);

async function settledDifference(canvas: () => HTMLCanvasElement | null | undefined, look: DangotchiOptions & { name: string }) {
  let difference = 1;
  for (let i = 0; i < 60 && difference > 0.01; i++) {
    await frame();
    const current = canvas();
    if (current && current.width >= 32) difference = differenceFromPng(current, look);
  }
  return difference;
}

/** Which mark a resting one shows, found by what its picture looks like most. */
function markOn(canvas: HTMLCanvasElement, name: string) {
  const someone = character(name);
  const live = pictureOf(canvas);
  const differences = [null, ...(Object.keys(stillMoments) as MarkName[])].map((mark) => {
    const pose = { ...restingPose(someone), mark: mark && stillMark(mark) };
    const still = renderPixels({ character: someone, finish: "soft", pose, background: false, marks: true, settings: defaultSettings }, canvas.width);
    return { mark, difference: differenceBetween(live, still) };
  });
  const best = differences.reduce((a, b) => (b.difference < a.difference ? b : a));
  return best.difference < 0.01 ? (best.mark ?? "none") : "not at rest";
}

const after = async (milliseconds: number, canvas: () => HTMLCanvasElement | null | undefined, name: string) => {
  await new Promise((done) => setTimeout(done, milliseconds));
  return markOn(canvas()!, name);
};

let rows: Element[] = [];
const canvasIn = (row: Element) => row.querySelector("dango-tchi")!.shadowRoot!.querySelector("canvas")!;

class OwnElement extends DangotchiElement {
  override cheer() {
    super.cheer(true);
  }
}
customElements.define("own-element", OwnElement);

let clicks = 0;

const suite = {
  async compareWithPng() {
    const differences: Record<string, number> = {};
    for (const [i, body] of bodyNames.entries()) {
      const finish = finishNames[i % finishNames.length]!;
      const canvas = document.createElement("canvas");
      canvas.style.width = canvas.style.height = "128px";
      host.replaceChildren(canvas);
      const look = { body, finish, background: i % 2 === 0, color: i % 3 === 0 ? "#ffd84d" : undefined };
      const avatar = dangotchi(canvas, "Pedro", look);
      differences[`${finish} ${body}`] = await settledDifference(() => canvas, { name: "Pedro", ...look });
      avatar.remove();
    }
    host.replaceChildren();
    return differences;
  },

  /** How wrong each live mark is in every finish: 0 is exactly the one in the PNG, 1 is as far off as leaving it out. */
  async compareMarks() {
    const size = 128;
    const wrong: Record<string, number> = {};
    for (const mark of Object.keys(stillMoments) as MarkName[]) {
      for (const [i, finish] of finishNames.entries()) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = size;
        const someone = character("Pedro", bodyNames[i * 2]);
        const pose = { ...restingPose(someone), mark: { name: mark, seconds: 0.9, presence: 1, speechTime: 1 } };
        const subject = { character: someone, finish, pose, background: false, marks: true, settings: defaultSettings };
        while (!drawCrowd([{ ...subject, context: canvas.getContext("2d")! }])) await frame();
        const still = renderPixels(subject, size);
        const bare = renderPixels({ ...subject, marks: false }, size);
        const isMark = still.map((value, at) => Number(value !== bare[at]));
        const onlyMark = (data: Uint8ClampedArray) => data.map((value, at) => value * isMark[at]!);
        wrong[`${finish} ${mark}`] = differenceBetween(onlyMark(pictureOf(canvas)), onlyMark(still)) / differenceBetween(onlyMark(still), onlyMark(bare));
      }
    }
    return wrong;
  },

  async use(kind: MountName) {
    const first: Props = { name: "Pedro", size: 96 };
    const restyled: Props = { ...first, finish: "felt", advanced: { puffiness: 0.8 } };
    const second: Props = { ...restyled, name: "Kate", size: 128 };
    const mounted = mounts[kind](first);
    const before = await settledDifference(mounted.canvas, first);
    const labelBefore = mounted.canvas()?.getAttribute("aria-label");
    mounted.set(restyled);
    const afterRestyling = await settledDifference(mounted.canvas, restyled);
    mounted.set(second);
    const after = await settledDifference(mounted.canvas, second);
    const labelAfter = mounted.canvas()?.getAttribute("aria-label");
    const width = mounted.canvas()?.getBoundingClientRect().width;
    mounted.avatar().cheer();
    mounted.unmount();
    return { difference: Math.max(before, afterRestyling, after), labelBefore, labelAfter, width, left: host.childElementCount };
  },

  /** The marks it shows, one after the other, with a change of name in between. */
  async goOn(kind: MountName) {
    const props: Props = { name: "Pedro", size: 96, marks: true };
    const mounted = mounts[kind](props);
    await after(300, mounted.canvas, "Pedro");
    const show = (name: string, milliseconds = 300) => after(milliseconds, mounted.canvas, name);
    const avatar = mounted.avatar();
    const seen: string[] = [];
    avatar.thinking(true);
    avatar.sleep(true);
    avatar.cheer(true);
    seen.push(await show("Pedro"));
    avatar.cheer(false);
    mounted.set({ ...props, name: "Kate" });
    seen.push(await show("Kate"));
    avatar.lookAway(host);
    mounted.set(props);
    seen.push(await show("Pedro"));
    avatar.lookAway(null);
    seen.push(await show("Pedro"));
    avatar.wince();
    seen.push(await show("Pedro"), await show("Pedro", 3000));
    avatar.thinking(undefined);
    seen.push(await show("Pedro"));
    mounted.unmount();
    return seen;
  },

  /** Told before it is on the page, and moved around on it. */
  async moveElement() {
    const element = document.createElement("own-element") as OwnElement;
    Object.entries({ name: "Pedro", size: "96", marks: "" }).forEach(([key, value]) => element.setAttribute(key, value));
    const canvas = () => element.shadowRoot!.querySelector("canvas");
    element.talking(true);
    host.append(element);
    const seen = [await after(300, canvas, "Pedro")];
    host.append(document.createElement("div"));
    host.lastElementChild!.append(element);
    seen.push(await after(300, canvas, "Pedro"));
    element.cheer();
    seen.push(await after(3000, canvas, "Pedro"));
    host.replaceChildren();
    return seen;
  },

  /** How often a still one is drawn while React renders it again, and how far it is from its new look right after that changes. */
  async renderAgain() {
    const props: Props = { name: "Pedro", size: 96, still: true };
    const mounted = mounts.react(props);
    await settledDifference(mounted.canvas, props);
    let draws = 0;
    const { clearRect } = CanvasRenderingContext2D.prototype;
    CanvasRenderingContext2D.prototype.clearRect = function (...area) {
      draws++;
      clearRect.apply(this, area);
    };
    for (let i = 0; i < 10; i++) {
      mounted.set({ ...props });
      await frame();
    }
    const drawsWithoutChange = draws;
    mounted.set({ ...props, finish: "felt" });
    for (let i = 0; i < 4; i++) await frame();
    const difference = differenceFromPng(mounted.canvas()!, { name: "Pedro", finish: "felt" });
    mounted.unmount();
    CanvasRenderingContext2D.prototype.clearRect = clearRect;
    return { drawsWithoutChange, difference };
  },

  /** Two rows inside of a closed web component. Returns the middle of each. */
  async showRows() {
    const root = host.attachShadow({ mode: "closed" });
    root.innerHTML = ["li", "li:::"]
      .map((area) => `<li style="display: block; height: 100px"><dango-tchi name="Pedro" size="96" still hover-area="${area}"></dango-tchi></li>`)
      .join("");
    rows = [...root.querySelectorAll("li")];
    await after(500, () => canvasIn(rows[0]!), "Pedro");
    return rows.map((row) => row.getBoundingClientRect().top + 50);
  },
  async movesInRows() {
    const seen = rows.map(() => new Set<string>());
    for (let i = 0; i < 25; i++) {
      await frame();
      rows.forEach((row, at) => seen[at]!.add(canvasIn(row).toDataURL()));
    }
    return seen.map(({ size }) => size > 5);
  },

  /** Changes the defaults under an avatar that is already there and has one setting of its own. */
  async changeDefaults(kind: MountName) {
    const own: Props = { name: "Pedro", size: 96, advanced: { eyeSize: 1.5 } };
    const mounted = mounts[kind](own);
    const before = await settledDifference(mounted.canvas, own);
    setDefaults({ finish: "felt", background: true, advanced: { eyeSize: 0.6, puffiness: 0.6 } });
    const look: DangotchiOptions = { finish: "felt", background: true, advanced: { eyeSize: 1.5, puffiness: 0.6 } };
    const after = await settledDifference(mounted.canvas, { name: "Pedro", ...look });
    setDefaults({});
    mounted.unmount();
    return Math.max(before, after);
  },

  /** A canvas is 300 by 150 until somebody changes it, so 300 looks like the right width already. */
  async heightAt300() {
    const mounted = mounts.element({ name: "Pedro", size: 300 });
    for (let i = 0; i < 20; i++) await frame();
    const { width, height } = mounted.canvas()!;
    mounted.unmount();
    return [width, height];
  },

  /** Where to drag, and how often it was clicked. */
  startDragging() {
    const mounted = mounts.element({ name: "Pedro", size: 200 });
    const canvas = mounted.canvas()!;
    (host.firstElementChild as HTMLElement).setAttribute("interactive", "");
    canvas.addEventListener("click", () => clicks++);
    const { left, top } = canvas.getBoundingClientRect();
    return { x: left + 100, y: top + 100 };
  },
  clicks: () => clicks,
  stopInteracting: () => host.firstElementChild!.removeAttribute("interactive"),
  /** How much of the middle is eyes. Zero means it has its back to us. */
  eyesShowing() {
    const data = pictureOf(host.firstElementChild!.shadowRoot!.querySelector("canvas")!);
    let dark = 0;
    for (let i = 0; i < data.length; i += 4) if (data[i + 3]! > 250 && data[i]! + data[i + 1]! + data[i + 2]! < 200) dark++;
    return dark;
  },

  /** Two still ones in a row each. Returns a spot next to the first one, once they are drawn. */
  async showStill() {
    host.innerHTML = `${["Pedro", "Kate"].map((name) => `<p><dango-tchi name="${name}" size="96" still hover-area="p"></dango-tchi> ${name}</p>`).join("")}`;
    const canvases = [...host.querySelectorAll("dango-tchi")].map((each) => each.shadowRoot!.querySelector("canvas")!);
    const differences = [];
    for (const [i, name] of ["Pedro", "Kate"].entries()) differences.push(await settledDifference(() => canvases[i], { name }));
    const { left, top } = canvases[0]!.getBoundingClientRect();
    return { difference: Math.max(...differences), x: left + 200, y: top + 48 };
  },
  cheerStill: () => host.querySelector("dango-tchi")!.cheer(),
  /** How many different pictures each one shows in a while, and how far the last one is from the PNG. */
  async watchStill(milliseconds: number) {
    const canvases = [...host.querySelectorAll("dango-tchi")].map((each) => each.shadowRoot!.querySelector("canvas")!);
    const seen = canvases.map(() => new Set<string>());
    const end = performance.now() + milliseconds;
    while (performance.now() < end) {
      await frame();
      canvases.forEach((canvas, i) => seen[i]!.add(canvas.toDataURL()));
    }
    return { moves: seen.map(({ size }) => size), difference: differenceFromPng(canvases[0]!, { name: "Pedro" }) };
  },

  /** How many different pictures it shows in half a second. */
  async countMoves() {
    const mounted = mounts.element({ name: "Pedro", size: 64 });
    const seen = new Set<string>();
    const end = performance.now() + 500;
    while (performance.now() < end) {
      await frame();
      const canvas = mounted.canvas();
      if (canvas && canvas.width >= 64) seen.add(canvas.toDataURL());
    }
    mounted.unmount();
    return seen.size;
  },
};
export type Suite = typeof suite;
Object.assign(window, { suite });
