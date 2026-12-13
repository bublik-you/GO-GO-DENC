import { readFileSync } from "node:fs";
import { expect, test, type Locator, type Page } from "@playwright/test";
import type { Exercise } from "../src/wind-knowledge/types";

const nav = (page: Page, section: string) => page.getByRole("navigation", { name: "Основная навигация" })
  .getByRole("button", { name: section, exact: true });
const study = (page: Page) => page.getByRole("dialog", { name: "Обучение с WIND" });
const lesson = (page: Page, title: string) => page.getByRole("dialog", { name: title, exact: true });
const library = (page: Page) => page.getByRole("dialog", { name: "Библиотека WIND" });
const path = (page: Page) => page.getByRole("region", { name: "Горный маршрут" });
const exerciseData = (file: string): Exercise[] => JSON.parse(readFileSync(new URL(`../src/wind-knowledge/data/exercises/${file}.json`, import.meta.url), "utf8"));

async function startStudy(page: Page) {
  await nav(page, "Профиль").click();
  await page.getByRole("button", { name: "Обучение с WIND" }).click();
  return study(page);
}

async function chooseExercise(dialog: Locator, name: string) {
  await dialog.getByRole("button", { name: "Все задания", exact: true }).click();
  await dialog.getByRole("searchbox", { name: "Поиск заданий" }).fill(name);
  await dialog.getByRole("list", { name: "Доступные задания" }).getByRole("button").click();
  const screen = lesson(dialog.page(), name);
  await expect(screen.getByRole("heading", { name, exact: true })).toBeVisible();
  return screen;
}

test("WIND explains from local references, handles unknown questions and keeps difficulty separate", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const settings = page.getByRole("dialog", { name: "Настройки", exact: true });
  await settings.getByRole("button", { name: "Требовательный", exact: true }).click();
  await settings.getByRole("button", { name: "Закрыть" }).click();
  const dialog = await startStudy(page);
  await page.context().setOffline(true);
  await dialog.getByLabel("Сложность обучения").selectOption("5");
  await expect(dialog.getByLabel("Сложность обучения").locator("option")).toHaveCount(5);
  const question = dialog.getByRole("textbox", { name: "Вопрос о финансах" });
  await question.fill("Как инфляция влияет на накопления?");
  await question.press("Enter");
  await expect(dialog.getByRole("heading", { name: "Инфляция", exact: true })).toBeVisible();
  await expect(dialog).toContainText("1 080 ₽");
  await dialog.getByText("Откуда эта информация?", { exact: true }).click();
  await expect(dialog.getByRole("link", { name: "Как Банк России влияет на инфляцию" }))
    .toHaveAttribute("href", "https://www.cbr.ru/dkp/w_infl/");
  await dialog.getByRole("button", { name: "Покупательная способность", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Покупательная способность", exact: true })).toBeVisible();
  await expect(dialog).toContainText("2,8%");
  await question.fill("Почему у Сатурна кольца?");
  await question.press("Enter");
  await expect(dialog.getByRole("status")).toContainText("нет подтвержденного ответа");
  await expect(dialog.getByRole("heading", { name: "Покупательная способность" })).toHaveCount(0);
  await dialog.getByRole("button", { name: "Разобрать ситуацию", exact: true }).click();
  await dialog.getByRole("textbox", { name: "Учебная ситуация" }).fill("В магазине скидка, но завтра нужен проезд.");
  await dialog.getByRole("button", { name: "Разобрать варианты" }).click();
  await expect(dialog).toContainText("Для сравнения нужны сумма, срок");
  await dialog.getByRole("button", { name: "Финансовая дискуссия" }).click();
  await dialog.getByLabel("Условия ситуации").selectOption("1");
  await dialog.getByRole("button", { name: "Сравнить аргументы" }).click();
  await expect(dialog.getByRole("status")).toContainText("бесплатную пробу");
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
  await page.context().setOffline(false);
  await page.reload();
  await expect(page.locator(".wind-showcase")).toHaveAttribute("data-control-mode", "demanding");
  await startStudy(page);
  await expect(dialog.getByLabel("Сложность обучения")).toHaveValue("5");
});

test("all 250 tasks are available across eight programs at tablet size", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await nav(page, "Задания").click();
  await page.getByRole("button", { name: "Все задания", exact: true }).click();
  const dialog = page.getByRole("region", { name: "Каталог заданий" });
  await expect(dialog.getByText("Найдено 250 из 250")).toBeVisible();
  const counts = { budget: 35, habits: 40, savings: 30, banking: 25, credit: 30, investing: 40, taxes: 20, security: 30 };
  for (const [topic, count] of Object.entries(counts)) {
    await dialog.getByLabel("Направление").selectOption(topic);
    await expect(dialog.getByText(`Найдено ${count} из ${count}`, { exact: true })).toBeVisible();
    await expect(dialog.getByRole("list", { name: "Доступные задания" }).getByRole("button")).toHaveCount(6);
  }
  await dialog.getByRole("button", { name: "Дальше по списку" }).click();
  await expect(dialog.getByText("2 / 5", { exact: true })).toBeVisible();
  expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(true);
});

