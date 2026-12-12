import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";

const budgetButton = (page: Page) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: "Бюджет", exact: true });

async function enterOperation(form: Locator, entry: {
  kind: "Доход" | "Расход"; amount: string; date: string; category: string; label: string;
}) {
  await form.getByRole("button", { name: entry.kind, exact: true }).click();
  await form.getByLabel("Сумма, ₽", { exact: true }).fill(entry.amount);
  await form.getByLabel("Дата", { exact: true }).fill(entry.date);
  await form.getByRole("combobox", { name: "Категория", exact: true }).selectOption({ label: entry.category });
  await form.getByLabel("Комментарий").fill(entry.label);
}

test("personal operations update the budget, survive reload, and can be edited and removed", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await budgetButton(page).click();

  const add = page.getByRole("button", { name: "Добавить операцию" });
  await add.click();
  const form = page.getByRole("dialog", { name: "Добавить операцию" });
  await form.getByRole("button", { name: "Сохранить операцию" }).click();
  await expect(form.getByRole("alert")).toContainText("Введи сумму больше нуля");
  await enterOperation(form, { kind: "Доход", amount: "8 000", date: "2026-11-18", category: "Работа", label: "Подработка" });
  await form.getByRole("button", { name: "Сохранить операцию" }).click();
  await expect(page.getByRole("button", { name: "Мои операции", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+8 000 ₽");

  await add.click();
  await enterOperation(form, { kind: "Расход", amount: "2 345,67", date: "2026-12-01", category: "Продукты", label: "Закупка на неделю" });
  await form.getByRole("button", { name: "Сохранить операцию" }).click();
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+5 654,33 ₽");
  await expect(page.getByRole("progressbar", { name: "Продукты, доля расходов" })).toHaveAttribute("aria-valuetext", "100%");
  await page.getByRole("combobox", { name: "Период", exact: true }).selectOption("2026-12");
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("−2 345,67 ₽");
  await expect(page.getByRole("region", { name: "Личные операции" }).getByText("Подработка")).toHaveCount(0);

  await page.reload();
  await budgetButton(page).click();
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+5 654,33 ₽");
  const history = page.getByRole("region", { name: "Личные операции" });
  await history.getByRole("button", { name: /Закупка на неделю/ }).click();
  const edit = page.getByRole("dialog", { name: "Редактировать операцию" });
  await edit.getByLabel("Сумма, ₽").fill("2000,01");
  await edit.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+5 999,99 ₽");

  await history.getByRole("button", { name: /Закупка на неделю/ }).click();
  await edit.getByRole("button", { name: "Удалить операцию" }).click();
  await edit.getByRole("button", { name: "Оставить" }).click();
  await expect(edit.getByLabel("Сумма, ₽")).toHaveValue("2000,01");
  await edit.getByRole("button", { name: "Удалить операцию" }).click();
  await edit.getByRole("button", { name: "Удалить", exact: true }).click();
  await expect(history.getByText("Закупка на неделю")).toHaveCount(0);
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+8 000 ₽");
  await page.getByRole("button", { name: "Демо", exact: true }).click();
  await expect(page.getByRole("region", { name: "Доступный бюджет" })).toBeVisible();
  await page.getByRole("button", { name: "Мои операции", exact: true }).click();
  await page.getByRole("button", { name: "Анализ WIND", exact: true }).click();
  const analysis = page.getByRole("dialog", { name: "Анализ WIND" });
  await expect(analysis.getByRole("button", { name: "Мои операции" })).toHaveAttribute("aria-pressed", "true");
  await analysis.getByRole("button", { name: "Получить анализ" }).click();
  await expect(analysis.getByRole("region", { name: "Итоги за период" })).toContainText("По внесённым операциям осталось 8 000 ₽");
});

test("WIND compares alternative decisions using temporary manual data at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page.getByRole("button", { name: "Написать WIND" }).click();
  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await chat.getByRole("button", { name: "Анализ WIND", exact: true }).click();
  const analysis = page.getByRole("dialog", { name: "Анализ WIND" });
  await expect(analysis.getByRole("button", { name: "Получить анализ" })).toBeDisabled();
  await enterOperation(analysis, { kind: "Доход", amount: "1000,25", date: "2026-11-18", category: "Подработка", label: "Оплата заказа" });
  await analysis.getByRole("button", { name: "Добавить в анализ" }).click();
  await enterOperation(analysis, { kind: "Расход", amount: "250,25", date: "2026-11-19", category: "Покупки", label: "Книга" });
  await analysis.getByRole("button", { name: "Добавить в анализ" }).click();
  await analysis.getByRole("button", { name: "Получить анализ" }).click();
  const report = analysis.getByRole("region", { name: "Итоги за период" });
  await expect(report).toContainText("По внесённым операциям осталось 750 ₽");
  await expect(analysis.getByRole("button", { name: "Закрыть" })).toBeInViewport({ ratio: 1 });
  const skip = report.getByRole("region", { name: "Пропустить расход" });
  await expect(skip).toContainText("+1 000,25 ₽");
  const replace = report.getByRole("region", { name: "Выбрать другую цену" });
  await replace.getByLabel("Цена альтернативы, ₽").fill("175");
  await expect(replace).toContainText("+825,25 ₽");
  await expect(replace).toContainText("+75,25 ₽");
  await replace.getByLabel("Цена альтернативы, ₽").fill("300");
  await expect(replace).toContainText("−49,75 ₽");
  const category = report.getByRole("region", { name: "Снизить расходы по категории" });
  await category.getByRole("slider").press("End");
  await expect(category).toContainText("+250,25 ₽");
  const downturn = report.getByRole("region", { name: "Получить меньше дохода" });
  await downturn.getByRole("slider").press("End");
  await expect(downturn).toContainText("−250,25 ₽");
  await expect(analysis.getByRole("button", { name: "Закрыть" })).toBeInViewport({ ratio: 1 });
  expect(await analysis.evaluate((node) => node.scrollWidth)).toBeLessThanOrEqual(await analysis.evaluate((node) => node.clientWidth) + 1);
  await analysis.getByRole("button", { name: "Закрыть" }).click();
  await expect(chat).toBeVisible();
  await expect(chat.getByRole("button", { name: "Анализ WIND" })).toBeFocused();
  await chat.getByRole("button", { name: "Закрыть" }).click();
  await budgetButton(page).click();
  await page.getByRole("button", { name: "Мои операции", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Операций пока нет" })).toBeVisible();
});

test("CSV import reports skipped rows and clears out a previous report on replacement", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Анализ WIND", exact: true }).click();
  const analysis = page.getByRole("dialog", { name: "Анализ WIND" });
  await analysis.getByRole("button", { name: "Из файла", exact: true }).click();
  const input = analysis.getByLabel("Выбрать выписку или таблицу");
  const csv = [
    "\uFEFFДата операции;Сумма;Категория;Описание;Валюта;Статус",
    "18.11.2026;10000;Работа;Подработка;RUB;OK",
    '19.11.2026;-1200,50;Супермаркеты;"Магазин; продукты\nна неделю";RUB;OK',
    "31.11.2026;-200;Кафе;Ошибочная дата;RUB;OK",
    "20.11.2026;-300;Покупки;Другая валюта;EUR;OK",
    "20.11.2026;-1000;Перевод между счетами;Внутренний;RUB;OK",
    "20.11.2026;-500;Кафе;Ожидает;RUB;Pending",
  ].join("\r\n");
  await input.setInputFiles({ name: "операции.csv", mimeType: "text/csv", buffer: Buffer.from(csv) });
  await expect(analysis.getByRole("status")).toContainText("Распознано операций 2. Пропущено строк 4.");
  await analysis.getByText("Причины пропуска строк").click();
  await expect(analysis.getByText("Строка 5. Не удалось прочитать дату.")).toBeVisible();
  await expect(analysis.getByText("Строка 6. Поддерживаются только суммы в рублях.")).toBeVisible();
  await analysis.getByRole("button", { name: "Получить анализ" }).click();
  await expect(analysis.getByRole("region", { name: "Итоги за период" })).toContainText("+8 799,50 ₽");
  await input.setInputFiles({ name: "broken.csv", mimeType: "text/csv", buffer: Buffer.from("нет заголовков") });
  await expect(analysis.getByRole("alert")).toContainText("Добавь заголовки");
  await expect(analysis.getByRole("button", { name: "Получить анализ" })).toBeDisabled();
  await expect(analysis.getByRole("region", { name: "Итоги за период" })).toHaveCount(0);
});

test("XLSX uses the ruble settlement amount and can switch between sheets", async ({ page }) => {
  await page.goto("./");
  await page.getByRole("button", { name: "Анализ WIND", exact: true }).click();
  const analysis = page.getByRole("dialog", { name: "Анализ WIND" });
  await analysis.getByRole("button", { name: "Из файла", exact: true }).click();
  await analysis.getByLabel("Выбрать выписку или таблицу").setInputFiles(fileURLToPath(new URL("./fixtures/wind-ruble-statement.xlsx", import.meta.url)));
  await expect(analysis.getByRole("status")).toContainText("Распознано операций 2. Пропущено строк 0.");
  await analysis.getByRole("button", { name: "Получить анализ" }).click();
  const report = analysis.getByRole("region", { name: "Итоги за период" });
  await expect(report).toContainText("+5 489,75 ₽");
  await expect(report).toContainText("нояб. 2026");
  await analysis.getByRole("combobox", { name: "Лист для анализа" }).selectOption({ label: "Подработка" });
  await expect(report).toHaveCount(0);
  await analysis.getByRole("button", { name: "Получить анализ" }).click();
  await expect(report).toContainText("+5 779,50 ₽");
});
