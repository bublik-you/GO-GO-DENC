import { expect, test } from "@playwright/test";

test("the app starts without newer browser APIs or access to local storage", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  await page.addInitScript(() => {
    Reflect.deleteProperty(Array.prototype, "at");
    Reflect.deleteProperty(String.prototype, "at");
    Reflect.deleteProperty(Object, "hasOwn");
    Reflect.deleteProperty(AbortSignal, "timeout");
    Reflect.deleteProperty(AbortSignal, "any");
    Object.defineProperty(window, "localStorage", {
      get() { throw new DOMException("Storage blocked", "SecurityError"); },
    });
    Object.defineProperty(navigator, "serviceWorker", {
      get() { throw new DOMException("Worker blocked", "SecurityError"); },
    });
  });
  await page.goto("./");
  await expect(page.getByRole("navigation", { name: "Основная навигация" })).toBeVisible();
  expect(errors).toEqual([]);
});

test("the HTML offers a retry when the entry module cannot load", async ({ page }) => {
  await page.route(/\/(?:assets\/app-[^/]+\.js|src\/wind\/main\.tsx)$/, route => route.abort());
  await page.goto("./");
  await expect(page.getByRole("link", { name: "попробуй снова" })).toBeVisible();
});
