import { expect, test, type Page } from "@playwright/test";

const route = (page: Page) => page.getByRole("region", { name: "Горный маршрут" });
const navigate = (page: Page, section: string) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: section, exact: true }).click();
const point = (page: Page, name: string) => route(page).getByRole("button", { name, exact: true });
const position = (page: Page) => route(page).evaluate((element) => element.scrollTop);

const foundation = "Основы финансовой грамотности";
const lesson = (page: Page) => page.locator(".dialog-sheet--task-screen[open]");
const openNext = (page: Page) => page.getByRole("button", { name: "Открыть тему", exact: true }).click();

async function practiceFoundation(page: Page, wrong = false) {
  const block = lesson(page);
  await block.getByRole("button", { name: "К практике" }).click();
  await block.getByRole("radio", { name: wrong ? "Покупку такого же чехла" : "Оплату хранилища" }).check();
  await block.getByRole("button", { name: "Проверить ответ" }).click();
  await block.getByRole("button", { name: "Следующее задание" }).click();
  await block.getByRole("textbox", { name: "Числовой ответ" }).fill("2 100");
}

async function finishFoundation(page: Page) {
  await lesson(page).getByRole("button", { name: "Проверить ответ" }).click();
  await lesson(page).getByRole("button", { name: "Посмотреть результат" }).click();
}

async function openLegacyHabits(page: Page) {
  await page.getByRole("button", { name: "Все задания", exact: true }).click();
  await page.getByRole("combobox", { name: "Направление" }).selectOption("habits");
  await page.getByRole("button", { name: "Открыть программу" }).click();
  return page.getByRole("dialog", { name: "Финансовые привычки", exact: true });
}

test("new browser profiles start empty and returning visitors keep their own progress and operations", async ({ page, browser }, info) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.clock.setFixedTime(new Date("2026-12-13T12:00:00Z"));
  await page.goto("./");
  await expect(page.locator(".header-xp")).toHaveText("0 XP");
  await expect(page.getByRole("region", { name: "Личные операции" })).toContainText("Операций пока нет");
  await page.reload();
  await expect(page.locator(".header-xp")).toHaveText("0 XP");
  await navigate(page, "Профиль");
  await expect(page.getByRole("region", { name: "Мой профиль" })).toContainText("Уровень 1");
  await expect(page.getByText("Первые шаги")).toHaveCount(0);
  await page.getByRole("combobox", { name: "Финансовая цель" }).selectOption("savings");
  await navigate(page, "WIND");

  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await page.getByRole("button", { name: "Написать WIND" }).click();
  await chat.getByRole("button", { name: "Что было сегодня?" }).click();
  await expect(chat.getByRole("log")).toContainText("За сегодня в твоём бюджете пока нет операций.");
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Добавить", exact: true }).click();
  const form = page.getByRole("dialog", { name: "Добавить операции" });
  await form.getByLabel("Сумма, ₽").fill("120");
  await form.getByLabel("Комментарий").fill("Личная покупка");
  await form.getByRole("button", { name: "Сохранить операции" }).click();
  await page.getByRole("button", { name: "Написать WIND" }).click();
  await chat.getByRole("button", { name: "Что было сегодня?" }).click();
  await expect(chat.getByRole("log")).toContainText(/расходов на 120\s₽/);
  await page.keyboard.press("Escape");

  await navigate(page, "Задания");
  await openNext(page);
  await practiceFoundation(page);
  await finishFoundation(page);
  await expect(lesson(page).locator(".task-total-xp")).toHaveText("29 XP");
  await page.reload();
  await expect(page.locator(".header-xp")).toHaveText("29 XP");
  await expect(page.getByRole("region", { name: "Личные операции" })).toContainText("Личная покупка");
  await navigate(page, "Профиль");
  await expect(page.getByText("Первые шаги")).toBeVisible();
  await expect(page.getByRole("combobox", { name: "Финансовая цель" })).toHaveValue("savings");
  await navigate(page, "Задания");
  await expect(point(page, foundation)).toHaveAttribute("data-step", "complete");

  const other = await browser.newContext({ baseURL: info.project.use.baseURL, reducedMotion: "reduce" });
  try {
    const visitor = await other.newPage();
    await visitor.addInitScript(() => localStorage.setItem("denc.app.christmasMode", "off"));
    await visitor.goto("./");
    await expect(visitor.locator(".header-xp")).toHaveText("0 XP");
    await expect(visitor.getByRole("region", { name: "Личные операции" })).toContainText("Операций пока нет");
    await navigate(visitor, "Профиль");
    await expect(visitor.getByRole("combobox", { name: "Финансовая цель" })).toHaveValue("");
    await navigate(visitor, "Задания");
    await expect(route(visitor).getByRole("button")).toHaveCount(1);
    await expect(point(visitor, foundation)).toHaveAttribute("data-step", "current");
  } finally { await other.close(); }
});