test("attempts explain mistakes, guide the next lesson and schedule review without duplicate XP", async ({ page }) => {
  await page.clock.install();
  await page.setViewportSize({ width: 360, height: 740 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const dialog = await startStudy(page);
  const exercise = await chooseExercise(dialog, "Цена экземпляра");
  const answer = exercise.getByRole("textbox", { name: "Числовой ответ" });
  const verify = exercise.getByRole("button", { name: "Проверить ответ" });
  const feedback = exercise.locator(".knowledge-feedback");
  const guide = exercise.locator(".task-lesson-guide .wind-illustration");
  await expect(verify).toBeDisabled();
  for (const input of ["7,7", "9"]) {
    await answer.fill(input);
    await verify.click();
    await expect(feedback).toContainText("Попробуй другой подход");
    await expect(guide).toHaveAttribute("data-emotion", "thinking");
    await expect(guide.locator("[data-effect]")).toHaveCount(0);
  }
  await exercise.getByRole("button", { name: "Закрыть" }).click();
  await dialog.getByRole("button", { name: "Объяснить", exact: true }).click();
  await dialog.getByRole("button", { name: "Научить", exact: true }).click();
  await expect(dialog).toContainText("Можно закрепить тему «Личный бюджет»");
  await expect(dialog.getByRole("button", { name: "Открыть тренировку по теме" })).toBeVisible();
  await chooseExercise(dialog, "Цена экземпляра");
  await answer.fill("7,80");
  await verify.click();
  await expect(feedback).toContainText("Верно · +10 XP");
  await expect(guide.locator("[data-effect]")).toHaveAttribute("data-effect", "sun");
  await expect(answer).toBeDisabled();
  await exercise.getByRole("button", { name: "Закрыть" }).click();
  await dialog.getByRole("button", { name: "Закрыть" }).click();
  await expect(page.locator(".profile-xp")).toHaveText("10 XP");
  await expect(page.getByRole("list", { name: "Навыки по темам" })).toContainText("Попыток 3");
  await page.reload();
  await startStudy(page);
  await dialog.getByRole("button", { name: "Повторение", exact: true }).click();
  await expect(dialog).toContainText("Пока нет заданий");
  await dialog.getByRole("button", { name: "Объяснить", exact: true }).click();
  await page.clock.fastForward(86_401_000);
  await dialog.getByRole("button", { name: "Повторение", exact: true }).click();
  await expect(dialog.getByRole("heading", { name: "Цена экземпляра" })).toBeVisible();
  await dialog.getByRole("button", { name: "Начать повторение" }).click();
  await answer.fill("7.8");
  await verify.click();
  await expect(feedback).toContainText("Повторение записано");
  await exercise.getByRole("button", { name: "Закрыть" }).click();
  await dialog.getByRole("button", { name: "Закрыть" }).click();
  await expect(page.locator(".profile-xp")).toHaveText("10 XP");
  await expect(page.getByRole("list", { name: "Навыки по темам" })).toContainText("Попыток 4");
});

test("the discount follow-up, sourced chat and book mentor lead into the curriculum", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await nav(page, "Бюджет").click();
  await page.getByRole("button", { name: "Демо", exact: true }).click();
  await nav(page, "WIND").click();
  await page.getByRole("button", { name: /Маркетплейс/ }).click();
  const details = page.getByRole("dialog", { name: "Маркетплейс" });
  await details.getByRole("button", { name: "Нет, купил спонтанно" }).click();
  await expect(details).toContainText("Была ли скидка одной из причин покупки?");
  await details.getByRole("button", { name: "Да, повлияла" }).click();
  await expect(details.getByRole("status")).toContainText("могла повлиять");
  await details.getByRole("button", { name: "Попробовать учебный разбор" }).click();
  await expect(lesson(page, "Зачеркнутая цена")).toBeVisible();
  await lesson(page, "Зачеркнутая цена").getByRole("button", { name: "Закрыть" }).click();
  await study(page).getByRole("button", { name: "Библиотека WIND" }).click();
  await library(page).getByRole("button", { name: "Книги и источники" }).click();
  await expect(library(page)).toContainText("Мысль из книги");
  await expect(library(page).locator(".library-animated-icon")).toHaveCSS("animation-name", "none");
  await library(page).getByText("Книги из задания", { exact: true }).click();
  await expect(library(page).getByText(/Файл не приложен/)).toHaveCount(4);
  await library(page).getByText("Проверенные материалы · 24", { exact: true }).click();
  await expect(library(page).getByRole("link")).toHaveCount(25);
  await library(page).getByRole("button", { name: "Разобрать на примере" }).click();
  await expect(study(page).getByRole("heading", { name: "Спрос", exact: false })).toBeVisible();
  await study(page).getByRole("button", { name: "Закрыть" }).click();
  await page.getByRole("button", { name: "Нажать на WIND" }).click();
  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await chat.getByRole("textbox", { name: "Сообщение WIND" }).fill("Почему деньги со временем могут терять покупательную способность?");
  await chat.getByRole("button", { name: "Отправить сообщение" }).click();
  await expect(chat.getByRole("log")).toContainText("Покупательная способность показывает");
  await chat.getByRole("button", { name: "Разобрать тему" }).click();
  await expect(study(page).getByRole("heading", { name: "Покупательная способность" })).toBeVisible();
});

test("dialogue checks a reason and the eight-step scenario supports changing decisions", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const dialog = await startStudy(page);
  const exercise = await chooseExercise(dialog, "Общий обед");
  const verify = exercise.getByRole("button", { name: "Проверить ответ" });
  await exercise.getByRole("radio", { name: "Записать полное списание и отдельно ожидаемые возвраты" }).check();
  await expect(verify).toBeDisabled();
  await exercise.getByRole("radio", { name: /Возврат всегда считается новым расходом/ }).check();
  await verify.click();
  await expect(exercise.locator(".knowledge-feedback")).toContainText("Попробуй другой подход");
  await exercise.getByRole("radio", { name: /До зачисления этой суммой нельзя закрыть/ }).check();
  await verify.click();
  await expect(exercise.locator(".knowledge-feedback")).toContainText("Верно");
  await exercise.getByRole("button", { name: "Закрыть" }).click();
  const story = await chooseExercise(dialog, "Первый самостоятельный месяц");
  for (let i = 0; i < 8; i++) await story.locator(".story-actions button").first().click();
  const balance = story.getByRole("textbox", { name: "Итоговый свободный остаток" });
  await expect(balance).toBeVisible();
  await story.getByRole("button", { name: "Вернуться на шаг" }).click();
  await expect(balance).toHaveCount(0);
  await story.locator(".story-actions button").first().click();
  await balance.fill("3 200");
  await story.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(story.locator(".knowledge-feedback")).toContainText("Верно");
  await expect(story.locator("[data-emotion='celebrate']")).toBeVisible();
});

