import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import react from "@vitejs/plugin-react";
import { build } from "vite";

const stage = await mkdtemp(join(tmpdir(), "wind-standalone-"));
const output = resolve(process.argv[2] ?? "wind-preview/wind-alive.html");
try {
  await build({ configFile: false, base: "./", plugins: [react()], build: {
    outDir: stage, emptyOutDir: true, copyPublicDir: false, assetsInlineLimit: 150_000,
    rollupOptions: { input: "index.html", output: { inlineDynamicImports: true } },
  } });
  const index = await readFile(join(stage, "index.html"), "utf8");
  const stylesheet = /<link rel="stylesheet"[^>]+href="\.\/([^"\n]+)"[^>]*>/;
  const entrypoint = /<script type="module"[^>]+src="\.\/([^"\n]+)"[^>]*><\/script>/;
  const css = index.match(stylesheet)?.[1];
  const js = index.match(entrypoint)?.[1];
  if (!css || !js) throw new Error("Compiled standalone entry could not be found");
  const [style, content] = await Promise.all([readFile(join(stage, css), "utf8"), readFile(join(stage, js), "utf8")]);
  // A file opened from disk cannot request install metadata from a web server.
  const html = index.replace(/<link rel="(?:manifest|apple-touch-icon)"[^>]*>/g, "").replace(stylesheet, () => `<style>\n${style}\n</style>`)
    .replace(entrypoint, () => `<script type="module">\n${content.replace(/<\/script/gi, "<\\/script")}\n</script>`)
    .replace(/<link[^>]+href="[^"\n]*wind-mark\.svg"[^>]*>\s*/, "");
  await mkdir(resolve(output, ".."), { recursive: true });
  await writeFile(output, html);
  process.stdout.write(`${output}\n`);
} finally {
  await rm(stage, { recursive: true, force: true });
}
