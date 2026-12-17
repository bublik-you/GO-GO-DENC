import { test } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const file = (path) => readFile(new URL("../public/" + path, import.meta.url));

test("manifest and real PNG dimensions support installations at the root and under GitHub Pages", async () => {
  const manifest = JSON.parse(await file("manifest.webmanifest"));
  assert.equal(manifest.display, "standalone");
  assert.ok(manifest.display_override.includes("fullscreen"));
  for (const root of ["https://example.org/", "https://example.org/GO-GO-DENC/"]) {
    const url = new URL("manifest.webmanifest", root);
    for (const field of ["scope", "start_url", "id"]) assert.equal(new URL(manifest[field], url).href, root);
    for (const icon of manifest.icons) assert.ok(new URL(icon.src, url).href.startsWith(root));
  }
  for (const sizes of ["192x192", "512x512"]) {
    assert.ok(manifest.icons.some(icon => icon.sizes === sizes && icon.purpose === "any"));
  }
  assert.ok(manifest.icons.some(icon => icon.purpose === "maskable"));
  for (const {src, sizes} of [...manifest.icons, {src:"icons/wind-180.png", sizes:"180x180"}]) {
    const png = await file(src);
    assert.equal(png.toString("hex", 0, 8), "89504e470d0a1a0a");
    assert.equal(png.readUInt32BE(16) + "x" + png.readUInt32BE(20), sizes);
  }
});