test("the route exchange applies virtual trades, quarterly events and inflation and restores the portfolio", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() => {
    if (!localStorage.getItem("denc.learning.progress")) localStorage.setItem("denc.learning.progress", JSON.stringify({ completed: ["savings-target"] }));
  });
  await page.goto("./");
  async function openExchange() {
    await nav(page, "Задания").click();
    await page.getByRole("button", { name: "Все задания", exact: true }).click();
    await page.getByRole("combobox", { name: "Направление" }).selectOption({ label: "Инвестиции" });
    await page.getByRole("button", { name: "Открыть программу" }).click();
    await page.getByRole("button", { name: "Открыть учебную биржу" }).click();
    return page.getByRole("region", { name: "Учебная биржа", exact: true });
  }
  const exchange = await openExchange();
  const asset = exchange.getByLabel("Учебный актив");
  await expect(asset.locator("option")).toHaveCount(6);
  await exchange.getByRole("spinbutton", { name: "Количество" }).fill("2");
  await exchange.getByRole("button", { name: "Купить виртуально" }).click();
  await expect(exchange).toContainText("В портфеле 2");
  await expect(exchange).toContainText("Крупнейшая доля 100%");
  await asset.selectOption("trail");
  await exchange.getByRole("spinbutton", { name: "Количество" }).fill("1");
  await exchange.getByRole("button", { name: "Купить виртуально" }).click();
  await asset.selectOption("bond");
  await exchange.getByRole("button", { name: "Купить виртуально" }).click();
  await exchange.getByRole("button", { name: "Следующий квартал" }).click();
  await expect(exchange).toContainText("Дороже топливо");
  await expect(exchange).toContainText("Изменение цен 2%");
  await expect(exchange).toContainText("Выплаты 8");
  await exchange.getByText("Распределение активов", { exact: true }).click();
  await expect(exchange.getByRole("meter")).toHaveCount(3);
  await page.reload();
  await openExchange();
  await expect(exchange).toContainText("Дороже топливо");
  await expect(exchange).toContainText("В портфеле 2");
  await expect(exchange).toContainText("Отраслей 2");
  await exchange.getByRole("button", { name: "Продать виртуально" }).click();
  await expect(exchange).toContainText("В портфеле 1");
});