test("a short foundation lesson only unlocks the closest branches and continues to the chosen goal", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("combobox", { name: "Финансовая цель" }).selectOption("savings");
  await settings.getByRole("button", { name: "Закрыть", exact: true }).click();
  await navigate(page, "Задания");
  await expect(route(page).getByRole("button")).toHaveCount(1);
  await expect(point(page, foundation)).toHaveAttribute("aria-current", "step");
  await openNext(page);
  const article = lesson(page);
  await expect(article).toContainText("Короткая статья");
  await expect(article.locator(".adaptive-copy p")).toHaveCount(3);
  expect((await article.boundingBox())?.width).toBe(390);
  expect((await article.boundingBox())?.height).toBe(844);
  await practiceFoundation(page, true);
  await expect(lesson(page)).toContainText("Практика 2 из 2");
  await page.reload();
  await navigate(page, "Задания");
  await openNext(page);
  await expect(lesson(page).getByRole("textbox", { name: "Числовой ответ" })).toHaveValue("2 100");
  await finishFoundation(page);
  await expect(lesson(page).getByRole("region", { name: "Итог блока" })).toContainText("+22 XP");
  await expect(lesson(page).getByRole("list", { name: "Ответы и объяснения" })).toContainText("Есть ошибка");
  await expect(lesson(page).locator(".adaptive-next-step")).toContainText("Накопления");
  await lesson(page).getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(lesson(page)).toHaveAccessibleName("Накопления");
  await page.keyboard.press("Escape");
  await expect(route(page).getByRole("button")).toHaveCount(9);
  await expect(point(page, foundation)).toHaveAttribute("data-step", "complete");
  await expect(point(page, "Накопления")).toHaveAttribute("aria-current", "step");
  await expect(point(page, "Финансовая подушка")).toHaveCount(0);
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
  await expect(point(page, foundation)).toBeFocused();
  await expect(point(page, foundation)).toHaveAttribute("aria-current", "step");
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
    await point(page, foundation).tap();
    await expect(page.getByRole("dialog", { name: foundation })).toBeVisible();
  } finally { await context.close(); }
});

test("a retried lesson earns one durable reward and budget reactions keep their priority", async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  const program = await openLegacyHabits(page);
  await program.getByRole("button", { name: "Начать урок" }).click();
  const exercise = lesson(page);
  await exercise.getByRole("radio", { name: /450/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toContainText("Попробуй вычесть");
  await exercise.getByRole("radio", { name: /550/ }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.getByRole("status")).toContainText("+60 XP");
  await exercise.getByRole("button", { name: "Вернуться на маршрут" }).click();
  await expect(page.locator(".path-reward")).toContainText("+60 XP");

  await navigate(page, "Бюджет");
  await page.getByRole("button", { name: "Демо", exact: true }).click();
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
  await expect(page.locator(".profile-xp")).toHaveText("60 XP");
  await expect(page.getByText("Держу курс")).toBeVisible();
  await page.reload();
  await navigate(page, "Задания");
  await openLegacyHabits(page);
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
  await expect(page.locator(".profile-xp")).toHaveText("60 XP");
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
  await expect(point(page, foundation)).toHaveAttribute("data-step", "current");
  await expect(page.getByRole("button", { name: "Продолжить обучение" })).toBeEnabled();
  await expect(page.locator(".path-reward")).toHaveCount(0);
});

test("a profile from the previous release keeps its XP, budget view and operations", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    if (localStorage.getItem("denc.learning.progress")) return;
    localStorage.setItem("denc.learning.progress", JSON.stringify({ completed: ["budget-intro", "habits"] }));
    localStorage.setItem("denc.budget.view", JSON.stringify("personal"));
    localStorage.setItem("denc.ledger.entry.previous", JSON.stringify({
      id: "previous", kind: "income", cents: 85_000, date: "2026-12-10", category: "salary", description: "Мой прежний доход",
    }));
  });
  await page.goto("./");
  await expect(page.locator(".header-xp")).toHaveText("300 XP");
  await expect(page.getByRole("region", { name: "Личные операции" })).toContainText("Мой прежний доход");
  await navigate(page, "Задания");
  await openNext(page);
  await practiceFoundation(page);
  await finishFoundation(page);
  await expect(lesson(page).locator(".task-total-xp")).toHaveText("329 XP");
  await page.reload();
  await expect(page.locator(".header-xp")).toHaveText("329 XP");
  await expect(page.getByRole("region", { name: "Личные операции" })).toContainText("Мой прежний доход");
});

