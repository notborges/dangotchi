import { rm } from "node:fs/promises";
import { join } from "node:path";

const root = join(import.meta.dir, "..");
const dist = join(root, "dist");
const entries = { index: "index", element: "element/index", react: "react/index", vue: "vue/index", png: "png/index", server: "server/index" };

await rm(dist, { recursive: true, force: true });
const { success, logs, outputs } = await Bun.build({
  entrypoints: Object.values(entries).map((path) => join(root, "src", `${path}.ts`)),
  outdir: dist,
  root: join(root, "src"),
  naming: { entry: "[dir]/[name].js", chunk: "chunks/[hash].js" },
  target: "browser",
  format: "esm",
  splitting: true,
  modulePreload: false,
  minify: true,
  external: ["react", "vue"],
});
if (!success) throw new AggregateError(logs, "Build failed");

const types = Bun.spawnSync([join(root, "node_modules/.bin/tsc"), "-p", join(root, "tsconfig.build.json")], { stdout: "inherit", stderr: "inherit" });
if (types.exitCode !== 0) process.exit(types.exitCode);
console.log(`Built ${outputs.length} files`);