test("market controls update outcomes and the short quiz draws from practiced concepts", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const dialog = await startStudy(page);
  const investment = exerciseData("investing").find(({ id }) => id === "investing-demand-shift")!;
  const exercise = await chooseExercise(dialog, investment.title);
  const market = exercise.getByRole("region", { name: "Виртуальный рынок" });
  await expect(market).toContainText("Продано 54");
  await market.getByRole("slider", { name: /Изменение спроса/ }).press("End");
  await expect(market.getByRole("meter", { name: "Спрос", exact: true })).toHaveAttribute("value", "124");
  await expect(market).toContainText("Продано 54");
  await market.getByRole("slider", { name: /Затраты на единицу/ }).press("End");
  await expect(market).toContainText("Продано 8");
  if (investment.activity.kind !== "market") throw new Error("Expected a market exercise");
  await exercise.getByRole("radio", { name: investment.activity.options[investment.activity.correct], exact: true }).check();
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await expect(exercise.locator(".knowledge-feedback")).toContainText("Верно");
  await exercise.getByRole("button", { name: "Закрыть" }).click();
  await dialog.getByRole("button", { name: "Проверить знания", exact: true }).click();
  await dialog.getByLabel("Сложность обучения").selectOption("5");
  await dialog.getByRole("button", { name: "Начать проверку" }).click();
  const quizScreen = page.locator(".dialog-sheet--task-screen");
  await expect(quizScreen).toContainText("Задание 1 из 3");
  const items = ["budget", "habits", "banking", "savings", "credit", "investing", "taxes", "security", "interactive"].flatMap(exerciseData);
  const title = await quizScreen.getByRole("heading", { level: 2 }).innerText();
  const quiz = items.find((item) => item.title === title)!;
  expect(quiz.concepts.some((id) => investment.concepts.includes(id))).toBe(true);
});

test("finishing a program returns to the route and saves the achievement", async ({ page }) => {
  const completed = [...exerciseData("banking"), ...exerciseData("interactive").filter(({ topic }) => topic === "banking")]
    .map(({ id }) => id).filter((id) => id !== "banking-transfer-net");
  await page.addInitScript((done) => {
    if (!localStorage.getItem("denc.learning.progress")) localStorage.setItem("denc.learning.progress", JSON.stringify({ completed: done }));
  }, completed);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  const dialog = await startStudy(page);
  const exercise = await chooseExercise(dialog, "Чистый перевод");
  await exercise.getByRole("textbox", { name: "Числовой ответ" }).fill("2462,5");
  await exercise.getByRole("button", { name: "Проверить ответ" }).click();
  await exercise.getByRole("button", { name: "Вернуться на маршрут" }).click();
  await expect(path(page).getByRole("button", { name: "Банковские продукты", exact: true })).toHaveAttribute("data-step", "complete");
  await expect(page.locator(".path-reward")).toContainText("Банковские продукты");
  await nav(page, "Профиль").click();
  await expect(page.getByText("Выполнены все задания темы")).toBeVisible();
  await page.reload();
  await nav(page, "Задания").click();
  await expect(path(page).getByRole("button", { name: "Банковские продукты", exact: true })).toHaveAttribute("data-step", "complete");
});
