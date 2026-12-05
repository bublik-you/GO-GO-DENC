import { expect, test, type Page } from "@playwright/test";

const homeWind = (page: Page) => page.locator(".wind-stage .wind-illustration");
const chat = (page: Page) => page.getByRole("dialog", { name: "Чат с WIND" });
const write = async (page: Page, text: string) => {
  const field = chat(page).getByRole("textbox", { name: "Сообщение WIND" });
  await field.fill(text);
  await field.press("Enter");
};

test("the hero morphs continuously, retracts and restores limbs, and yields immediately to chat", async ({ page }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto("./");
  const wind = homeWind(page);
  const contour = wind.locator('[data-wind-contour="body"]');
  const limb = wind.locator(".wind-tuck--feet");
  const original = await contour.getAttribute("d");
  const feet = await limb.evaluate((node) => getComputedStyle(node).transform);
  await page.clock.runFor(6670);
  await expect(wind).toHaveAttribute("data-form", "transforming");
  const mid = await contour.getAttribute("d");
  expect(mid).not.toBe(original);
  expect(await limb.evaluate((node) => getComputedStyle(node).transform)).not.toBe(feet);
  await page.clock.runFor(900);
  await expect(wind).toHaveAttribute("data-form", "cloud");
  expect(await contour.getAttribute("d")).not.toBe(mid);
  await page.screenshot({ path: info.outputPath("wind-cloud-phone.png"), animations: "disabled" });
  await page.clock.runFor(1460);
  await expect(wind).toHaveAttribute("data-form", "transforming");
  await page.getByRole("button", { name: "Нажать на WIND" }).click();
  await expect(chat(page)).toBeVisible();
  await expect(chat(page).getByRole("textbox", { name: "Сообщение WIND" })).toBeFocused();
  await expect(wind).toHaveAttribute("data-activity", "engaged");
  await page.clock.runFor(500);
  await expect(contour).toHaveAttribute("d", original!);
  expect(await limb.evaluate((node) => getComputedStyle(node).transform)).toBe(feet);
  await page.keyboard.press("Escape");
  await expect(wind).toHaveAttribute("data-activity", "idle");
  await expect(page.getByRole("button", { name: "Нажать на WIND" })).toBeFocused();
});

test("reduced motion and a hidden document suppress cloud travel", async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const wind = homeWind(page);
  await page.clock.runFor(8000);
  await expect(wind).toHaveAttribute("data-activity", "idle");
  await expect(wind.locator(".wind-lift")).toHaveCSS("animation-name", "none");
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.evaluate(() => {
    Object.defineProperty(document, "hidden", { configurable: true, value: true });
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await page.clock.runFor(8000);
  await expect(wind).toHaveAttribute("data-form", "character");
  await expect(wind.locator(".wind-lift")).toHaveCSS("animation-play-state", "paused");
});

test("text chat remembers the topic and responds to everyday turns offline", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Написать WIND", exact: true }).click();
  const log = chat(page).getByRole("log");
  const latest = log.locator(".chat-message--wind").last();
  await write(page, "Привет, как ты?");
  await expect(latest).toContainText("как у тебя дела");
  await write(page, "Нормально, спасибо");
  await expect(latest).toContainText("Хорошо! Что хочешь сегодня разобрать?");
  await write(page, "Реши задачу по физике");
  await expect(latest).toContainText(/финансах и экономике|выходит за рамки моих тем|чем я могу помочь/);
  await write(page, "Что такое инфляция?");
  await expect(latest).toContainText("Инфляция — рост общего уровня цен");
  await expect(chat(page).getByRole("button", { name: "На примере", exact: true })).toBeVisible();
  await write(page, "А можно пример?");
  await expect(latest).toContainText("одинаковый набор стоил");
  await chat(page).getByRole("button", { name: "Другой пример", exact: true }).click();
  await expect(latest).toContainText("с 500 до 550 ₽");
  await write(page, "А можно попроще?");
  await expect(latest).toContainText("Инфляция — рост общего уровня цен.");
  await expect(latest).not.toContainText("темп показывает");
  await write(page, "Откуда информация?");
  await expect(latest.getByRole("link", { name: "Как Банк России влияет на инфляцию" })).toBeVisible();
  await write(page, "Мне сегодня грустно");
  await expect(latest).toContainText(/день выдался непростым|когда сил мало/i);
  await expect(chat(page).locator(".wind-chat-figure .wind-illustration")).toHaveAttribute("data-emotion", "concerned");
  await write(page, "Мой пароль: abcd56789");
  await expect(latest).toContainText("не нужны коды, пароли");
  await expect(log).not.toContainText("abcd56789");
});

