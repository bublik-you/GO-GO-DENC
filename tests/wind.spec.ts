import { expect, test, type Page } from "@playwright/test";

const viewports = [
  { width: 320, height: 740 },
  { width: 360, height: 740 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 430, height: 932 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1440, height: 900 },
];

const nav = (page: Page) => page.getByRole("navigation", { name: "Основная навигация" });
const settings = (page: Page) => page.getByRole("dialog", { name: "Настройки", exact: true });
async function chooseMode(page: Page, name: string) {
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const choice = settings(page).getByRole("button", { name, exact: true });
  await choice.click();
  await expect(choice).toHaveAttribute("aria-pressed", "true");
  await settings(page).getByRole("button", { name: "Закрыть" }).click();
}
const visit = async (page: Page, section: string) => {
  const item = nav(page).getByRole("button", { name: section, exact: true });
  await item.click();
  await expect(item).toHaveAttribute("aria-current", "page");
};

async function openDemoHome(page: Page) {
  await visit(page, "Бюджет");
  await page.getByRole("button", { name: "Демо", exact: true }).click();
  await visit(page, "WIND");
  await page.getByRole("button", { name: "Скрыть сообщение" }).click();
}

for (const viewport of viewports) {
  test(`WIND and all sections fit at ${viewport.width}px`, async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("console", (message) => { if (message.type() === "error") errors.push(message.text()); });
    await page.setViewportSize(viewport);
    await page.goto("./");
    await expect(page.getByRole("heading", { name: "WIND." })).toBeVisible();
    await expect(page.getByRole("heading", { name: "Мои операции" })).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
    await openDemoHome(page);
    await expect(page.getByRole("heading", { name: "Операции по карте" })).toBeInViewport();
    await expect(nav(page)).toBeInViewport({ ratio: 1 });
    const dock = await nav(page).boundingBox();
    const operations = await page.getByRole("region", { name: "Операции по карте" }).boundingBox();
    const mascot = await page.getByRole("button", { name: "Нажать на WIND" }).boundingBox();
    const speech = await page.locator(".wind-speech").boundingBox();
    const modeName = await page.locator(".speech-tone").boundingBox();
    const write = await page.getByRole("button", { name: "Написать WIND" }).boundingBox();
    expect(operations!.y + Math.min(operations!.height, 136)).toBeLessThanOrEqual(dock!.y + 3);
    expect(mascot!.y + mascot!.height <= speech!.y + 1 || mascot!.x + mascot!.width <= speech!.x + 1).toBe(true);
    expect(modeName!.y + modeName!.height).toBeLessThanOrEqual(write!.y);
    await expect(page.getByRole("group", { name: "Режим контроля расходов" })).toHaveCount(0);
    await page.screenshot({ path: test.info().outputPath("home.png"), animations: "disabled" });

    const history = page.getByRole("region", { name: "История операций" });
    await history.evaluate((element) => { element.scrollTop = element.scrollHeight; });
    await expect(history.getByRole("button", { name: /Пополнение/ })).toBeInViewport();

    for (const section of ["Бюджет", "Задания", "Профиль", "WIND"]) {
      await visit(page, section);
      const titles: Record<string, string> = { WIND: "WIND.", Задания: "Финансовый путь" };
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(titles[section] ?? section);
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(viewport.width);
      await expect(nav(page)).toBeInViewport({ ratio: 1 });
      if (section === "Задания") {
        const trail = page.getByRole("region", { name: "Горный маршрут" });
        await expect(trail).toBeInViewport();
        const trailBounds = await trail.boundingBox();
        expect(trailBounds!.y).toBeLessThan(dock!.y - 120);
        await page.screenshot({ path: test.info().outputPath("trail.png"), animations: "disabled" });
      }
    }
    expect(errors).toEqual([]);
  });
}

