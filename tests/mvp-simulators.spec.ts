import { expect, test } from "@playwright/test";

test("the free salary game replays offline and leaves the real journal unchanged", async ({page, context}) => {
  await page.setViewportSize({width:320, height:710});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./");
  await page.getByRole("navigation", {name:"Основная навигация"}).getByRole("button", {name:"Обучение"}).click();
  const simulations = page.getByRole("region", {name:"Симуляторы"});
  await simulations.getByRole("button", {name:"Доживи до зарплаты"}).click();
  const game = page.getByRole("dialog", {name:"Доживи до зарплаты"});
  await expect(game).toContainText("31 000 ₽");
  const journal = () => page.evaluate(() => Object.entries(localStorage).filter(([key]) => key.startsWith("denc.ledger.")));
  const before = await journal();
  await context.setOffline(true);
  for (const replay of [false, true]) {
    for (let step = 1; step <= 6; step++) {
      await expect(game).toContainText(`Шаг ${step} из 6`);
      if (step === 3) await expect(game.getByRole("heading", {
        name:replay ? "Ноутбук не заряжается" : "Телефон погас",
      })).toBeVisible();
      const choices = game.locator(".sim-choice");
      expect(await choices.count()).toBeGreaterThan(1);
      expect(await game.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      await (replay ? choices.last() : choices.first()).click();
      await expect(game.getByRole("status")).toBeVisible();
      await game.getByRole("button", {name:step === 6 ? "Посмотреть разбор" : "Дальше"}).click();
    }
    await expect(game).toContainText("Разбор WIND");
    await expect(game).toContainText(replay ? "Осталось 1 600 ₽" : "Осталось 4 800 ₽");
    await expect(game).toContainText("Что, если выбрать иначе?");
    await game.getByText("Все решения").click();
    await expect(game.locator(".sim-detail > div")).toHaveCount(6);
    expect(await journal()).toEqual(before);
    await game.getByRole("button", {name:replay ? "Мой путь" : "Сыграть ещё"}).click();
  }
  await expect(game).toHaveCount(0);
  await context.setOffline(false);
});