test("purchase and savings shortcuts explain actual demo data in context", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: /Маркетплейс/ }).click();
  await page.getByRole("button", { name: "Обсудить с WIND" }).click();
  await chat(page).getByRole("button", { name: "Разобрать операцию" }).click();
  await expect(chat(page).getByRole("log")).toContainText(/покупка на 1\s490\s₽.*осталось 580\s₽/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog", { name: "Маркетплейс" })).toBeVisible();
  await page.keyboard.press("Escape");
  await page.getByRole("navigation", { name: "Основная навигация" }).getByRole("button", { name: "Бюджет", exact: true }).click();
  await page.getByRole("button", { name: "Наушники", exact: true }).click();
  await expect(page.getByRole("status")).toContainText(/осталось 3\s800\s₽/);
  await page.getByRole("button", { name: "Обсудить цель с WIND" }).click();
  await expect(chat(page).getByRole("log")).toContainText("Для цели «Наушники» отложено");
});

test("WIND tracks the pointer, reshapes while reading, and reacts to a reply", async ({ page }, info) => {
  await page.clock.install();
  await page.goto("./");
  await page.getByRole("button", { name: "Написать WIND", exact: true }).click();
  const dialog = chat(page);
  const stage = dialog.locator(".wind-chat-top");
  const figure = stage.locator(".wind-illustration");
  const contour = figure.locator('[data-wind-contour="body"]');
  await expect(figure).toHaveAttribute("data-gesture", "wave");
  await page.clock.runFor(950);
  const original = await contour.getAttribute("d");
  const ground = await figure.locator(".wind-rig").getAttribute("transform");
  const bounds = (await stage.boundingBox())!;
  await page.mouse.move(bounds.x + bounds.width * .9, bounds.y + bounds.height / 2);
  expect(await figure.evaluate((node: SVGSVGElement) => parseFloat(node.style.getPropertyValue("--wind-gaze-x")))).toBeGreaterThan(2);
  const field = dialog.getByRole("textbox", { name: "Сообщение WIND" });
  await field.fill("Привет!");
  await expect(figure).toHaveAttribute("data-emotion", "listening");
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 100));
  await field.press("Enter");
  await expect(figure).toHaveAttribute("data-expression", "thinking");
  await expect(dialog.getByText("WIND готовит ответ")).toBeVisible();
  await page.clock.runFor(220);
  expect(await contour.getAttribute("d")).not.toBe(original);
  await expect.poll(() => figure.locator(".wind-lid").first().evaluate((node) => Number(getComputedStyle(node).opacity))).toBeGreaterThan(.6);
  await page.clock.runFor(230);
  await expect(figure).toHaveAttribute("data-expression", "reply");
  await expect(figure).toHaveAttribute("data-emotion", "happy");
  await page.clock.runFor(265);
  expect(await figure.locator(".wind-rig").getAttribute("transform")).not.toBe(ground);
  await page.screenshot({ path: info.outputPath("wind-reply.png"), animations: "disabled" });
  await page.clock.runFor(760);
  await expect(contour).toHaveAttribute("d", original!);
});

