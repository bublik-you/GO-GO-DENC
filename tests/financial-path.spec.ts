import { expect, test, type Page } from "@playwright/test";

const route = (page: Page) => page.getByRole("region", { name: "Горный маршрут" });
const navigate = (page: Page, section: string) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: section, exact: true }).click();
const point = (page: Page, name: string) => route(page).getByRole("button", { name, exact: true });
const position = (page: Page) => route(page).evaluate((element) => element.scrollTop);

async function openExercise(page: Page) {
  await point(page, "Покупки").click();
  const program = page.getByRole("dialog", { name: "Финансовые привычки", exact: true });
  await expect(program).toContainText("60 XP");
  await program.getByRole("button", { name: "Начать урок" }).click();
  return page.getByRole("dialog", { name: "Финансовые привычки", exact: true });
}

test("all ten points open the corresponding lessons, programs or milestones", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  await expect(route(page).getByRole("button")).toHaveCount(10);
  const items = [
    ["Основы", "Обучение с WIND", "Бюджет показывает"],
    ["Бюджет", "Основы личного бюджета", "Прогресс программы"],
    ["Покупки", "Финансовые привычки", "60 XP"],
    ["Накопления", "Накопления", "Прогресс программы"],
    ["Карты и счета", "Банковские продукты", "Прогресс программы"],
    ["Кредиты", "Кредиты и долги", "после первого задания"],
    ["Инвестиции", "Инвестиционная грамотность", "после первого задания"],
    ["Налоги", "Налоги", "Прогресс программы"],
    ["Защита", "Финансовая безопасность", "Прогресс программы"],
    ["Достижения", "Достижения", "Первые шаги"],
  ];
  for (const [label, title, detail] of items) {
    await point(page, label).click();
    const card = page.getByRole("dialog", { name: title, exact: true });
    if (detail === "Прогресс программы") await expect(card.getByRole("progressbar", { name: detail })).toBeVisible();
    else await expect(card).toContainText(detail);
    const openedAt = await position(page);
    await page.keyboard.press("Escape");
    await expect(card).not.toBeVisible();
    await expect.poll(() => position(page)).toBe(openedAt);
    await expect(point(page, label)).toBeFocused();
  }
  await expect(page.locator(".trail-clouds")).toHaveCSS("animation-name", "none");
});

test("wheel, keyboard, catalog and navigation keep the route position", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  const area = (await route(page).boundingBox())!;
  const before = await position(page);
  await page.mouse.move(area.x + area.width * .55, area.y + area.height * .45);
  await page.mouse.wheel(0, -235);
  await expect.poll(() => position(page)).toBeLessThan(before);
  await route(page).focus();
  await page.keyboard.press("Home");
  await expect.poll(() => position(page)).toBe(0);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Продолжить обучение" }).click();
  await expect(point(page, "Покупки")).toBeFocused();
  await expect(point(page, "Покупки")).toHaveAttribute("aria-current", "step");
  const current = await position(page);
  expect(current).toBeGreaterThan(0);
  await page.getByRole("button", { name: "Все задания", exact: true }).click();
  await page.getByRole("button", { name: "Маршрут", exact: false }).click();
  await expect.poll(() => position(page)).toBe(current);
  await navigate(page, "Бюджет");
  await navigate(page, "Задания");
  await expect.poll(() => position(page)).toBe(current);
  await page.reload();
  await navigate(page, "Задания");
  await expect.poll(() => position(page)).toBe(current);
  expect(errors).toEqual([]);
});

