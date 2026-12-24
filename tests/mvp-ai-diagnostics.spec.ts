import {test,expect} from "@playwright/test";

const session={user:{id:"fixture",email:"test@example.invalid"},state:{"denc.mvp.learner":JSON.stringify({started:true,name:"Тест"})},revision:0,subscription:{premium:false},price:296,ai:true,testPayments:false};
const permission={terms:"wind-dialogue-v1",enabled:true,decided:true};
const memory={enabled:false,version:"",turns:[],habit:0,aim:0};

test("connected guest can open sign in from chat",async({page})=>{
  await page.setViewportSize({width:360,height:740});
  await page.route("**/api/session",r=>r.fulfill({json:{...session,user:null,state:{}}}));
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  await expect(chat).toContainText("гостевом режиме без ИИ");
  await page.setViewportSize({width:320,height:325});
  const input=chat.getByRole("textbox",{name:"Сообщение WIND"});
  await input.focus();
  await expect(input).toBeInViewport({ratio:1});
  await expect(chat.getByRole("button",{name:"Отправить сообщение"})).toBeInViewport({ratio:1});
  await expect(chat.getByRole("log")).toBeInViewport();
  await page.setViewportSize({width:360,height:740});
  await chat.getByRole("button",{name:"Войти в аккаунт"}).click();
  await expect(page.getByRole("dialog",{name:"Войти"})).toBeVisible();
});

test("memory failure does not hide consent or prevent a real model request",async({page})=>{
  let calls=0;
  await page.setViewportSize({width:360,height:740});
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/wind/memory",r=>r.fulfill({status:503,json:{error:"service_unavailable"}}));
  await page.route("**/api/wind/permission",r=>r.fulfill({json:permission}));
  await page.route("**/api/wind/dialogue",r=>{calls++;return r.fulfill({json:{reply:"Давай обсудим твой план.",emotion:"encouraging",gesture:"nod",intensity:0.5}})});
  await page.route("**/api/state",r=>r.fulfill({json:{revision:1}}));
  await page.goto("./");
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  await expect(chat).toContainText("WIND на связи");
  await chat.getByRole("textbox").fill("Как справиться с расходами?");
  await chat.getByRole("textbox").press("Enter");
  await expect(chat).toContainText("Давай обсудим твой план.");
  await expect(chat).toContainText("Ответ ИИ");
  expect(calls).toBe(1);
  await chat.getByText("Состояние памяти WIND").click();
  await expect(chat).toContainText("Память временно недоступна");
});

test("denied consent check explains the failure and retry restores AI access",async({page})=>{
  let count=0;
  let allowPermission=false;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/wind/memory",r=>r.fulfill({json:memory}));
  await page.route("**/api/wind/permission",r=>{count++;return allowPermission?r.fulfill({json:permission}):r.fulfill({status:403,json:{error:"origin_denied"}})});
  await page.route("**/api/state",r=>r.fulfill({json:{revision:1}}));
  await page.goto("./");
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  await chat.getByText("Почему WIND работает без ИИ?").click();
  await expect(chat).toContainText("Сервер отклонил запрос из-за проверки источника.");
  const beforeRetry=count;
  allowPermission=true;
  await chat.getByRole("button",{name:"Повторить проверку настроек"}).click();
  await expect(chat).toContainText("WIND на связи");
  expect(count).toBe(beforeRetry+1);
});

test("guest sees an explicit session reason and sends no text to AI",async({page})=>{
  let calls=0;
  await page.route("**/api/session",r=>r.abort("failed"));
  await page.route("**/api/wind/dialogue",r=>{calls++;return r.abort()});
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  await chat.getByText("Почему WIND работает без ИИ?").click();
  await expect(chat).toContainText("Не удалось связаться с сервером при запуске.");
  expect(calls).toBe(0);
});

test("model failure is visible without substituting a template",async({page})=>{
  let calls=0;
  await page.route("**/api/session",r=>r.fulfill({json:session}));
  await page.route("**/api/wind/memory",r=>r.fulfill({json:memory}));
  await page.route("**/api/wind/permission",r=>r.fulfill({json:permission}));
  await page.route("**/api/wind/dialogue",r=>{calls++;return r.fulfill({status:503,json:{error:"service_unavailable"}})});
  await page.route("**/api/state",r=>r.fulfill({json:{revision:1}}));
  await page.goto("./");
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  await expect(chat).toContainText("WIND на связи");
  await chat.getByRole("textbox").fill("Как справиться с расходами?");
  await chat.getByRole("textbox").press("Enter");
  await expect(chat).toContainText("ИИ сейчас недоступен.");
  await expect(chat.getByText("Локальный ответ",{exact:true})).toHaveCount(0);
  expect(calls).toBe(1);
});
