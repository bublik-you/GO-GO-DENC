import { expect,test,type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import type { Lesson } from "../src/wind/course/model";

const openCourse = async (page:Page)=>{
  await page.goto("./");
  await page.getByRole("navigation",{name:"Основная навигация"}).getByRole("button",{name:"Обучение",exact:true}).click();
};

test("a 320px route opens the budget lab, adjusts totals and returns to a saved lesson",async({page,context})=>{
  await page.setViewportSize({width:320,height:675});
  await page.emulateMedia({reducedMotion:"reduce"});
  await openCourse(page);
  const clouds=page.getByRole("region",{name:"Облачное древо навыков"});
  await expect(clouds).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await page.getByRole("button",{name:"Начать урок",exact:true}).click();
  const focus=page.getByRole("dialog",{name:"Сколько можно потратить?"});
  await expect(focus.getByRole("progressbar",{name:"Прогресс урока"})).toHaveAttribute("value","1");
  await expect(focus.getByText("3 000 ₽ − 600 ₽ − 400 ₽ = 2 000 ₽")).toBeVisible();
  await focus.getByRole("button",{name:"Попробовать модель"}).click();
  const lab=focus.getByRole("region",{name:"Распределение бюджета"});
  await expect(lab).toBeVisible();
  const range=lab.getByRole("slider",{name:/В накопления/});
  await range.focus();
  await range.press("ArrowRight");
  await expect(range).toHaveValue("500");
  await expect(lab.getByText("До цели не хватает")).toContainText("100");
  expect(await focus.evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(320);
  await focus.getByRole("button",{name:"Закрыть урок и вернуться назад"}).click();
  await page.getByRole("button",{name:"Продолжить урок",exact:true}).click();
  await expect(lab.getByRole("slider",{name:/В накопления/})).toHaveValue("500");
  await focus.getByRole("button",{name:"К практике",exact:true}).click();
  await context.setOffline(true);
  await focus.getByRole("radio",{name:"Покупку такого же чехла"}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(focus.getByRole("status")).toContainText("Найди платеж с расписанием");
  await expect(focus.locator(".focus-response-wind [data-emotion='thinking']")).toBeVisible();
  await focus.getByRole("radio",{name:"Оплату хранилища"}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(focus.getByRole("status")).toContainText("Получилось");
  await expect(focus.locator(".focus-response-wind [data-emotion='celebrate']")).toBeVisible();
  await focus.getByRole("button",{name:"Следующее задание"}).click();
  await focus.getByLabel("Числовой ответ").fill("2100");
  await context.setOffline(false);
  await page.reload();
  await page.getByRole("navigation",{name:"Основная навигация"}).getByRole("button",{name:"Обучение",exact:true}).click();
  await page.getByRole("button",{name:"Продолжить урок",exact:true}).click();
  await expect(focus.getByLabel("Числовой ответ")).toHaveValue("2100");
});

test("a legacy completed quest gets a recall cloud, which disappears after an independent answer",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.addInitScript(()=>{
    if(localStorage.getItem("denc.mvp.course"))return;
    localStorage.setItem("denc.mvp.course",JSON.stringify({
      done:["budget-1"], solved:{"budget-1/0":{task:"budget-routine",legacy:false},
        "budget-1/1":{task:"budget-month-end",legacy:false},"budget-1/2":{task:"budget-week-envelope",legacy:false}},
      sessions:{}, days:[],
    }));
  });
  await openCourse(page);
  const satellite=page.getByRole("button",{name:"Повторить навык Управление бюджетом",exact:true});
  await satellite.click();
  const recall=page.getByRole("dialog",{name:"Управление бюджетом"});
  const xp=await recall.locator(".task-total-xp").innerText();
  await recall.getByLabel("Числовой ответ").fill("2450");
  await recall.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(recall.getByText("Повторение запланировано на")).toBeVisible();
  await expect(recall.locator(".task-total-xp")).toHaveText(xp);
  await recall.getByRole("button",{name:"К древу навыков"}).click();
  await expect(satellite).toHaveCount(0);
  await page.clock.setFixedTime(new Date(Date.now()+2*86_400_000));
  await page.reload();
  await page.getByRole("navigation",{name:"Основная навигация"}).getByRole("button",{name:"Обучение",exact:true}).click();
  await expect(satellite).toBeVisible();
});

test("the other four models render and recalculate at phone width across Free and Premium",async({page})=>{
  test.skip(Boolean(process.env.PRESENTATION_URL),"The production static site runs without a Premium session");
  const source=(file:string)=>JSON.parse(readFileSync(new URL("../"+file,import.meta.url),"utf8")) as Lesson[];
  const courses=source("server/mvp-course.json");
  const lessons=[...source("src/wind/course/intro.json"),...courses];
  const done=["budget-1","budget-2","budget-3","economy-1","savings-1","savings-2","savings-3"];
  const solved=Object.fromEntries(lessons.filter(lesson=>done.includes(lesson.id)).flatMap(lesson=>
    lesson.tasks.map((task,index)=>[lesson.id+"/"+index,{task,legacy:false}])));
  await page.route("**/api/session",route=>route.fulfill({json:{user:{id:"ui-fixture",email:"learner@example.test"},
    state:{"denc.mvp.course":JSON.stringify({done,solved,sessions:{},days:[]})},
    revision:1,subscription:{premium:true},price:296,testPayments:false,ai:false}}));
  await page.route("**/api/state",route=>route.fulfill({json:{revision:2}}));
  await page.route("**/api/premium/course",route=>route.fulfill({json:courses}));
  await page.setViewportSize({width:320,height:710});
  await openCourse(page);
  const clouds=page.getByRole("region",{name:"Облачное древо навыков"});
  for(const entry of [
    {branch:/Основы экономики, пройдено/,lesson:"Что можно купить на те же деньги?",model:"Инфляция",coach:/Инфляция в год/,label:/Покупательная способность суммы/},
    {branch:/Основы экономики, пройдено/,lesson:"Почему меняются цены",model:"Спрос и предложение",coach:/Спрос/,label:/Равновесная цена/},
    {branch:/Банки и вклады, пройдено/,lesson:"Как растёт вклад",model:"Сложный процент",coach:/Пополнение в месяц/,label:/Свои средства/},
    {branch:/Кредиты и долги, пройдено/,lesson:"Что включить в стоимость кредита",model:"Сравнение кредитов",coach:/Ставка А в год/,label:/Предложение А/},
  ]){
    await clouds.getByRole("button",{name:entry.branch}).click();
    const branch=page.getByRole("dialog");
    const workshop=branch.locator(".library-workshop");
    if(!await workshop.evaluate(el=>(el as HTMLDetailsElement).open)) await workshop.getByText("Практикум WIND",{exact:true}).click();
    await branch.getByRole("button",{name:new RegExp(entry.lesson.replace("?","\\?"))}).click();
    const screen=page.getByRole("dialog",{name:entry.lesson,exact:true});
    await screen.getByRole("button",{name:"Попробовать модель"}).click();
    const model=screen.getByRole("region",{name:entry.model,exact:true});
    await expect(model.getByText(entry.label).first()).toBeVisible();
    const before=await model.locator(".focus-model-result dd").allTextContents();
    await model.getByRole("slider",{name:entry.coach}).press("Home");
    const after=await model.locator(".focus-model-result dd").allTextContents();
    expect(before).not.toEqual(after);
    expect(await screen.evaluate(el=>el.scrollWidth)).toBeLessThanOrEqual(320);
    await screen.getByRole("button",{name:"Закрыть урок и вернуться назад"}).click();
  }
});
