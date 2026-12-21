import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const chromePath = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

/** Bun can start Chrome by itself, but only with the graphics card switched off, and then there is no WebGL. */
export async function startChrome() {
  const profile = await mkdtemp(join(tmpdir(), "dangotchi-"));
  const flags = [
    "--headless",
    "--no-first-run",
    "--no-startup-window",
    "--remote-debugging-port=0",
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${profile}`,
  ];
  const chrome = Bun.spawn([chromePath, ...flags], { stderr: "pipe", stdout: "ignore" });
  let output = "";
  let url: string | undefined;
  const decoder = new TextDecoder();
  for await (const chunk of chrome.stderr.values({ preventCancel: true })) {
    output += decoder.decode(chunk);
    url = /ws:\/\/\S+/.exec(output)?.[0];
    if (url) break;
  }
  if (!url) throw new Error(`Chrome did not start: ${output}`);
  return {
    url,
    async stop() {
      chrome.kill();
      await chrome.exited;
      await rm(profile, { recursive: true, force: true, maxRetries: 5 });
    },
  };
}