test("the three modes in settings persist and still control WIND's tone", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await openDemoHome(page);
  const modes = [
    ["Поддерживающий", "supportive", "Посмотрим, куда сегодня ушли деньги?"],
    ["Требовательный", "demanding", "Давай сверим покупки с твоим планом."],
    ["Максимальный контроль", "maximum", "Сверим лимиты и найдём расходы, которые стоит проверить."],
  ];

  for (const [label, mode, message] of modes) {
    await chooseMode(page, label);
    await expect(page.locator(".wind-showcase")).toHaveAttribute("data-control-mode", mode);
    await expect(page.locator(".wind-stage .wind-illustration")).toHaveAttribute("data-emotion", "calm");
    await expect(page.getByText(message, { exact: true })).toBeVisible();
  }
  await page.getByRole("button", { name: "Настройки", exact: true }).click();
  const dialog = settings(page);
  await expect(dialog.getByRole("button", { name: "Максимальный контроль" })).toHaveAttribute("aria-pressed", "true");
  await dialog.getByRole("button", { name: "Требовательный" }).click();
  await expect(dialog.getByText(/Покупка вне плана\. Проверим/)).toBeVisible();
  await dialog.getByRole("button", { name: "Закрыть" }).click();
  await expect(page.locator(".wind-showcase")).toHaveAttribute("data-control-mode", "demanding");
  await chooseMode(page, "Максимальный контроль");
  await expect(page.locator(".wind-lift")).toHaveCSS("animation-name", "none");
  const openChat = page.getByRole("button", { name: "Нажать на WIND" });
  await openChat.click();
  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await expect(chat.getByText("Демонстрационный режим")).toBeVisible();
  await chat.getByRole("textbox", { name: "Сообщение WIND" }).fill("Что было сегодня?");
  await chat.getByRole("button", { name: "Отправить сообщение" }).click();
  await expect(chat.getByRole("log")).toContainText("три покупки");
  await page.keyboard.press("Escape");
  await expect(chat).not.toBeVisible();
  await expect(openChat).toBeFocused();

  const market = page.getByRole("button", { name: /Маркетплейс/ });
  await market.click();
  const transaction = page.getByRole("dialog", { name: "Маркетплейс" });
  await expect(transaction.getByText(/Она была запланирована/)).toBeVisible();
  const spontaneous = transaction.getByRole("button", { name: "Нет, купил спонтанно" });
  await spontaneous.click();
  await expect(transaction.getByText(/Покупка вне плана\. Осталось 580/)).toBeVisible();
  await page.reload();
  await expect(page.locator(".wind-showcase")).toHaveAttribute("data-control-mode", "maximum");
  await market.click();
  await expect(spontaneous).toHaveAttribute("aria-pressed", "true");
});

test("the purchase context selects each mode's temporary emotion and respects a skipped answer", async ({ page }) => {
  await page.clock.install();
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("./");
  await openDemoHome(page);
  const wind = page.locator(".wind-stage .wind-illustration");
  const market = page.getByRole("button", { name: /Маркетплейс/ });
  const details = page.getByRole("dialog", { name: "Маркетплейс" });
  for (const [label, emotion] of [
    ["Поддерживающий", "surprised"],
    ["Требовательный", "thinking"],
    ["Максимальный контроль", "serious"],
  ]) {
    await chooseMode(page, label);
    await market.click();
    await details.getByRole("button", { name: "Не хочу отвечать" }).click();
    await details.getByRole("button", { name: "Нет, купил спонтанно" }).click();
    await details.getByRole("button", { name: "Закрыть" }).click();
    await expect(wind).toHaveAttribute("data-emotion", emotion);
    await expect(wind.locator("[data-effect]")).toHaveCount(0);
    await expect(page.locator(".wind-speech")).toContainText("580");
    await page.getByRole("button", { name: "Скрыть сообщение" }).click();
    await page.clock.fastForward(5600);
    await expect(wind).toHaveAttribute("data-emotion", "calm");
  }
  await market.click();
  await details.getByRole("button", { name: "Да, была запланирована" }).click();
  await details.getByRole("button", { name: "Не хочу отвечать" }).click();
  await details.getByRole("button", { name: "Закрыть" }).click();
  await expect(wind).toHaveAttribute("data-emotion", "calm");

  await page.getByRole("button", { name: /Кофейня/ }).click();
  await page.getByRole("button", { name: "Да, была запланирована" }).click();
  await page.getByRole("button", { name: "Закрыть" }).click();
  await expect(wind).toHaveAttribute("data-emotion", "happy");
  await expect(wind.locator("[data-effect]")).toHaveAttribute("data-effect", "sun");
  await page.clock.fastForward(5600);
  await page.getByRole("button", { name: /Пополнение/ }).click();
  await page.getByRole("button", { name: "Закрыть" }).click();
  await expect(wind).toHaveAttribute("data-emotion", "curious");
  await expect(wind).toHaveAttribute("data-gesture", "wave");
});

