import { expect, test, type Page } from "@playwright/test";

const tasks = (page: Page) => page.getByRole("navigation", { name: "Основная навигация" }).getByRole("button", { name: "Задания", exact: true });
const selectCatalog = async (page: Page) => {
  await tasks(page).click();
  await page.getByRole("button", { name: "Все задания", exact: true }).click();
  return page.getByRole("region", { name: "Каталог заданий" });
};
const selectArticleTasks = async (page: Page) => {
  const catalog = await selectCatalog(page);
  await page.getByRole("button", { name: "По статьям «Финкульта»" }).click();
  await expect(catalog.getByText("Найдено 4 из 4")).toBeVisible();
  return catalog;
};

test("the imported library filters articles and category links and leads to the relevant curriculum", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await tasks(page).click();
  await page.getByRole("button", { name: "Библиотека WIND", exact: true }).click();
  const library = page.getByRole("dialog", { name: "Библиотека WIND" });
  const catalog = library.getByRole("region", { name: "Финкульт" });
  await expect(catalog.getByRole("status")).toHaveText("Найдено 363 из 363");
  await catalog.getByRole("button", { name: "Дальше", exact: true }).click();
  await expect(catalog).toContainText("2 / 41");
  await catalog.getByRole("button", { name: "Подборки", exact: true }).click();
  await expect(catalog.getByRole("status")).toHaveText("Найдено 58 из 58");
  await catalog.getByRole("searchbox", { name: "Поиск материалов" }).fill("фишинг");
  await expect(catalog.getByRole("link", { name: "Фишинг", exact: true })).toHaveAttribute("href", "https://fincult.info/articles/fishing/");
  await catalog.getByRole("button", { name: "Статьи", exact: true }).click();
  await catalog.getByRole("combobox", { name: "Тема материалов" }).selectOption("security");
  await expect(catalog.getByRole("link", { name: /Фишинг.*как от него защититься/ }))
    .toHaveAttribute("href", "https://fincult.info/article/fishing-chto-eto-takoe-i-kak-ot-nego-zashchititsya/");
  await catalog.getByRole("button", { name: "Задания · Финансовая безопасность" }).first().click();
  const tutor = page.getByRole("dialog", { name: "Обучение с WIND" });
  await expect(tutor.getByLabel("Направление")).toHaveValue("security");
  await expect(tutor.getByText("Найдено 30 из 30")).toBeVisible();
});

test("an article exercise uses its original link and retains its draft and one XP award offline", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  let catalog = await selectArticleTasks(page);
  let launch = catalog.getByRole("button", { name: "Начать Семь взносов до цели" });
  await launch.click();
  const lesson = page.getByRole("dialog", { name: "Семь взносов до цели" });
  await page.context().setOffline(true);
  await lesson.getByText("По теме на «Финкульте»", { exact: true }).click();
  await expect(lesson.getByRole("link", { name: /Мой первый финансовый план/ }))
    .toHaveAttribute("href", "https://fincult.info/article/moy-pervyy-finansovyy-plan-kak-podrostku-nakopit-na-mechtu/");
  const answer = lesson.getByRole("radio", { name: "600 ₽", exact: true });
  await answer.check();
  await lesson.getByRole("button", { name: /вернуться назад/i }).click();
  launch = catalog.getByRole("button", { name: "Продолжить Семь взносов до цели" });
  await launch.click();
  await expect(answer).toBeChecked();
  await lesson.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(lesson.getByRole("status")).toContainText("Верно · +7 XP");
  await expect(lesson.locator(".task-total-xp")).toHaveText("247 XP");
  await lesson.getByRole("button", { name: "К списку заданий" }).click();
  await page.context().setOffline(false);
  await page.reload();
  catalog = await selectArticleTasks(page);
  await catalog.getByRole("button", { name: "Повторить Семь взносов до цели" }).click();
  await answer.check();
  await lesson.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(lesson.getByRole("status")).toContainText("Повторение записано");
  await expect(lesson.locator(".task-total-xp")).toHaveText("247 XP");
});
