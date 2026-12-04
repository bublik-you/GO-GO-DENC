import { expect, test, type Page } from "@playwright/test";
import { encodeWindWave } from "../src/wind/voice/pcm.mjs";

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

test("chat supports a greeting, a sourced follow-up and topic boundaries without a paid service", async ({ page }) => {
  let microphoneRequests = 0;
  await page.exposeFunction("windMicRequested", () => { microphoneRequests++; });
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: () => (window as any).windMicRequested() });
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Голосовой чат с WIND" }).click();
  await expect(chat(page)).toContainText("Голосовой помощник будет доступен после подключения ИИ-сервиса");
  await expect(chat(page).getByRole("button", { name: "Начать разговор" })).toBeDisabled();
  expect(microphoneRequests).toBe(0);
  await chat(page).getByRole("button", { name: "Текст", exact: true }).click();
  await write(page, "Как дела?");
  await expect(chat(page).getByRole("log")).toContainText("как у тебя дела");
  await write(page, "Реши задачу по физике");
  await expect(chat(page).getByRole("log")).toContainText("выходит за рамки моих тем");
  await write(page, "Что такое инфляция?");
  await expect(chat(page).getByRole("log")).toContainText("Инфляция — рост общего уровня цен");
  await write(page, "А можно пример?");
  await expect(chat(page).getByRole("log")).toContainText("одинаковый набор стоил");
  await expect(chat(page).getByRole("button", { name: "Разобрать тему" })).toHaveCount(2);
  await write(page, "Мне сегодня грустно");
  await expect(chat(page).getByRole("log")).toContainText(/день выдался непростым|когда сил мало/);
  expect(microphoneRequests).toBe(0);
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

test("Android-size voice starts on demand, plays amplitude-driven speech, and releases the microphone", async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL, viewport: { width: 390, height: 844 },
    hasTouch: true, isMobile: true, reducedMotion: "reduce" });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    const calls: string[] = [];
    const samples = Float32Array.from({ length: 16_000 * 3 }, (_, i) => Math.sin(i / 16_000 * 2 * Math.PI * 200) * .19);
    const audio = Buffer.from(encodeWindWave([samples], 16_000)).toString("base64");
    await page.route("**/wind-service.json", (route) => route.fulfill({ json: { apiUrl: new URL("wind-fixture", route.request().url()).toString() } }));
    await page.route("**/wind-fixture/**", async (route) => {
      const { pathname } = new URL(route.request().url());
      const path = pathname.split("/wind-fixture").at(-1)!;
      calls.push(path);
      if (path === "/status") return route.fulfill({ json: { text: true, voice: true } });
      if (path === "/voice/start") return route.fulfill({ json: { token: "wind-fixture-ticket", remainingMs: 180_000 } });
      if (path === "/voice/turn") {
        const request = route.request();
        expect(request.headers().authorization).toBe("Bearer wind-fixture-ticket");
        const data = request.postDataJSON();
        expect(Buffer.from(data.audio, "base64").readUInt32LE(24)).toBe(16_000);
        return route.fulfill({ json: { transcript: "Что такое инфляция?", text: "Инфляция — рост общего уровня цен.",
          conceptIds: ["inflation"], ...(data.speak ? { audio } : {}) } });
      }
      if (path === "/voice/end") return route.fulfill({ json: { ended: true } });
      return route.fulfill({ status: 404 });
    });
    await page.addInitScript(() => {
      const fixture: { requested: number; track?: MediaStreamTrack; sound?: (length: number) => void } = { requested: 0 };
      Object.assign(window, { windVoiceFixture: fixture });
      Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => {
        fixture.requested++;
        const audio = new AudioContext();
        const trackSource = audio.createMediaStreamDestination();
        const tube = audio.createGain();
        const signal = audio.createOscillator();
        signal.frequency.value = 230;
        tube.gain.value = 0;
        signal.connect(tube).connect(trackSource);
        signal.start();
        await audio.resume();
        fixture.track = trackSource.stream.getAudioTracks()[0];
        fixture.sound = (length) => {
          tube.gain.setValueAtTime(.34, audio.currentTime);
          tube.gain.setValueAtTime(0, audio.currentTime + length);
        };
        return trackSource.stream;
      } });
    });
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./");
    await page.getByRole("button", { name: "Голосовой чат с WIND" }).tap();
    await expect.poll(() => page.evaluate(() => (window as any).windVoiceFixture.requested)).toBe(0);
    await chat(page).getByLabel("Код доступа к сервису").fill("wind-e2e-test-access-code-only");
    await chat(page).getByRole("button", { name: "Начать разговор" }).tap();
    const status = chat(page).getByRole("status");
    await expect(status).toContainText("Слушаю");
    const mute = chat(page).getByRole("button", { name: "Отключить микрофон" });
    await mute.tap();
    await expect(status).toContainText("Микрофон выключен");
    expect(await page.evaluate(() => (window as any).windVoiceFixture.track.enabled)).toBe(false);
    await mute.tap();
    await page.evaluate(() => (window as any).windVoiceFixture.sound(.55));
    await expect(chat(page).getByRole("log")).toContainText("Инфляция — рост общего уровня цен.");
    await expect(status).toContainText("Говорю");
    const figure = chat(page).locator(".wind-chat-figure .wind-illustration");
    await expect(figure).toHaveAttribute("data-emotion", "curious");
    await expect.poll(() => figure.evaluate((node: SVGSVGElement) => Number(node.style.getPropertyValue("--wind-voice")))).toBeGreaterThan(.1);
    await page.evaluate(() => (window as any).windVoiceFixture.sound(.55));
    await expect(status).toContainText("Слушаю", { timeout: 950 });
    await expect.poll(() => calls.filter((path) => path === "/voice/turn").length).toBe(2);
    await chat(page).getByRole("button", { name: "Отключить звуковой ответ" }).tap();
    await chat(page).getByRole("button", { name: "Завершить разговор" }).tap();
    await expect.poll(() => page.evaluate(() => (window as any).windVoiceFixture.track.readyState)).toBe("ended");
    await expect.poll(() => calls.filter((path) => path === "/voice/end").length).toBe(1);
    await chat(page).getByRole("button", { name: "Текст", exact: true }).click();
    await write(page, "Спасибо");
    await expect(chat(page).getByRole("log")).toContainText(/пожалуйста/i);
    expect(errors).toEqual([]);
  } finally { await context.close(); }
});
