import { expect, test, type Page } from "@playwright/test";

const navigate = (page: Page, section: string) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: section, exact: true }).click();

const titles = { "Покупки": "Финансовые привычки", "Бюджет": "Основы личного бюджета", "Накопления": "Накопления", "Кредиты": "Кредиты и долги" };
async function openTopic(page: Page, name: keyof typeof titles) {
  await navigate(page, "Задания");
  const catalog = page.getByRole("button", { name: "Все задания", exact: true });
  if (await catalog.getAttribute("aria-pressed") !== "true") await catalog.click();
  await page.getByRole("combobox", { name: "Направление" }).selectOption({ label: name });
  await page.getByRole("button", { name: "Открыть программу" }).click();
  return page.getByRole("dialog", { name: titles[name], exact: true });
}

test("theme cards fit in a single column on a phone and tablet", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const module = await openTopic(page, "Покупки");
  const list = module.getByRole("list", { name: "Доступные задания" });
  for (const [width, height] of [[390, 844], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    const first = await list.getByRole("listitem").nth(0).boundingBox();
    const second = await list.getByRole("listitem").nth(1).boundingBox();
    expect(second!.y).toBeGreaterThan(first!.y);
    await expect(list.locator(".wind-illustration")).toHaveCount(0);
  }
  await module.getByRole("searchbox", { name: "Поиск заданий" }).fill("Зачёркнутая цена");
  const card = module.locator(".task-card").filter({ hasText: "Зачеркнутая цена" });
  await expect(card).toBeVisible();
  await expect(card.locator(".task-topic-icon")).toBeVisible();
  await expect(card.getByRole("button", { name: /Начать.*Зачеркнутая цена/ })).toBeVisible();
  expect(await module.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
  await card.screenshot({ path: info.outputPath("theme-card.png"), animations: "disabled" });
});

test("a scenario continues from its saved stage and pays XP only for the first completion", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const title = "Первый самостоятельный месяц";
  const module = await openTopic(page, "Бюджет");
  const search = module.getByRole("searchbox", { name: "Поиск заданий" });
  await search.fill(title);
  const card = module.locator(".task-card").filter({ hasText: title });
  await expect(card).toHaveAttribute("data-task-status", "available");
  await expect(card.getByRole("progressbar", { name: "Этапы задания" })).toHaveAttribute("aria-valuenow", "0");
  await card.getByRole("button", { name: /Начать/ }).click();
  const lesson = page.getByRole("dialog", { name: title, exact: true });
  const stage = lesson.getByRole("progressbar", { name: "Этапы упражнения" });
  await expect(lesson).toBeVisible();
  expect((await lesson.boundingBox())?.width).toBe(390);
  expect((await lesson.boundingBox())?.height).toBe(844);
  for (let i = 0; i < 2; i++) await lesson.locator(".story-actions button").first().click();
  await expect(stage).toHaveAttribute("aria-valuenow", "2");
  await page.keyboard.press("Escape");
  await expect(search).toHaveValue(title);
  await expect(card).toHaveAttribute("data-task-status", "in-progress");
  await expect(card).toContainText("2 из 9 этапов");
  await card.scrollIntoViewIfNeeded();
  await card.screenshot({ path: info.outputPath("scenario-in-progress.png"), animations: "disabled" });
  await page.reload();
  await openTopic(page, "Бюджет");
  await module.getByRole("button", { name: "В процессе", exact: true }).click();
  await expect(module.locator(".task-card")).toHaveCount(1);
  await card.getByRole("button", { name: /Продолжить/ }).click();
  await expect(stage).toHaveAttribute("aria-valuenow", "2");

  async function finishFrom(step: number) {
    for (let i = step; i < 8; i++) await lesson.locator(".story-actions button").first().click();
    await lesson.getByRole("textbox", { name: "Итоговый свободный остаток" }).fill("3 200");
    await lesson.getByRole("button", { name: "Проверить ответ" }).evaluate((button: HTMLButtonElement) => {
      button.click();
      button.click();
    });
    await expect(stage).toHaveAttribute("aria-valuenow", "9");
  }

  await finishFrom(2);
  const total = lesson.locator(".task-total-xp");
  const awarded = await total.innerText();
  expect(Number(awarded.match(/\d+/)?.[0])).toBeGreaterThan(240);
  await expect(lesson.locator(".knowledge-feedback")).toContainText(/Верно · \+\d+ XP/);
  await lesson.getByRole("button", { name: "Закрыть" }).click();
  await expect(module.getByRole("button", { name: "В процессе", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(module.getByText("По этому фильтру заданий нет.")).toBeVisible();
  await module.getByRole("button", { name: "Пройденные", exact: true }).click();
  await expect(card).toHaveAttribute("data-task-status", "complete");
  await card.getByRole("button", { name: /Повторить/ }).click();
  await expect(stage).toHaveAttribute("aria-valuenow", "0");
  await finishFrom(0);
  await expect(total).toHaveText(awarded);
  await expect(lesson.locator(".knowledge-feedback")).toContainText("Повторение записано");
  expect(await page.evaluate(() => {
    const saved = JSON.parse(localStorage.getItem("denc.learning.progress")!);
    return saved.training.results["budget-story-month"].attempts;
  })).toBe(2);
  await lesson.getByRole("button", { name: "Вернуться на маршрут" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("quick card taps open one lesson and restore focus on close", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 744 });
  await page.goto("./");
  const module = await openTopic(page, "Покупки");
  const lastCard = module.getByRole("list", { name: "Доступные задания" }).locator(".task-card").last();
  await lastCard.scrollIntoViewIfNeeded();
  await lastCard.getByRole("button").evaluate((button: HTMLButtonElement) => {
    button.focus();
    button.click();
    button.click();
  });
  await expect(page.locator(".dialog-sheet--task-screen[open]")).toHaveCount(1);
  await expect(page.locator("dialog[aria-hidden=true]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(lastCard).not.toHaveAttribute("data-opening");
  await expect(lastCard.getByRole("button")).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(lastCard).toHaveCSS("animation-name", "none");
});

test("the desktop module uses two columns and explains a locked trail branch", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const module = await openTopic(page, "Накопления");
  const list = module.getByRole("list", { name: "Доступные задания" });
  await expect(list).toBeVisible();
  const first = await list.getByRole("listitem").nth(0).boundingBox();
  const second = await list.getByRole("listitem").nth(1).boundingBox();
  expect(second!.y).toBe(first!.y);
  expect(second!.x).toBeGreaterThan(first!.x);
  await page.keyboard.press("Escape");
  const locked = await openTopic(page, "Кредиты");
  await expect(locked).toContainText("после первого задания");
  await locked.getByRole("button", { name: "К предыдущей теме" }).click();
  await expect(page.getByRole("dialog", { name: "Банковские продукты" })).toBeVisible();
});

test("touch can launch from the card body and earned XP animates to the real total", async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL,
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./");
    const module = await openTopic(page, "Покупки");
    await module.getByRole("searchbox", { name: "Поиск заданий" }).fill("Зачеркнутая цена");
    const heading = module.getByRole("heading", { name: "Зачеркнутая цена", exact: true });
    await heading.scrollIntoViewIfNeeded();
    const box = (await heading.boundingBox())!;
    await page.touchscreen.tap(box.x + box.width * .45, box.y + box.height * .5);
    const lesson = page.getByRole("dialog", { name: "Зачеркнутая цена", exact: true });
    await expect(lesson.locator(".task-total-xp")).toHaveText("240 XP");
    await lesson.getByRole("radio", { name: /Сравнить цену похожих наушников/ }).check();
    await lesson.getByRole("button", { name: "Проверить ответ" }).tap();
    await expect(lesson.locator(".task-total-xp")).toHaveText("250 XP");
    await expect.poll(() => lesson.locator(".task-xp-flight").evaluate((element) => element.getAnimations().length)).toBe(1);
    await expect(lesson.locator(".knowledge-feedback")).toContainText("Верно · +10 XP");
    await lesson.getByRole("button", { name: "Вернуться на маршрут" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
