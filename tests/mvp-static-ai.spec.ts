import { expect, test } from "@playwright/test";

// Locally serve the compiled app under a Pages hostname as well, so the PR
// checks cover the same static-host detection before anything is published.
test.use({ serviceWorkers: "block" });

test("static Pages explains AI is unavailable and never contacts the API", async ({ page }) => {
  const published = process.env.PRESENTATION_URL;
  const simulated = "https://wind-test.github.io/GO-GO-DENC/";
  if (!published) {
    await page.route(`${simulated}**`, route => {
      const path = route.request().url().slice(simulated.length);
      return route.fetch({ url: `http://127.0.0.1:5173/${path}` }).then(response => route.fulfill({ response }));
    });
  }
  let apiCalls = 0;
  await page.route("**/api/**", route => {
    apiCalls++;
    return route.fulfill({ json: { user: { id: "fixture" }, ai: true, price: 296 } });
  });
  await page.goto(published || simulated);
  await page.getByRole("button", { name: "Пропустить", exact: true }).click();
  await page.getByRole("button", { name: "Написать WIND", exact: true }).click();
  const chat = page.getByRole("dialog", { name: "Чат с WIND" });
  await expect(chat).toContainText("WIND работает без ИИ");
  await chat.getByText("Почему WIND работает без ИИ?").click();
  await expect(chat).toContainText("На этой статической версии сервер ИИ недоступен.");
  await chat.getByText("Почему WIND работает без ИИ?").click();
  await chat.getByRole("textbox").fill("Как справиться с расходами?");
  await chat.getByRole("textbox").press("Enter");
  await expect(chat.getByText("Ответ ИИ", { exact: true })).toHaveCount(0);
  expect(apiCalls).toBe(0);
});
