import { expect, test, type Page } from "@playwright/test";

const map = (page: Page) => page.getByRole("region", { name: "Карта финансового города" });
const navigate = (page: Page, section: string) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: section, exact: true }).click();
const building = (page: Page, name: string) => map(page).getByRole("button", { name: new RegExp(`^${name},`) });
const zoom = async (page: Page) => Number(await map(page).getAttribute("data-zoom"));
const view = (page: Page) => map(page).evaluate(({ dataset: { centerX, centerY, zoom } }) => ({ centerX, centerY, zoom }));

async function openExercise(page: Page) {
  await building(page, "Магазин финансовых привычек").click();
  const store = page.getByRole("dialog", { name: "Магазин финансовых привычек" });
  await expect(store).toContainText("60 XP");
  await store.getByRole("button", { name: "Начать урок" }).click();
  return page.getByRole("dialog", { name: "Финансовые привычки" });
}

test("all ten city locations open their own cards and restore the view on close", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  await expect(map(page).getByRole("button")).toHaveCount(10);
  await page.getByRole("button", { name: "Общий вид" }).click();
  const original = await view(page);
  const locations = [
    ["Дом бюджета", "Демо-урок отмечен пройденным"],
    ["Магазин финансовых привычек", "60 XP"],
    ["Дом накоплений", "Программа"],
    ["Банк", "Программа"],
    ["Кредитный центр", "Программа"],
    ["Биржа WIND", "Демо-график цены"],
    ["Налоговая служба", "Программа"],
    ["Центр финансовой безопасности", "Программа"],
    ["Бонусный киоск", "В разработке"],
    ["Аллея достижений", "Первые шаги"],
  ];
  for (const [name, detail] of locations) {
    await building(page, name).click();
    const card = page.getByRole("dialog", { name, exact: true });
    await expect(card).toContainText(detail);
    await expect.poll(() => zoom(page)).toBeGreaterThan(1);
    if (!name.startsWith("Бонусный") && !name.startsWith("Аллея")) {
      await expect(card.getByRole("region", { name: "Программа здания" })).toBeVisible();
    }
    if (name === "Биржа WIND") {
      await expect(card.getByRole("img", { name: /вымышленной акции/ })).toBeVisible();
      await expect(card.getByRole("button", { name: "Открыть учебную биржу" })).toBeVisible();
    }
    await page.keyboard.press("Escape");
    await expect(card).not.toBeVisible();
    await expect.poll(() => view(page)).toEqual(original);
  }
  await expect(page.locator(".city-tree-crown").first()).toHaveCSS("animation-name", "none");
  await expect(page.locator(".city-guide .wind-lift")).toHaveCSS("animation-name", "none");
});

test("mouse, wheel, keyboard and quick building changes preserve the city camera", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.goto("./");
  await navigate(page, "Задания");
  await page.getByRole("button", { name: "Общий вид" }).click();
  const area = (await map(page).boundingBox())!;
  const point = { x: area.x + area.width * .58, y: area.y + area.height * .5 };
  const scroll = await page.evaluate(() => scrollY);
  await page.mouse.move(point.x, point.y);
  await page.mouse.wheel(0, -290);
  await expect.poll(() => zoom(page)).toBeGreaterThan(1.2);
  expect(await page.evaluate(() => scrollY)).toBe(scroll);

  const previous = await view(page);
  await page.mouse.down();
  await page.mouse.move(point.x + 90, point.y + 55, { steps: 9 });
  await page.mouse.up();
  await expect.poll(() => view(page)).not.toEqual(previous);
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await map(page).focus();
  const beforeKeyboard = await view(page);
  await page.keyboard.press("ArrowRight");
  await expect.poll(() => view(page)).not.toEqual(beforeKeyboard);
  const current = await view(page);
  await navigate(page, "Бюджет");
  await navigate(page, "Задания");
  await expect.poll(() => view(page)).toEqual(current);
  await page.reload();
  await navigate(page, "Задания");
  await expect.poll(() => view(page)).toEqual(current);

  await page.getByRole("button", { name: "Найти доступное задание" }).click();
  await expect(building(page, "Магазин финансовых привычек")).toBeInViewport();
  await building(page, "Магазин финансовых привычек").click();
  await expect(page.locator(".city-guide")).toHaveAttribute("data-walking", "true");
  await expect(page.getByRole("dialog", { name: "Магазин финансовых привычек" })).toBeVisible();
  await page.keyboard.press("Escape");
  for (const name of ["Дом накоплений", "Дом бюджета"]) {
    await page.getByRole("button", { name: "Общий вид" }).click();
    await building(page, name).click();
    await page.keyboard.press("Escape");
    await expect(page.getByRole("dialog")).toHaveCount(0);
  }
  // A canceled approach has no deferred card to reopen.
  await expect(page.getByRole("button", { name: "Общий вид" })).toBeEnabled();
  expect(errors).toEqual([]);
});