test("IndexedDB restores finished blocks and only a due review earns repeat XP", async ({ page }) => {
  const started = Date.UTC(2026, 11, 13, 12);
  await page.clock.install({ time: started });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  await openNext(page);
  await practiceFoundation(page);
  await finishFoundation(page);
  await expect(lesson(page).getByRole("region", { name: "Итог блока" })).toContainText("+29 XP");
  await page.keyboard.press("Escape");
  await point(page, foundation).click();
  await practiceFoundation(page);
  await finishFoundation(page);
  await expect(lesson(page).getByRole("region", { name: "Итог блока" })).toContainText("0 XP");
  await expect.poll(() => page.evaluate(() => new Promise<number>((resolve) => {
    const request = indexedDB.open("denc-learning", 1);
    request.onerror = () => resolve(0);
    request.onsuccess = () => {
      const db = request.result;
      const row = db.transaction("progress").objectStore("progress").get("local-profile");
      row.onsuccess = () => { resolve(row.result?.progress?.path?.history.length ?? 0); db.close(); };
    };
  }))).toBe(2);
  await page.evaluate(() => {
    localStorage.removeItem("denc.learning.progress");
    localStorage.removeItem("denc.learning.savedAt");
  });
  await page.clock.fastForward(2 * 86_400_000);
  await page.reload();
  await navigate(page, "Задания");
  await expect(page.getByRole("complementary").filter({ hasText: "Следующий шаг от WIND" })).toContainText("Пришло время повторить");
  await openNext(page);
  await practiceFoundation(page);
  await finishFoundation(page);
  await expect(lesson(page).getByRole("region", { name: "Итог блока" })).toContainText("+8 XP");
  await expect(lesson(page).locator(".task-total-xp")).toHaveText("37 XP");
});

test("WIND builds more practice after all fixed branches using verified offline templates", async ({ page }) => {
  const ids = [
    "start", "budget", "habits", "savings", "security", "banking", "credit", "investing", "taxes",
    "budget-plan", "budget-income", "budget-essentials", "budget-surprise", "budget-variable",
    "habits-impulse", "habits-discounts", "habits-adverts", "savings-reserve", "savings-goals", "savings-power",
    "security-messages", "security-recovery", "banking-accounts", "banking-deposits", "credit-cost", "credit-payments",
    "investing-risk", "investing-market", "taxes-base", "taxes-deduction", "budget-with-savings", "credit-with-savings",
  ];
  await page.addInitScript((blocks) => {
    if (localStorage.getItem("denc.learning.progress")) return;
    localStorage.setItem("denc.learning.goal", JSON.stringify("budget"));
    const now = Date.now();
    localStorage.setItem("denc.learning.progress", JSON.stringify({ completed: [], path: {
      generated: [], history: blocks.map((id) => ({ id, at: now, reviewAt: now + 86_400_000, streak: 1, answers: [true, true], earned: 0 })),
      sessions: {}, extraXP: 0, rewarded: [],
    } }));
  }, ids);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  await expect(route(page).locator('[data-trail-id="practice-1"]')).toHaveAttribute("aria-current", "step");
  await openNext(page);
  await lesson(page).getByRole("button", { name: "К практике" }).click();
  await lesson(page).getByRole("textbox", { name: "Числовой ответ" }).fill("10824");
  await lesson(page).getByRole("button", { name: "Проверить ответ" }).click();
  await expect(lesson(page).getByRole("status")).toContainText("Верно");
  await lesson(page).getByRole("button", { name: "Следующее задание" }).click();
  await lesson(page).getByRole("textbox", { name: "Твой ответ" }).fill("Сверю поступления и обязательные платежи по датам.");
  await lesson(page).getByRole("button", { name: "Сверить с примером" }).click();
  const criteria = await lesson(page).getByRole("checkbox").all();
  for (const criterion of criteria) await criterion.check();
  await lesson(page).getByRole("button", { name: "Записать самопроверку" }).click();
  await lesson(page).getByRole("button", { name: "Посмотреть результат" }).click();
  await expect(lesson(page).getByRole("region", { name: "Итог блока" })).toContainText("2 из 2 верно");
  await lesson(page).getByRole("button", { name: "Продолжить", exact: true }).click();
  await expect(lesson(page)).toContainText("Короткая статья");
  await expect.poll(() => page.evaluate(() => JSON.parse(localStorage.getItem("denc.learning.progress")!).path.generated
    .map((spec: { sequence: number }) => spec.sequence))).toEqual([1, 2]);
});

test("personal expense categories inform the route only after consent", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("denc.learning.progress")) return;
    const now = Date.now();
    localStorage.setItem("denc.learning.progress", JSON.stringify({ completed: [], path: {
      generated: [], history: [{ id: "start", at: now, reviewAt: now + 86_400_000, streak: 1, answers: [true, true], earned: 0 }],
      sessions: {}, extraXP: 0, rewarded: [],
    } }));
    for (const id of ["fixture-a", "fixture-b", "fixture-c"]) {
      localStorage.setItem("denc.ledger.entry." + id, JSON.stringify({
        id, kind: "expense", cents: 100_000, date: new Date().toISOString().slice(0, 10),
        category: "shopping", description: "Тестовая покупка",
      }));
    }
  });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await navigate(page, "Задания");
  await expect(point(page, "Личный бюджет")).toHaveAttribute("aria-current", "step");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("switch", { name: "Учитывать мои расходы в обучении" }).press("Space");
  await settings.getByRole("button", { name: "Закрыть", exact: true }).click();
  await expect(point(page, "Осознанные покупки")).toHaveAttribute("aria-current", "step");
  await expect(page.getByLabel("Подсказка WIND")).toContainText("структурой расходов");
});
