import { expect, test, type Page } from "@playwright/test";
import { once } from "node:events";
import { createServer } from "node:net";
import { randomUUID } from "node:crypto";

const nav = (page:Page,name:string) => page.getByRole("navigation",{name:"Основная навигация"}).getByRole("button",{name,exact:true});

test("onboarding grades five questions and resumes the adaptive course", async ({page})=>{
  await page.setViewportSize({width:375,height:812});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./");
  await page.getByRole("button",{name:"Начать знакомство"}).click();
  await page.getByLabel("Как к тебе обращаться?").fill("Лера");
  await page.getByRole("button",{name:"Накопить на цель"}).click();
  await page.getByRole("button",{name:"Дальше",exact:true}).click();
  await page.getByRole("button",{name:"Экономика",exact:true}).click();
  await page.getByRole("button",{name:"Пройти 5 вопросов"}).click();
  for (const [index,answer] of ["1 200 ₽","На счёте со свободным снятием","Снизилась",
    "Сверить цену и свой список покупок","Завершу звонок и сам свяжусь с банком"].entries()) {
    await page.getByRole("button",{name:answer,exact:true}).click();
    await expect(page.getByRole("status").last()).toContainText(index===0?"Разберём вместе.":"Верно!");
    await page.getByRole("button",{name:index===4?"Мой результат":"Дальше",exact:true}).click();
  }
  await expect(page.getByText("Верных ответов — 4 из 5")).toBeVisible();
  await page.getByRole("button",{name:"Начать урок",exact:true}).click();
  const lesson=page.getByRole("dialog",{name:"Сколько можно потратить?"});
  await lesson.getByRole("button",{name:"К практике"}).click();
  await lesson.getByRole("radio",{name:"Оплату хранилища"}).check();
  await lesson.getByRole("button",{name:"Проверить ответ"}).click();
  await lesson.getByRole("button",{name:"Следующее задание"}).click();
  await lesson.getByLabel("Числовой ответ").fill("2100");
  await page.reload();
  await expect(page.getByRole("heading",{name:/Привет, Лера/})).toBeVisible();
  await nav(page,"Обучение").click();
  await page.getByRole("button",{name:"Продолжить урок",exact:true}).click();
  await expect(lesson.getByLabel("Числовой ответ")).toHaveValue("2100");
  await lesson.getByRole("button",{name:"Проверить ответ"}).click();
  await lesson.getByRole("button",{name:"Следующее задание"}).click();
  for (const [label,amount] of [["Проезд","800"],["Питание","1000"],["Запас","300"]]) {
    await lesson.getByLabel(label,{exact:true}).fill(amount);
  }
  await lesson.getByRole("button",{name:"Проверить ответ"}).click();
  await lesson.getByRole("button",{name:"Завершить урок"}).click();
  await expect(page.getByRole("dialog",{name:"Урок пройден"})).toContainText("3 из 3");
  await page.getByRole("button",{name:"К древу навыков"}).click();
  await expect(page.getByRole("region",{name:"Следующий шаг от WIND"})).toContainText("Цель и финансовая подушка");
});

test("a local chat operation needs confirmation and keeps private text out of history", async ({page})=>{
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  await chat.getByRole("textbox",{name:"Сообщение WIND"}).fill("Сегодня потратил 350 рублей на кофе");
  await chat.getByRole("button",{name:"Отправить сообщение"}).click();
  const count = () => page.evaluate(()=>Object.keys(localStorage).filter(key=>key.startsWith("denc.ledger.")).length);
  await expect(chat.getByRole("button",{name:"Подтвердить",exact:true})).toBeVisible();
  expect(await count()).toBe(0);
  await chat.getByRole("button",{name:"Подтвердить",exact:true}).click();
  expect(await count()).toBe(1);
  await chat.getByRole("button",{name:"Закрыть",exact:true}).click();
  await page.getByRole("button",{name:"История чата"}).click();
  await expect(chat).not.toContainText("350");
});

test("account journeys persist their own data and use the sandbox without collecting card details", async ({page})=>{
  test.skip(!process.env.E2E_BUILD,"serves the compiled app and API on a single origin");
  const {createMvpServer} = await import("../server/mvp.mjs");
  const socket = createServer().listen(0, "127.0.0.1");
  await once(socket,"listening");
  const reserved = socket.address();
  if (!reserved || typeof reserved === "string") throw new Error("Missing test port");
  const port = reserved.port;
  await new Promise<void>(resolve => socket.close(() => resolve()));
  const server = await createMvpServer({env:{PORT:String(port),WIND_DB:":memory:",WIND_TEST_PAYMENTS:"true",WIND_TEST_SIGNING_KEY:"test-only-credential-"+randomUUID()}});
  try {
    server.listen(port,"127.0.0.1");
    await once(server,"listening");
    const address=server.address();
    if(!address||typeof address==="string") throw new Error("Missing test endpoint");
    // Match the server's allowed origin while keeping the browser and API on one origin.
    await page.goto("http://127.0.0.1:"+address.port+"/");
    await page.evaluate(()=>{
      localStorage.setItem("denc.ledger.entry.old-account",JSON.stringify({
        id:"old-account",kind:"income",cents:10000,date:"2026-12-01",category:"income",description:"Гостевая запись"}));
    });
    await page.reload();
    await nav(page,"Профиль").click();
    await page.getByRole("button",{name:"Создать аккаунт",exact:true}).click();
    const dialog=page.getByRole("dialog",{name:"Создать аккаунт"});
    await dialog.getByLabel("Почта").fill("new-learner@example.test");
    await dialog.getByLabel("Пароль").fill("local-testing-password");
    await dialog.getByRole("checkbox",{name:/Принимаю соглашение/}).check();
    await dialog.getByRole("button",{name:"Создать аккаунт",exact:true}).click();
    await expect(dialog).toHaveCount(0);
    await nav(page,"Финансы").click();
    await expect(page.getByText("Гостевая запись")).toHaveCount(0);
    await page.getByRole("button",{name:"Добавить операции",exact:true}).click();
    const form=page.getByRole("dialog",{name:"Добавить операции"});
    await form.getByLabel("Сумма, ₽").fill("500");
    await form.getByLabel("Комментарий").fill("Операция в аккаунте");
    const saved=page.waitForResponse(r=>r.request().method()==="PUT"&&r.url().endsWith("/api/state")&&r.ok());
    await form.getByRole("button",{name:"Сохранить операции"}).click();
    await saved;
    await nav(page,"Профиль").click();
    await page.getByRole("button",{name:/Подписка/}).click();
    const offer=page.getByRole("dialog",{name:"WIND Premium"});
    await offer.getByText("Тестовая подписка",{exact:true}).click();
    await offer.getByRole("button",{name:"Активировать тестовый Premium"}).click();
    await expect(offer.getByRole("status")).toContainText("Тестовый Premium активен");
    await offer.getByRole("button",{name:"Вернуться в приложение"}).click();
    await page.getByRole("button",{name:"Выйти из аккаунта",exact:true}).click();
    await page.getByRole("dialog",{name:"Выйти из аккаунта?"}).getByRole("button",{name:"Выйти",exact:true}).click();
    await expect(page.getByRole("dialog")).toHaveCount(0);
    await nav(page,"Финансы").click();
    await expect(page.getByText("Гостевая запись")).toBeVisible();
    await expect(page.getByText("Операция в аккаунте")).toHaveCount(0);
  } finally {server.closeAllConnections();server.close();}
});