test("Android-sized touch pan and pinch work in portrait and landscape", async ({ browser }, testInfo) => {
  const context = await browser.newContext({
    baseURL: testInfo.project.use.baseURL,
    viewport: { width: 768, height: 1024 },
    hasTouch: true, isMobile: true, deviceScaleFactor: 1, reducedMotion: "reduce",
  });
  try {
    const page = await context.newPage();
    await page.goto("./");
    await navigate(page, "Задания");
    const cdp = await context.newCDPSession(page);
    const send = (type: "touchStart" | "touchMove" | "touchEnd", touchPoints: { x: number; y: number; id: number }[]) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    for (const [width, height] of [[768, 1024], [1024, 768]]) {
      await page.setViewportSize({ width, height });
      await page.getByRole("button", { name: "Общий вид" }).tap();
      const area = (await map(page).boundingBox())!;
      const x = area.x + area.width * .52;
      const y = area.y + area.height * .52;
      const scroll = await page.evaluate(() => scrollY);
      const fingers = (gap: number) => [{ x: x - gap, y, id: 1 }, { x: x + gap, y, id: 2 }];
      await send("touchStart", fingers(45));
      await send("touchMove", fingers(68));
      await send("touchMove", fingers(88));
      await send("touchEnd", []);
      await expect.poll(() => zoom(page)).toBeGreaterThan(1.4);

      const previous = await view(page);
      await send("touchStart", [{ x, y, id: 3 }]);
      await send("touchMove", [{ x: x - 64, y: y + 22, id: 3 }]);
      await send("touchMove", [{ x: x - 95, y: y + 36, id: 3 }]);
      await send("touchEnd", []);
      await expect.poll(() => view(page)).not.toEqual(previous);
      expect(await page.evaluate(() => scrollY)).toBe(scroll);
      await expect(page.getByRole("dialog")).toHaveCount(0);
    }
  } finally {
    await context.close();
  }
});

test("a lesson can be retried and earns one lasting upgrade before WIND processes the priority queue", async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  const habits = building(page, "Магазин финансовых привычек");
  await expect(habits).toHaveAttribute("data-stage", "1");
  const exercise = await openExercise(page);
  await exercise.getByRole("radio", { name: /450/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toContainText("Попробуй вычесть");
  await exercise.getByRole("radio", { name: /550/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toContainText("+60 XP");
  await exercise.getByRole("button", { name: "Вернуться в город" }).click();
  await expect(habits).toHaveAttribute("data-stage", "3");
  await expect(page.locator(".city-guide [data-effect='sun']")).toBeVisible();
  await page.getByRole("button", { name: "Пропустить анимацию" }).click();
  await expect(page.locator(".city-guide [data-effect]")).toHaveCount(0);
  await expect(habits).toHaveAttribute("data-status", "complete");

  await navigate(page, "Бюджет");
  await expect(page.getByLabel("Предупреждение WIND о бюджете")).toContainText("200");
  await navigate(page, "WIND");
  const face = page.locator(".wind-stage .wind-illustration");
  await expect(face).toHaveAttribute("data-emotion", "concerned");
  await expect(face.locator("[data-effect]")).toHaveAttribute("data-effect", "alert");
  await expect(page.locator(".speech-category")).toHaveText("Подписки");
  await page.clock.fastForward(4500);
  await expect(face).toHaveAttribute("data-emotion", "celebrate");
  await expect(face.locator("[data-effect]")).toHaveAttribute("data-effect", "sun");
  await page.clock.fastForward(4500);
  await expect(face).toHaveAttribute("data-emotion", "calm");
  await expect(face.locator("[data-effect]")).toHaveCount(0);

  await navigate(page, "Профиль");
  await expect(page.locator(".profile-xp")).toHaveText("300 XP");
  await expect(page.getByText("Держу курс")).toBeVisible();
  await page.reload();
  await navigate(page, "Задания");
  await expect(habits).toHaveAttribute("data-stage", "3");
  await expect(page.getByRole("button", { name: "Пропустить анимацию" })).toHaveCount(0);
  await habits.click();
  await page.getByRole("button", { name: "Пройденные", exact: true }).click();
  await page.getByRole("button", { name: "Повторить Финансовые привычки" }).click();
  await exercise.getByText("Посмотреть решение", { exact: true }).click();
  await expect(exercise).toContainText("1 500 ₽ − 950 ₽ = 550 ₽");
  await exercise.getByRole("radio", { name: /550/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toHaveText(/Задание пройдено.*550/);
  await expect(exercise.getByText("+60 XP")).toHaveCount(0);
  await exercise.getByRole("button", { name: "Вернуться в город" }).click();
  await navigate(page, "Профиль");
  await expect(page.locator(".profile-xp")).toHaveText("300 XP");
});

test("the old character and finished lesson migrate without a duplicate reward", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    localStorage.setItem("denc.lessons.habits", "true");
    localStorage.setItem("denc.wind.mood", JSON.stringify("strict"));
  });
  await page.goto("./");
  await expect(page.getByRole("button", { name: "Максимальный контроль" })).toHaveAttribute("aria-pressed", "true");
  await navigate(page, "Профиль");
  await expect(page.locator(".profile-xp")).toHaveText("300 XP");
  await expect(page.getByText("Держу курс")).toBeVisible();
  await navigate(page, "Задания");
  await expect(building(page, "Магазин финансовых привычек")).toHaveAttribute("data-stage", "3");
  await expect(page.getByRole("button", { name: "Найти доступное задание" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Пропустить анимацию" })).toHaveCount(0);
});