test("Android tablet touch scrolls vertically in portrait and landscape without opening a lesson", async ({ browser }, info) => {
  const context = await browser.newContext({
    baseURL: info.project.use.baseURL, viewport: { width: 768, height: 1024 },
    hasTouch: true, isMobile: true, deviceScaleFactor: 1, reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto("./");
    await navigate(page, "Задания");
    const cdp = await context.newCDPSession(page);
    for (const [width, height] of [[768, 1024], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await route(page).evaluate((element) => { element.scrollTop = 0; });
      const area = (await route(page).boundingBox())!;
      const x = area.x + area.width * .45, y = area.y + area.height * .65;
      await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x, y }] });
      for (const distance of [25, 65, 110, 150]) {
        await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x, y: y - distance }] });
      }
      await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
      await expect.poll(() => position(page)).toBeGreaterThan(40);
      expect(await route(page).evaluate((element) => element.scrollWidth)).toBeLessThanOrEqual(area.width + 1);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
    await point(page, "Бюджет").tap();
    await expect(page.getByRole("dialog", { name: "Основы личного бюджета" })).toBeVisible();
  } finally { await context.close(); }
});

test("a retried lesson earns one durable reward and budget reactions keep their priority", async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  const habits = point(page, "Покупки");
  await expect(habits).toHaveAttribute("data-step", "current");
  const exercise = await openExercise(page);
  const original = await position(page);
  await exercise.getByRole("radio", { name: /450/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toContainText("Попробуй вычесть");
  await exercise.getByRole("radio", { name: /550/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toContainText("+60 XP");
  await exercise.getByRole("button", { name: "Вернуться на маршрут" }).click();
  await expect(habits).toHaveAttribute("data-step", "complete");
  await expect(page.locator(".path-reward")).toContainText("+60 XP");
  await expect.poll(() => position(page)).toBe(original);

  await navigate(page, "Бюджет");
  await expect(page.getByLabel("Предупреждение WIND о бюджете")).toContainText("200");
  await navigate(page, "WIND");
  const face = page.locator(".wind-stage .wind-illustration");
  await expect(face).toHaveAttribute("data-emotion", "concerned");
  await expect(face).toHaveAttribute("data-gesture", "point");
  await expect(page.locator(".speech-category")).toHaveText("Подписки");
  await page.clock.fastForward(5600);
  await expect(face).toHaveAttribute("data-emotion", "happy");
  await expect(face.locator("[data-effect]")).toHaveAttribute("data-effect", "sun");
  await page.clock.fastForward(5600);
  await expect(face).toHaveAttribute("data-emotion", "calm");

  await navigate(page, "Профиль");
  await expect(page.locator(".profile-xp")).toHaveText("300 XP");
  await expect(page.getByText("Держу курс")).toBeVisible();
  await page.reload();
  await navigate(page, "Задания");
  await expect(habits).toHaveAttribute("data-step", "complete");
  await habits.click();
  await page.getByRole("button", { name: "Пройденные", exact: true }).click();
  await page.getByRole("button", { name: "Повторить Финансовые привычки" }).click();
  await exercise.getByText("Посмотреть решение", { exact: true }).click();
  await expect(exercise).toContainText("1 500 ₽ − 950 ₽ = 550 ₽");
  await exercise.getByRole("radio", { name: /550/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toHaveText(/Задание пройдено.*550/);
  await expect(exercise.getByText("+60 XP")).toHaveCount(0);
  await exercise.getByRole("button", { name: "Вернуться на маршрут" }).click();
  await navigate(page, "Профиль");
  await expect(page.locator(".profile-xp")).toHaveText("300 XP");
});

test("legacy control settings and completed lessons are retained on the new route", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("denc.lessons.habits", "true");
    localStorage.setItem("denc.wind.mood", JSON.stringify("strict"));
  });
  await page.goto("./");
  await expect(page.locator(".wind-showcase")).toHaveAttribute("data-control-mode", "maximum");
  await navigate(page, "Профиль");
  await expect(page.locator(".profile-xp")).toHaveText("300 XP");
  await expect(page.getByText("Держу курс")).toBeVisible();
  await navigate(page, "Задания");
  await expect(point(page, "Покупки")).toHaveAttribute("data-step", "complete");
  await expect(page.getByRole("button", { name: "Продолжить обучение" })).toBeEnabled();
  await expect(page.locator(".path-reward")).toHaveCount(0);
});