test("a 390px chat offers three sourced choices and explains the result immediately", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Написать WIND", exact: true }).click();
  await write(page, "Что такое инфляция?");
  const dialog = chat(page);
  await dialog.getByRole("button", { name: "Проверить себя" }).click();
  const first = dialog.getByRole("group", { name: "Варианты ответа" });
  await expect(first.getByRole("button")).toHaveCount(3);
  await expect(first).toContainText("Что обновить в модели?");
  await first.getByRole("button").nth(0).click();
  await expect(dialog.getByRole("log")).toContainText("Новые условия меняют будущий план");
  await expect(first.locator('[data-outcome="incorrect"]')).toHaveCount(1);
  await expect(first.locator('[data-outcome="correct"]')).toHaveCount(1);
  await expect(dialog.locator(".wind-chat-figure .wind-illustration")).toHaveAttribute("data-emotion", "thinking");
  await dialog.getByRole("button", { name: "Ещё вопрос" }).click();
  const next = dialog.getByRole("group", { name: "Варианты ответа" }).last();
  await expect(next.getByRole("button")).toHaveCount(3);
  await expect(next).not.toContainText("Что обновить в модели?");
  expect(await dialog.evaluate((node) => node.scrollWidth <= node.clientWidth)).toBe(true);
});

test("legacy voice metadata has no controls, and the text service needs explicit opt-in", async ({ page }) => {
  let microphoneRequests = 0;
  let voiceCalls = 0;
  const texts: string[] = [];
  await page.exposeFunction("windMicRequested", () => { microphoneRequests++; });
  await page.addInitScript(() => {
    if (navigator.mediaDevices) Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: () => (window as any).windMicRequested() });
  });
  await page.route("**/wind-service.json", (route) => route.fulfill({ json: { apiUrl: new URL("wind-fixture", route.request().url()).toString() } }));
  await page.route("**/wind-fixture/**", (route) => {
    const { pathname } = new URL(route.request().url());
    if (pathname.endsWith("/status")) return route.fulfill({ json: { text: true, voice: true } });
    if (pathname.includes("/voice/")) { voiceCalls++; return route.fulfill({ status: 404 }); }
    expect(pathname).toMatch(/\/chat$/);
    expect(route.request().headers().authorization).toBe("Bearer wind-e2e-test-access-code-only");
    const payload = route.request().postDataJSON();
    texts.push(payload.text);
    expect(payload).not.toHaveProperty("context");
    return route.fulfill({ json: { text: "Условный пример из тестового сервиса.", conceptIds: ["inflation"], source: "ai" } });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await expect(page.getByRole("button", { name: /голосовой чат/iu })).toHaveCount(0);
  await page.getByRole("button", { name: "Написать WIND", exact: true }).click();
  const dialog = chat(page);
  await expect(dialog.getByRole("button", { name: /^(?:голос|начать разговор)$/iu })).toHaveCount(0);
  await dialog.getByText("Подключение ИИ", { exact: true }).click();
  await dialog.getByLabel("Код доступа к сервису").fill("wind-e2e-test-access-code-only");
  await write(page, "Что такое инфляция?");
  await expect(dialog.getByRole("log")).toContainText("Инфляция — рост общего уровня цен.");
  expect(texts).toEqual([]);
  await dialog.getByLabel("Отправлять новые финансовые вопросы в OpenAI").check();
  await write(page, "Как работает инфляция?");
  await expect(dialog.getByRole("log")).toContainText("Условный пример из тестового сервиса.");
  await write(page, "Можно пример?");
  await expect(dialog.getByRole("log")).toContainText("одинаковый набор стоил");
  expect(texts).toEqual(["Как работает инфляция?"]);
  expect(microphoneRequests).toBe(0);
  expect(voiceCalls).toBe(0);
});

test("the home composer sends its question and the chat input remains available in a short mobile viewport", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const home = page.getByRole("textbox", { name: "Спросить WIND о финансах" });
  await home.fill("Что такое инфляция?");
  await home.press("Enter");
  const dialog = chat(page);
  await expect(dialog.getByRole("log")).toContainText("Инфляция — рост общего уровня цен");
  const input = dialog.getByRole("textbox", { name: "Сообщение WIND" });
  await expect(input).toBeFocused();
  await page.setViewportSize({ width: 375, height: 410 });
  await expect(dialog).toHaveAttribute("data-compact", "");
  await expect(input).toBeInViewport({ ratio: 1 });
  await input.fill("А можно пример?");
  await input.press("Enter");
  await expect(dialog.getByRole("log")).toContainText("одинаковый набор стоил");
  await expect(dialog.getByRole("button", { name: "Отправить сообщение" })).toBeVisible();
});