test("WIND settings persist and suppress each feature", async ({ page }) => {
  await page.clock.install();
  await page.addInitScript(() => {
    if (!localStorage.getItem("denc.wind.lastVisit")) localStorage.setItem("denc.wind.lastVisit", String(Date.now() - 172_800_000));
  });
  await page.goto("./");
  await expect(page.getByText("Привет! Можно продолжить с привычной темы или просто поговорить.")).toBeVisible();

  const settingsButton = page.getByRole("button", { name: "Настройки", exact: true });
  await settingsButton.click();
  const dialog = page.getByRole("dialog", { name: "Настройки", exact: true });
  const switches = [
    "Задавать вопросы о покупках",
    "Предупреждать о превышении бюджета",
    "Анализировать незапланированные расходы",
    "Предлагать финансовые задания",
    "Напоминать об обучении",
    "Показывать ежедневные отчёты",
    "Отправлять инициативные сообщения",
  ];
  await expect(dialog.getByRole("switch", { name: /голосовой режим/ })).toHaveCount(0);
  for (const name of switches) await dialog.getByRole("switch", { name }).press("Space");
  await dialog.getByRole("switch", { name: "Уменьшить анимацию" }).press("Space");
  await page.reload();
  await page.clock.fastForward(18_100);
  await expect(page.getByText("Посмотрим, куда сегодня ушли деньги?")).toBeVisible();
  await expect(page.locator(".wind-lift")).toHaveCSS("animation-name", "none");

  await settingsButton.click();
  for (const name of switches) await expect(dialog.getByRole("switch", { name })).not.toBeChecked();
  await expect(dialog.getByRole("switch", { name: "Уменьшить анимацию" })).toBeChecked();
  await dialog.getByRole("switch", { name: "Задавать вопросы о покупках" }).press("Space");
  await dialog.getByRole("button", { name: "Закрыть" }).click();

  const market = page.getByRole("button", { name: /Маркетплейс/ });
  const transaction = page.getByRole("dialog", { name: "Маркетплейс" });
  await market.click();
  await transaction.getByRole("button", { name: "Нет, купил спонтанно" }).click();
  await expect(transaction.getByText("Ответ сохранён в браузере.")).toBeVisible();
  await transaction.getByRole("button", { name: "Закрыть" }).click();
  await expect(page.locator(".wind-stage .wind-illustration")).toHaveAttribute("data-emotion", "calm");

  await page.getByRole("button", { name: "Нажать на WIND" }).click();
  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await expect(chat.getByRole("button", { name: "Голос", exact: true })).toHaveCount(0);
  await expect(chat.getByRole("button", { name: "Что было сегодня?" })).toHaveCount(0);
  await expect(chat.getByRole("button", { name: "Быстрая разминка" })).toHaveCount(0);
  await chat.getByRole("textbox", { name: "Сообщение WIND" }).fill("Что было сегодня?");
  await chat.getByRole("button", { name: "Отправить сообщение" }).click();
  await expect(chat.getByRole("log")).toContainText("Ежедневные сводки выключены");
  await chat.getByRole("button", { name: "Закрыть" }).click();
  await visit(page, "Бюджет");
  await expect(page.getByLabel("Предупреждение WIND о бюджете")).toHaveCount(0);
  await visit(page, "Задания");
  await expect(page.getByLabel("Подсказка WIND")).toHaveCount(0);

  await visit(page, "Профиль");
  await page.getByRole("switch", { name: "Полностью отключить помощника" }).press("Space");
  await page.reload();
  await expect(page.getByRole("heading", { name: "WIND выключен" })).toBeVisible();
  await market.click();
  await expect(transaction.getByText(/Она была запланирована/)).toHaveCount(0);
  await transaction.getByRole("button", { name: "Закрыть" }).click();
  await visit(page, "Задания");
  await expect(page.getByRole("button", { name: "Написать WIND" })).toHaveCount(0);
});
