import { createServer } from "node:net";
import { test, expect } from "@playwright/test";
import { once } from "node:events";
import { randomUUID } from "node:crypto";

test("local plan, keyboard-sized viewport, touch targets and reduced motion",async({page})=>{
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  const field=chat.getByRole("textbox");
  await field.fill("Я наконец накопил на поездку!");
  await field.press("Enter");
  await expect(chat.locator(".wind-illustration")).toHaveAttribute("data-emotion","proud");
  await field.fill("У меня осталось 15 000 рублей");
  await field.press("Enter");
  await chat.getByRole("button",{name:"На две недели"}).click();
  await expect(chat).toContainText(/1\s071,42/);
  await field.fill("Обязательные расходы 3000");
  await field.press("Enter");
  await expect(chat).toContainText("857,14");
  await expect(chat.locator(".wind-illustration")).toHaveAttribute("data-static","true");
  for (const width of [320,360,375,390,414,430,768,1024,1440,1920]) {
    await page.setViewportSize({width,height:width<360?568:800});
    await expect.poll(()=>chat.evaluate(el=>el.scrollWidth-el.clientWidth)).toBeLessThanOrEqual(1);
    expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
    for(const button of await chat.locator("button:visible").all()){
      const box=await button.boundingBox();
      expect(Math.min(box!.width,box!.height)).toBeGreaterThanOrEqual(44);
    }
    await expect(field).toBeInViewport({ratio:1});
  }
  await page.setViewportSize({width:320,height:325});
  await field.focus();
  await expect(field).toBeInViewport({ratio:1});
  await expect(chat.getByRole("log")).toBeInViewport();
  await expect(chat.getByRole("log")).not.toContainText("Ответ ИИ");
});

