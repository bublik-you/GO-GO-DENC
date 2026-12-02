import { expect, test, type Page } from "@playwright/test";

const navigate = (page: Page, section: string) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: section, exact: true }).click();

async function openBuilding(page: Page, name: string) {
  await navigate(page, "Задания");
  await page.getByRole("button", { name: "Общий вид" }).click();
  await page.getByRole("region", { name: "Карта финансового города" })
    .getByRole("button", { name: new RegExp(`^${name},`) }).click();
  return page.getByRole("dialog", { name, exact: true });
}

test("the neon WIND card is readable on a phone and tablet", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const building = await openBuilding(page, "Магазин финансовых привычек");
  await building.getByRole("searchbox", { name: "Поиск заданий" }).fill("Зачёркнутая цена");
  const card = building.locator(".task-card").filter({ hasText: "Зачеркнутая цена" });
  for (const [width, height] of [[390, 844], [768, 1024]]) {
    await page.setViewportSize({ width, height });
    await expect(card).toBeVisible();
    await card.scrollIntoViewIfNeeded();
    await expect(card.locator(".wind-illustration")).toBeVisible();
    await expect(card.getByRole("button", { name: /Начать.*Зачеркнутая цена/ })).toBeVisible();
    expect(await building.evaluate((node) => node.scrollWidth - node.clientWidth)).toBeLessThanOrEqual(1);
    await card.screenshot({ path: info.outputPath(`card-${width}.png`), animations: "disabled" });
  }
});

test("a scenario continues from its saved stage and pays XP only for the first completion", async ({ page }, info) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  const title = "Первый самостоятельный месяц";
  const module = await openBuilding(page, "Дом бюджета");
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
  await openBuilding(page, "Дом бюджета");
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
  await lesson.getByRole("button", { name: "Вернуться в город" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  expect(await page.evaluate(() => document.body.style.overflow)).toBe("");
});

test("mascot motion pauses outside the view and quick taps open one lesson", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 744 });
  await page.goto("./");
  const building = await openBuilding(page, "Магазин финансовых привычек");
  const list = building.getByRole("list", { name: "Доступные задания" });
  const lastCard = list.locator(".task-card").last();
  const pose = lastCard.locator(".wind-illustration");
  await expect(lastCard).toHaveAttribute("data-in-view", "false");
  await expect(pose).toHaveCSS("animation-play-state", "paused");
  await lastCard.scrollIntoViewIfNeeded();
  await expect(lastCard).toHaveAttribute("data-in-view", "true");
  await expect(pose).toHaveCSS("animation-name", "task-float");
  await expect(pose).toHaveCSS("animation-play-state", "running");

  await lastCard.getByRole("button").evaluate((button: HTMLButtonElement) => {
    button.focus();
    button.click();
    button.click();
  });
  await expect(page.locator(".task-card[data-opening]")).toHaveCount(1);
  await expect(page.locator(".dialog-sheet--task-screen[open]")).toHaveCount(1);
  await expect(page.locator("dialog[aria-hidden=true]")).toHaveCount(1);
  await page.keyboard.press("Escape");
  await expect(lastCard).not.toHaveAttribute("data-opening");
  await expect(lastCard.getByRole("button")).toBeFocused();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await expect(pose).toHaveCSS("animation-name", "none");
});

test("the desktop module uses two columns and the bonus kiosk stays locked", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const module = await openBuilding(page, "Дом накоплений");
  const list = module.getByRole("list", { name: "Доступные задания" });
  await expect(list).toBeVisible();
  const first = await list.getByRole("listitem").nth(0).boundingBox();
  const second = await list.getByRole("listitem").nth(1).boundingBox();
  expect(second!.y).toBe(first!.y);
  expect(second!.x).toBeGreaterThan(first!.x);
  await page.keyboard.press("Escape");
  const bonus = await openBuilding(page, "Бонусный киоск");
  await expect(bonus.locator("[data-task-status=locked]")).toContainText("Недоступно");
  await expect(bonus.locator(".task-card").getByRole("button")).toHaveCount(0);
});

test("touch can launch from the card body and earned XP animates to the real total", async ({ browser }, info) => {
  const context = await browser.newContext({ baseURL: info.project.use.baseURL,
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 1 });
  try {
    const page = await context.newPage();
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    await page.goto("./");
    const module = await openBuilding(page, "Магазин финансовых привычек");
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
    await lesson.getByRole("button", { name: "Вернуться в город" }).tap();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    expect(errors).toEqual([]);
  } finally {
    await context.close();
  }
});
