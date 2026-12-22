import { dangotchi, finishNames, bodyNames, setDefaults, type DangotchiOptions, type Reactions } from "dangotchi";
import "dangotchi/element";
import { pixels } from "dangotchi/png";
import { Dangotchi as ReactDangotchi } from "dangotchi/react";
import { Dangotchi as VueDangotchi } from "dangotchi/vue";
import { createElement, createRef, StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { createApp, h, reactive, ref } from "vue";

type Props = Pick<DangotchiOptions, "finish" | "advanced"> & { name: string; size: number };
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
    const set = ({ name, size, finish, advanced }: Props) => {
      element.setAttribute("name", name);
      element.setAttribute("size", String(size));
      if (finish) element.setAttribute("finish", finish);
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

/** The share of the light in the picture that is different from the PNG. */
function differenceFromPng(canvas: HTMLCanvasElement, { name, ...options }: DangotchiOptions & { name: string }) {
  const live = pictureOf(canvas);
  const still = pixels(name, { ...options, size: canvas.width }).data;
  let difference = 0;
  for (let i = 0; i < live.length; i++) {
    const isAlpha = i % 4 === 3;
    const light = (data: Uint8ClampedArray) => (isAlpha ? data[i]! : (data[i]! * data[i | 3]!) / 255);
    difference += Math.abs(light(live) - light(still));
  }
  return difference / live.length / 255;
}

async function settledDifference(canvas: () => HTMLCanvasElement | null | undefined, look: DangotchiOptions & { name: string }) {
  let difference = 1;
  for (let i = 0; i < 60 && difference > 0.01; i++) {
    await frame();
    const current = canvas();
    if (current && current.width >= 32) difference = differenceFromPng(current, look);
  }
  return difference;
}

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
