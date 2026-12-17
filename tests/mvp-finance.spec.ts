import { expect, test, type Page } from "@playwright/test";
import { financeHint, type FinancePlan } from "../src/wind/data/financePlan";
import { parseLedgerAmount, type LedgerEntry } from "../src/wind/data/ledger";

const openFinance = async (page: Page) => {
  await page.goto("./");
  await page.getByRole("navigation", {name: "Основная навигация"}).getByRole("button", {name: "Финансы", exact: true}).click();
};

test("a named virtual wallet, spending limit and savings goal survive reload without changing the ledger balance", async ({ page }) => {
  await page.setViewportSize({width: 320, height: 730});
  await openFinance(page);
  const dialog = page.getByRole("dialog");
  const save = dialog.getByRole("button", {name: "Сохранить", exact: true});
  await page.getByRole("button", { name: "Создать кошелёк" }).click();
  await dialog.getByLabel("Название").fill("Кошелёк для путешествий");
  await save.click();
  const wallet = page.getByRole("combobox", {name: "Кошелёк", exact: true});
  const id = await wallet.inputValue();
  expect(id).toHaveLength(32);
  await page.getByRole("button", {name:"Добавить операции", exact:true}).click();
  await expect(dialog.getByRole("combobox", {name:"Кошелёк",exact:true})).toHaveValue(id);
  await dialog.getByLabel("Сумма, ₽").fill("950,15");
  await dialog.getByLabel("Дата", {exact:true}).fill("2026-04-04");
  await dialog.getByLabel("Комментарий").fill("Подарки");
  await dialog.getByLabel("Покупка вне плана").check();
  await dialog.getByRole("button", {name: "Добавить доход"}).click();
  const second = dialog.getByRole("group", {name:"Операция 2"});
  await second.getByLabel("Сумма, ₽").fill("3000");
  await second.getByLabel("Дата", {exact:true}).fill("2026-03-15");
  await second.getByRole("combobox", {name:"Кошелёк",exact:true}).selectOption("main");
  await dialog.getByRole("button", {name:"Сохранить операции"}).click();
  const balance = page.getByRole("region", {name:"Личный бюджет"});
  const history = page.getByRole("region", {name:"Личные операции"});
  await expect(balance).toContainText("−950,15 ₽");
  await expect(history).toContainText("Вне плана");
  await balance.getByRole("button", {name:/Бюджет на месяц/}).click();
  await dialog.getByLabel("Месяц").fill("2026-04");
  await dialog.getByLabel("Лимит расходов, ₽").fill("900,10");
  await save.click();
  await expect(balance).toContainText("Сверх лимита 50,05 ₽");
  await page.getByRole("button", {name:"Новая цель"}).click();
  await dialog.getByLabel("Название").fill("Билеты");
  await dialog.getByLabel("Сумма цели, ₽").fill("18000");
  await dialog.getByLabel("Уже накоплено, ₽").fill("5000");
  await save.click();
  await expect(balance).toContainText("−950,15 ₽");
  await openFinance(page);
  await expect(balance).toContainText("+2 049,85 ₽");
  await expect(page.getByRole("progressbar", {name:/Билеты/})).toHaveAttribute("value", "500000");
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth",320);
  await page.getByRole("button", {name:"Сравнить месяцы"}).click();
  await expect(dialog).toContainText("−3 950,15 ₽");
  await dialog.getByRole("button", {name:"Закрыть"}).click();
  await wallet.selectOption(id);
  await page.getByRole("button", {name:"Изменить кошелёк"}).click();
  await expect(dialog.getByRole("button", {name:"Удалить кошелёк"})).toHaveCount(0);
  await dialog.getByRole("button", {name:"Закрыть"}).click();
  await page.getByRole("button", {name:"Анализ WIND"}).click();
  await expect(dialog.getByLabel("Кошелёк для анализа")).toHaveValue(id);
  await dialog.getByRole("button", {name:"Получить анализ"}).click();
  await expect(dialog.getByRole("region", {name:"Итоги за период"})).toContainText("Операций 1");
});

test("personalization requires enough records and only returns educational topics", () => {
  const plan:FinancePlan = {wallets:[], goals:[], limits:{}};
  const today = new Date(2026, 8, 24);
  const rows = ["2026-09-10", "2026-09-12", "2026-09-19"].map((date, i):LedgerEntry => ({
    id: String(i), date, kind:"expense", category:"shopping", cents:42000, unplanned:true, description:"Билет",
  }));
  expect(parseLedgerAmount("1 200,19")).toBe(120019);
  expect(parseLedgerAmount("-20")).toBeUndefined();
  expect(financeHint(rows.slice(0, 2), plan, today)).toBeUndefined();
  expect(financeHint(rows, plan, today)?.topic).toBe("habits");
  expect(financeHint(rows, {...plan,limits:{"2026-09":100000}}, today)?.topic).toBe("budget");
  expect(JSON.stringify(financeHint(rows, plan, today))).not.toMatch(/Билет|42000/);
});
