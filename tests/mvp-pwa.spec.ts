import { chromium, expect, test } from "@playwright/test";
import { readFile, rm } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { once } from "node:events";

// Exercise the production bundle at a GitHub Pages-like subpath on loopback.
// Never interfere with the developer's worker or publish a test version.
if (process.env.E2E_BUILD) test("PWA installs under a subpath, updates and reloads offline without caching account data", async ({ launchOptions }, info) => {
  // Chromium disables installation checks in Playwright’s default incognito context.
  const context = await chromium.launchPersistentContext(info.outputPath("profile"), { ...launchOptions, headless: true });
  const page = context.pages()[0];
  const dist = resolve(process.env.WIND_PWA_TEST_DIST || "dist");
  const prefix = "/GO-GO-DENC/";
  const types: Record<string, string> = {
    ".html": "text/html", ".css": "text/css", ".js": "application/javascript",
    ".webmanifest": "application/manifest+json", ".png": "image/png",
    ".svg": "image/svg+xml", ".woff2": "font/woff2",
  };
  let release = 1;
  const server = createServer(async (req, res) => {
    res.setHeader("Cache-Control", "no-store");
    const path = new URL(req.url!, "http://localhost").pathname;
    if (path === prefix + "api/session") {
      res.setHeader("Content-Type", "application/json");
      res.end(JSON.stringify({user: null, price: 296, state: {}, subscription: {premium: false}}));
      return;
    }
    const filename = resolve(dist, path.slice(prefix.length) || "index.html");
    if (path.startsWith(prefix) && filename.startsWith(dist + sep)) {
      try {
        const data = await readFile(filename);
        res.setHeader("Content-Type", types[extname(filename)] || "application/octet-stream");
        // Change just the worker revision to exercise a second installation.
        if (path === prefix + "sw.js") res.end(data.toString().replace("version = prefix + \"", "version = prefix + \"" + release + "-"));
        else if (release === 3 && path === prefix + "wind-mark.svg") res.end("corrupt");
        else res.end(data);
        return;
      } catch { /* missing asset */ }
    }
    res.writeHead(404).end();
  });
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  try {
    const { port } = server.address() as { port: number };
    const scope = "http://127.0.0.1:" + port + prefix;
    await page.goto(scope);
    await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller?.scriptURL)).toEqual(scope + "sw.js");
    const cdp = await page.context().newCDPSession(page);
    const manifest = await cdp.send("Page.getAppManifest");
    expect(manifest.errors).toEqual([]);
    expect(manifest.url).toEqual(scope + "manifest.webmanifest");
    expect(JSON.parse(manifest.data!)).toMatchObject({name: "Деньги на ветер", display: "standalone", start_url: "./", scope: "./"});
    expect((await cdp.send("Page.getInstallabilityErrors")).installabilityErrors).toEqual([]);
    await cdp.detach();
    const cached = await page.evaluate(async () => {
      await fetch("api/session");
      const [key] = await caches.keys();
      return (await (await caches.open(key)).keys()).map(request => request.url);
    });
    expect(cached).toContain(scope + "index.html");
    expect(cached).toContain(scope + "icons/wind-maskable-512.png");
    expect(cached.every(url => url.startsWith(scope) && !/\/api\/|presentation|\.map$|\.json$|\?/.test(url))).toBe(true);
    release++;
    await page.evaluate(async () => (await navigator.serviceWorker.ready).update().then(() => undefined));
    const update = page.getByRole("button", {name: "Обновить", exact: true});
    await expect(update).toBeVisible();
    await Promise.all([page.waitForEvent("load"), update.click()]);
    expect((await page.evaluate(() => caches.keys())).some(key => key.includes(":2-"))).toBe(true);
    // A corrupt static response must leave the working version in place.
    release++;
    const rejected = await page.evaluate(async () => {
      const reg = await navigator.serviceWorker.ready;
      await reg.update();
      const worker = reg.installing;
      if (worker) await new Promise<void>(resolve => worker.addEventListener("statechange", () => resolve(), {once: true}));
      return !reg.waiting && reg.active === navigator.serviceWorker.controller
        && !(await caches.keys()).some(key => key.includes(":3-"));
    });
    expect(rejected).toBe(true);
    await context.setOffline(true);
    await expect(page.getByText(/Нет сети/).first()).toBeVisible();
    const response = await page.goto(scope + "?offline");
    expect(response?.fromServiceWorker()).toBe(true);
    await expect(page.getByRole("navigation").first()).toBeVisible();
    const available = await page.evaluate(() => fetch("api/session").then(() => true, () => false));
    expect(available).toBe(false);
  } finally {
    await context.close();
    server.close();
    server.closeAllConnections();
    await rm(info.outputPath("profile"), { recursive: true, force: true });
  }
});
