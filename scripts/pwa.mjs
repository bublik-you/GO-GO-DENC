import { createHash } from "node:crypto";
import { readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

const digest = value => createHash("sha256").update(value).digest("base64");

// Only public dependencies of index.html. The presentation, server configuration,
// source maps, and any extra files in dist must stay out of this cache.
export function windPwa() {
  return {
    name: "wind-pwa", apply: "build",
    async writeBundle({ dir }, bundle) {
      const entry = Object.values(bundle).find(item => item.type === "chunk" && item.isEntry && item.name === "app");
      if (!entry || !dir) throw new Error("Missing WIND application entry");
      const manifest = JSON.parse(await readFile(join(dir, "manifest.webmanifest"), "utf8"));
      const files = new Set(["index.html", "manifest.webmanifest", "wind-mark.svg", "icons/wind-180.png",
        ...manifest.icons.map(icon => icon.src)]);
      function include(path) {
        if (files.has(path)) return;
        const item = bundle[path];
        if (!item) throw new Error("Unknown WIND asset: " + path);
        files.add(path);
        if (item.type === "chunk") {
          for (const dep of [...item.imports, ...item.dynamicImports, ...item.viteMetadata.importedCss]) include(dep);
          for (const asset of item.viteMetadata.importedAssets) include(asset);
        }
      }
      include(entry.fileName);
      // CSS font URLs can be shared across multiple entry points.
      for (const asset of Object.keys(bundle)) {
        if (asset.endsWith(".woff2")) include(asset);
      }
      const paths = [...files].sort();
      const precache = JSON.stringify(await Promise.all(paths.map(async path =>
        [path, "sha256-" + digest(await readFile(join(dir, path)))])));
      const source = await readFile(new URL("./pwa-worker.js", import.meta.url), "utf8");
      const revision = digest(source + precache).slice(0, 20);
      await writeFile(join(dir, "sw.js"), source.replace("__REVISION__", revision).replace("__SHELL__", precache));
    },
  };
}
