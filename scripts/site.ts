import { cp, rm } from "node:fs/promises";
import { join } from "node:path";

const site = join(import.meta.dir, "../site");
const outdir = join(site, "dist");

await rm(outdir, { recursive: true, force: true });
const { success, logs, outputs } = await Bun.build({
  entrypoints: [join(site, "index.html")],
  outdir,
  naming: { entry: "[name].[ext]", chunk: "assets/[name]-[hash].[ext]", asset: "assets/[name]-[hash].[ext]" },
  publicPath: "/",
  target: "browser",
  minify: true,
});
if (!success) throw new AggregateError(logs, "Build failed");
await cp(join(site, "public"), outdir, { recursive: true });
await cp(join(site, "fonts/LICENSE.txt"), join(outdir, "assets/nunito-license.txt"));
console.log(`Built the site from ${outputs.length} files`);
