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

test("the budget saves several incomes and expenses together, then edits and removes individual entries", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("./");
  await budgetButton(page).click();

  const add = page.getByRole("button", { name: "Добавить операции", exact: true });
  await add.click();
  const form = page.getByRole("dialog", { name: "Добавить операции" });
  const row = (index: number) => form.getByRole("group", { name: "Операция " + index, exact: true });
  const save = form.getByRole("button", { name: "Сохранить операции" });
  await enterOperation(row(1), { kind: "Доход", amount: "8 000", date: "2026-11-18", category: "Работа", label: "Подработка" });
  await form.getByRole("button", { name: "Добавить расход", exact: true }).click();
  await expect(row(2).getByRole("button", { name: "Расход", exact: true })).toHaveAttribute("aria-pressed", "true");
  await save.click();
  await expect(row(2).getByRole("alert")).toContainText("Введи сумму больше нуля");
  await expect(row(2).getByLabel("Сумма, ₽")).toBeFocused();
  expect(await page.evaluate(() => Object.keys(localStorage).filter((key) => key.startsWith("denc.ledger.")))).toEqual([]);
  await enterOperation(row(2), { kind: "Расход", amount: "2 345,67", date: "2026-12-01", category: "Продукты", label: "Закупка на неделю" });
  await form.getByRole("button", { name: "Добавить доход", exact: true }).click();
  await expect(row(3).getByRole("button", { name: "Доход", exact: true })).toHaveAttribute("aria-pressed", "true");
  await enterOperation(row(3), { kind: "Доход", amount: "1 500", date: "2026-11-20", category: "Другие доходы", label: "Премия" });
  await form.getByRole("button", { name: "Добавить расход", exact: true }).click();
  await enterOperation(row(4), { kind: "Расход", amount: "500", date: "2026-12-02", category: "Транспорт", label: "Метро" });
  await save.click();
  await expect(page.getByRole("button", { name: "Мои операции", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+6 654,33 ₽");
  await expect(page.getByRole("progressbar", { name: "Продукты, доля расходов" })).toHaveAttribute("aria-valuetext", "82%");
  const history = page.getByRole("region", { name: "Личные операции" });
  await expect(history.getByRole("listitem")).toHaveCount(4);
  await page.getByRole("combobox", { name: "Период", exact: true }).selectOption("2026-12");
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("−2 845,67 ₽");
  await expect(history.getByRole("listitem")).toHaveCount(2);

  await page.reload();
  await budgetButton(page).click();
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+6 654,33 ₽");
  await expect(history.getByRole("listitem")).toHaveCount(4);
  await history.getByRole("button", { name: /Закупка на неделю/ }).click();
  const edit = page.getByRole("dialog", { name: "Редактировать операцию" });
  await edit.getByLabel("Сумма, ₽").fill("2000,01");
  const secondTab = await page.context().newPage();
  await secondTab.goto("./");
  await budgetButton(secondTab).click();
  await secondTab.getByRole("region", { name: "Личные операции" }).getByRole("button", { name: /Метро/ }).click();
  const secondEdit = secondTab.getByRole("dialog", { name: "Редактировать операцию" });
  await secondEdit.getByLabel("Комментарий").fill("Метро и автобус");
  await Promise.all([
    edit.getByRole("button", { name: "Сохранить изменения" }).click(),
    secondEdit.getByRole("button", { name: "Сохранить изменения" }).click(),
  ]);
  await expect(history.getByRole("button", { name: /Метро и автобус/ })).toBeVisible();
  await expect(secondTab.getByRole("region", { name: "Личный бюджет" })).toContainText("+6 999,99 ₽");
  await secondTab.close();
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+6 999,99 ₽");

  await history.getByRole("button", { name: /Закупка на неделю/ }).click();
  await edit.getByRole("button", { name: "Удалить операцию" }).click();
  await edit.getByRole("button", { name: "Оставить" }).click();
  await expect(edit.getByLabel("Сумма, ₽")).toHaveValue("2000,01");
  await edit.getByRole("button", { name: "Удалить операцию" }).click();
  await edit.getByRole("button", { name: "Удалить", exact: true }).click();
  await expect(history.getByText("Закупка на неделю")).toHaveCount(0);
  await expect(history.getByRole("listitem")).toHaveCount(3);
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+9 000 ₽");
  await page.getByRole("button", { name: "Демо", exact: true }).click();
  await expect(page.getByRole("region", { name: "Доступный бюджет" })).toBeVisible();
  await page.getByRole("button", { name: "Мои операции", exact: true }).click();
  await page.getByRole("button", { name: "Анализ WIND", exact: true }).click();
  const analysis = page.getByRole("dialog", { name: "Анализ WIND" });
  await expect(analysis.getByRole("button", { name: "Мои операции" })).toHaveAttribute("aria-pressed", "true");
  await analysis.getByRole("button", { name: "Получить анализ" }).click();
  await expect(analysis.getByRole("region", { name: "Итоги за период" })).toContainText("По внесённым операциям осталось 9 000 ₽");
});

test("previously saved individual operations remain editable", async ({ page }) => {
  await page.goto("./");
  await page.evaluate(() => {
    localStorage.setItem("denc.ledger.entry.previous", JSON.stringify({
      id: "previous", kind: "income", cents: 80_000, date: "2026-11-18", category: "salary", description: "Прежняя запись",
    }));
  });
  await page.reload();
  await budgetButton(page).click();
  await page.getByRole("button", { name: "Мои операции", exact: true }).click();
  const history = page.getByRole("region", { name: "Личные операции" });
  await history.getByRole("button", { name: /Прежняя запись/ }).click();
  const editor = page.getByRole("dialog", { name: "Редактировать операцию" });
  await editor.getByLabel("Сумма, ₽").fill("900,50");
  await editor.getByRole("button", { name: "Сохранить изменения" }).click();
  await expect(page.getByRole("region", { name: "Личный бюджет" })).toContainText("+900,50 ₽");
  await expect(history.getByRole("listitem")).toHaveCount(1);
});

test("WIND analyzes multiple manually entered incomes and expenses in one step at 320px", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 720 });
  await page.goto("./");
  await page.getByRole("button", { name: "Написать WIND" }).click();
  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await chat.getByRole("button", { name: "Анализ WIND", exact: true }).click();
  const analysis = page.getByRole("dialog", { name: "Анализ WIND" });
  const row = (index: number) => analysis.getByRole("group", { name: "Операция " + index, exact: true });
  const analyze = analysis.getByRole("button", { name: "Получить анализ" });
  await expect(analyze).toBeDisabled();
  await enterOperation(row(1), { kind: "Доход", amount: "1000,25", date: "2026-11-18", category: "Подработка", label: "Оплата заказа" });
  await analysis.getByRole("button", { name: "Добавить расход", exact: true }).click();
  await enterOperation(row(2), { kind: "Расход", amount: "250,25", date: "2026-11-19", category: "Покупки", label: "Книга" });
  await analysis.getByRole("button", { name: "Добавить доход", exact: true }).click();
  await enterOperation(row(3), { kind: "Доход", amount: "500", date: "2026-12-01", category: "Подарки", label: "Подарок" });
  await analysis.getByRole("button", { name: "Добавить расход", exact: true }).click();
  await enterOperation(row(4), { kind: "Расход", amount: "100", date: "2026-12-02", category: "Кафе и рестораны", label: "Обед" });
  await analysis.getByRole("button", { name: "Добавить расход", exact: true }).click();
  await row(5).getByRole("button", { name: "Убрать строку 5" }).click();
  await analysis.getByRole("button", { name: "Из файла", exact: true }).click();
  await analysis.getByRole("button", { name: "Вручную", exact: true }).click();
  await expect(row(4).getByLabel("Сумма, ₽")).toHaveValue("100");
  const period = analysis.getByRole("combobox", { name: "Период" });
  await period.selectOption("2026-11");
  await analyze.click();
  const report = analysis.getByRole("region", { name: "Итоги за период" });
  await expect(report).toContainText("По внесённым операциям осталось 750 ₽");
  await period.selectOption("");
  await expect(report).toHaveCount(0);
  await analyze.click();
  await expect(report).toContainText("Операций 4");
  await expect(report).toContainText("По внесённым операциям осталось 1 150 ₽");
  await expect(analysis.getByRole("button", { name: "Закрыть" })).toBeInViewport({ ratio: 1 });
  const skip = report.getByRole("region", { name: "Пропустить расход" });
  await expect(skip).toContainText("+1 400,25 ₽");
  const replace = report.getByRole("region", { name: "Выбрать другую цену" });
  await replace.getByLabel("Цена альтернативы, ₽").fill("175");
  await expect(replace).toContainText("+1 225,25 ₽");
  await expect(replace).toContainText("+75,25 ₽");
  await replace.getByLabel("Цена альтернативы, ₽").fill("300");
  await expect(replace).toContainText("−49,75 ₽");
  const category = report.getByRole("region", { name: "Снизить расходы по категории" });
  await category.getByRole("slider").press("End");
  await expect(category).toContainText("+250,25 ₽");
  const downturn = report.getByRole("region", { name: "Получить меньше дохода" });
  await downturn.getByRole("slider").press("End");
  await expect(downturn).toContainText("−350,25 ₽");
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