test("consented dialogue reacts once, resumes and forgets on a signed-in phone",async({page})=>{
  test.skip(!process.env.E2E_BUILD,"compiled app with same-origin API");
  const pageErrors:string[]=[];
  page.on("pageerror",error=>pageErrors.push(error.message));
  await page.addInitScript(() => { Object.defineProperty(AbortSignal, "any", {value:undefined, configurable:true});
    Object.defineProperty(AbortSignal, "timeout", {value:undefined, configurable:true});
    Object.defineProperty(window, "ResizeObserver", {value:undefined, configurable:true}); });
  const {createMvpServer}=await import("../server/mvp.mjs");
  const {createChat}=await import("../server/mentor.mjs");
  const socket=createServer().listen(0,"127.0.0.1");
  await once(socket,"listening");
  const address=socket.address();
  if(!address||typeof address==="string") throw new Error("Missing test port");
  const port=address.port;
  await new Promise<void>(resolve=>socket.close(()=>resolve()));
  const env={PORT:String(port),WIND_DB:":memory:",WIND_AI_KEY:"test",WIND_AI_FOLDER:"example"};
  const calls:string[]=[];
  const chat=createChat({env,fetchApi:async (_url,opts)=>{
    calls.push(JSON.parse(opts.body).input);
    const delta=JSON.stringify({reply:"Отлично, шаг к цели сделан!",emotion:"proud",gesture:"celebrate",intensity:.8});
    return new Response('data: '+JSON.stringify({type:"response.output_text.delta",delta})+'\n\ndata: {"type":"response.completed"}\n\n');
  }});
  const server=await createMvpServer({env,chat});
  server.listen(port,"127.0.0.1");
  await once(server,"listening");
  try {
    const url="http://127.0.0.1:"+port+"/";
    const signup=await page.request.post(url+"api/register",{data:{email:randomUUID()+"@example.test",password:randomUUID(),consent:true,
      state:{"denc.mvp.learner":JSON.stringify({started:true,name:"Тест"})}}});
    expect(signup.ok()).toBe(true);
    await page.setViewportSize({width:320,height:650});
    await page.goto(url);
    const panel=page.getByRole("dialog",{name:"Чат с WIND"});
    const settings=panel.locator(".wind-chat-connection > summary");
    const consent=panel.getByLabel("Разрешить передачу сообщений для диалога с ИИ");
    const closeSettings=panel.getByRole("button",{name:"Вернуться в чат"});
    const open=()=>page.getByRole("button",{name:"Написать WIND",exact:true}).click();
    await open();
    await expect(consent).toBeVisible();
    await expect(consent).not.toBeChecked();
    await consent.check();
    await panel.getByLabel("Стиль общения").selectOption("motivating");
    await panel.getByRole("button",{name:"Включить память"}).click();
    await expect(settings).toContainText("память включена");
    await closeSettings.click();
    await panel.getByRole("textbox").fill("Впервый раз получилось!");
    await panel.getByRole("textbox").press("Enter");
    await expect(panel).toContainText("шаг к цели");
    const wind=panel.locator(".wind-illustration");
    await expect(wind).toHaveAttribute("data-emotion","proud");
    await expect(wind).toHaveAttribute("data-gesture","celebrate");
    await expect(wind).toHaveAttribute("data-expression","idle");
    await panel.getByRole("button",{name:"Закрыть",exact:true}).click();
    await page.reload();
    await open();
    await expect(panel).toContainText("WIND на связи");
    await settings.click();
    await expect(consent).toBeChecked();
    await closeSettings.click();
    await expect(panel.getByRole("log")).toContainText("шаг к цели");
    await settings.click();
    await panel.getByRole("button",{name:"Удалить память"}).click();
    await panel.getByRole("button",{name:"Да, удалить"}).click();
    await expect(settings).not.toContainText("память включена");
    await closeSettings.click();
    await expect(panel.getByRole("log")).not.toContainText("шаг к цели");
    await panel.getByRole("textbox").fill("У меня есть 15 000 рублей на две недели");
    await panel.getByRole("textbox").press("Enter");
    await expect(panel).toContainText(/1\s071,42/);
    await panel.getByRole("textbox").fill("Из них 3 000 нужно отдать за аренду");
    await panel.getByRole("textbox").press("Enter");
    await expect(panel).toContainText("857,14");
    await settings.click();
    await consent.uncheck();
    await expect(panel).toContainText("WIND работает без ИИ");
    await closeSettings.click();
    expect(calls.length).toBe(1);
    await panel.getByRole("button",{name:"Закрыть",exact:true}).click();
    for (const name of ["Финансы","Обучение","Профиль"]) {
      await page.getByRole("navigation",{name:"Основная навигация"}).getByRole("button",{name,exact:true}).click();
      await expect(page.getByRole("navigation",{name:"Основная навигация"})).toBeVisible();
    }
    expect(pageErrors).toEqual([]);
  } finally {server.close();}
});

test("chat failure is contained and can be retried without losing the page",async({page})=>{
  await page.addInitScript(()=>{
    const Native = window.ResizeObserver;
    (window as any).__restoreResizeObserver=()=>{window.ResizeObserver=Native;};
    window.ResizeObserver=class { constructor(){throw new Error("test observer failure");} } as unknown as typeof ResizeObserver;
  });
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Чат с WIND"});
  await expect(dialog.getByRole("alert")).toContainText("Не удалось открыть чат");
  await expect(page.getByRole("navigation",{name:"Основная навигация"})).toBeAttached();
  await page.evaluate(()=>(window as any).__restoreResizeObserver());
  await dialog.getByRole("button",{name:"Попробовать снова"}).click();
  await expect(dialog.getByRole("textbox",{name:"Сообщение WIND"})).toBeVisible();
});

test("chat opens when modal dialog methods are unavailable",async({page})=>{
  await page.addInitScript(()=>{
    Object.defineProperty(HTMLDialogElement.prototype,"showModal",{value:undefined,configurable:true});
    Object.defineProperty(HTMLDialogElement.prototype,"close",{value:undefined,configurable:true});
  });
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const dialog=page.getByRole("dialog",{name:"Чат с WIND"});
  await expect(dialog.getByRole("textbox",{name:"Сообщение WIND"})).toBeVisible();
  await dialog.getByRole("button",{name:"Закрыть",exact:true}).click();
  await expect(dialog).not.toBeVisible();
});
