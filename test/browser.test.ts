import { afterAll, beforeAll, describe, expect, test } from "bun:test";
import { existsSync } from "node:fs";
import { chromePath, startChrome } from "./browser/chrome";
import page from "./browser/index.html";
import type { MountName } from "./browser/page";

const NO_WEBGL = `for (const { prototype } of [HTMLCanvasElement, OffscreenCanvas]) {
  const { getContext } = prototype;
  prototype.getContext = function (kind, ...rest) {
    return kind.startsWith("webgl") ? null : getContext.call(this, kind, ...rest);
  };
}`;

const BROKEN_SHADERS = `WebGL2RenderingContext.prototype.getShaderParameter = () => false;`;

describe.skipIf(!existsSync(chromePath))("in a browser", () => {
  let server: Bun.Server<undefined>;
  let chrome: Awaited<ReturnType<typeof startChrome>>;
  beforeAll(async () => {
    chrome = await startChrome();
    server = Bun.serve({ port: 0, hostname: "127.0.0.1", routes: { "/": page }, development: false });
  });
  afterAll(async () => {
    await chrome.stop();
    await server.stop(true);
  });

  async function open({ motion, webgl = true, script }: { motion: "reduce" | "no-preference"; webgl?: boolean; script?: string }) {
    const view = new Bun.WebView({ width: 400, height: 400, backend: { type: "chrome", url: chrome.url } });
    await view.navigate("about:blank");
    await view.cdp("Emulation.setEmulatedMedia", { features: [{ name: "prefers-reduced-motion", value: motion }] });
    if (!webgl) await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: NO_WEBGL });
    if (script) await view.cdp("Page.addScriptToEvaluateOnNewDocument", { source: script });
    await view.navigate(server.url.href);
    expect(await view.evaluate<boolean>(`new OffscreenCanvas(1, 1).getContext("webgl2") !== null`)).toBe(webgl);
    return view;
  }

  test("the live avatar and the PNG are the same picture", async () => {
    await using view = await open({ motion: "reduce" });
    const differences = await view.evaluate<Record<string, number>>("suite.compareWithPng()");
    expect(Object.entries(differences).filter(([, difference]) => difference > 0.01)).toEqual([]);
  }, 15_000);

  test.each([true, false])("the live marks and the ones in the PNG are the same, with WebGL %p", async (webgl) => {
    await using view = await open({ motion: "reduce", webgl });
    const wrong = await view.evaluate<Record<string, number>>("suite.compareMarks()");
    expect(Object.entries(wrong).filter(([, share]) => !(share < 0.2))).toEqual([]);
  }, 30_000);

  test.each<MountName>(["element", "react", "vue"])("%s shows, changes and removes an avatar", async (kind) => {
    await using view = await open({ motion: "reduce" });
    const result = await view.evaluate<{ difference: number }>(`suite.use("${kind}")`);
    expect(result).toMatchObject({ labelBefore: "Pedro", labelAfter: "Kate", width: 128, left: 0 });
    expect(result.difference).toBeLessThan(0.01);
  }, 15_000);

  test.each<MountName>(["element", "react", "vue"])("%s takes its defaults from setDefaults, and its own settings win", async (kind) => {
    await using view = await open({ motion: "reduce" });
    expect(await view.evaluate<number>(`suite.changeDefaults("${kind}")`)).toBeLessThan(0.01);
  }, 15_000);

  test.each<MountName>(["element", "react", "vue"])("%s goes on with what it was told under another name, and only shows it with reduced motion", async (kind) => {
    await using view = await open({ motion: "reduce" });
    expect(await view.evaluate<string[]>(`suite.goOn("${kind}")`)).toEqual(["sparkles", "thought", "none", "thought", "sweat", "thought", "none"]);
  }, 20_000);

  test("an element can be told things before it is on the page, moved, and given methods of its own", async () => {
    await using view = await open({ motion: "reduce" });
    expect(await view.evaluate<string[]>("suite.moveElement()")).toEqual(["sound", "sound", "sparkles"]);
  }, 15_000);

  test("a still one is only drawn again when something about it changes", async () => {
    await using view = await open({ motion: "no-preference" });
    const { drawsWithoutChange, difference } = await view.evaluate<{ drawsWithoutChange: number; difference: number }>("suite.renderAgain()");
    expect(drawsWithoutChange).toBe(0);
    expect(difference).toBeLessThan(0.01);
  }, 15_000);

  test("rows inside of a closed web component wake their own, also next to one with a broken hoverArea", async () => {
    await using view = await open({ motion: "no-preference" });
    const rows = await view.evaluate<number[]>("suite.showRows()");
    const pointAt = (x: number, y: number) => view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    await pointAt(300, rows[1]!);
    expect(await view.evaluate<boolean[]>("suite.movesInRows()")).toEqual([false, false]);
    await pointAt(300, rows[0]!);
    expect(await view.evaluate<boolean[]>("suite.movesInRows()")).toEqual([true, false]);
    await pointAt(50, rows[1]!);
    await Bun.sleep(3000);
    expect(await view.evaluate<boolean[]>("suite.movesInRows()")).toEqual([false, true]);
  }, 20_000);

  test("dragging turns it around only when it is interactive, and is not a click", async () => {
    await using view = await open({ motion: "no-preference" });
    const { x, y } = await view.evaluate<{ x: number; y: number }>("suite.startDragging()");
    const mouse = (type: string, toX: number) => view.cdp("Input.dispatchMouseEvent", { type, x: toX, y, button: "left", buttons: 1, clickCount: 1 });
    await Bun.sleep(300);
    const eyesAfterDragging = async () => {
      await mouse("mousePressed", x);
      for (let i = 1; i <= 20; i++) {
        await mouse("mouseMoved", x + i * 11);
        await Bun.sleep(16);
      }
      await Bun.sleep(100);
      const eyes = await view.evaluate<number>("suite.eyesShowing()");
      await mouse("mouseReleased", x + 220);
      return eyes;
    };
    expect(await eyesAfterDragging()).toBe(0);
    expect(await view.evaluate<number>("suite.clicks()")).toBe(0);
    await mouse("mousePressed", x);
    await mouse("mouseReleased", x);
    expect(await view.evaluate<number>("suite.clicks()")).toBe(1);

    await view.evaluate("suite.stopInteracting()");
    await Bun.sleep(1500);
    expect(await eyesAfterDragging()).toBeGreaterThan(50);
  }, 15_000);

  test("a still one only moves while someone hovers over its row or it reacts", async () => {
    await using view = await open({ motion: "no-preference" });
    const watch = (milliseconds: number) => view.evaluate<{ moves: number[]; difference: number }>(`suite.watchStill(${milliseconds})`);
    const pointAt = (x: number, y: number) => view.cdp("Input.dispatchMouseEvent", { type: "mouseMoved", x, y });
    const { difference, x, y } = await view.evaluate<{ difference: number; x: number; y: number }>("suite.showStill()");
    expect(difference).toBeLessThan(0.01);
    expect((await watch(500)).moves).toEqual([1, 1]);

    for (const [start, stop] of [
      [() => pointAt(x, y), () => pointAt(390, 390)],
      [() => view.evaluate("suite.cheerStill()"), () => Bun.sleep(0)],
    ] as const) {
      await start();
      const { moves } = await watch(500);
      expect(moves[0]).toBeGreaterThan(5);
      expect(moves[1]).toBe(1);
      await stop();
      await Bun.sleep(5000);
      const after = await watch(500);
      expect(after.moves).toEqual([1, 1]);
      expect(after.difference).toBeLessThan(0.01);
    }
  }, 25_000);

  test("it is square at the width a new canvas has", async () => {
    await using view = await open({ motion: "reduce" });
    expect(await view.evaluate<number[]>("suite.heightAt300()")).toEqual([300, 300]);
  }, 15_000);

  test("it moves, with or without WebGL", async () => {
    await using withWebGl = await open({ motion: "no-preference" });
    expect(await withWebGl.evaluate<number>("suite.countMoves()")).toBeGreaterThan(5);
    await using without = await open({ motion: "no-preference", webgl: false });
    expect(await without.evaluate<number>("suite.countMoves()")).toBeGreaterThan(5);
  }, 15_000);

  test("a graphics card that can't draw it gets still pictures", async () => {
    await using view = await open({ motion: "reduce", script: BROKEN_SHADERS });
    const { difference } = await view.evaluate<{ difference: number }>(`suite.use("element")`);
    expect(difference).toBeLessThan(0.01);
  }, 15_000);

  test("it is never blank, not even with reduced motion and no WebGL", async () => {
    await using view = await open({ motion: "reduce", webgl: false });
    const { difference } = await view.evaluate<{ difference: number }>(`suite.use("element")`);
    expect(difference).toBeLessThan(0.01);
  }, 15_000);
});
