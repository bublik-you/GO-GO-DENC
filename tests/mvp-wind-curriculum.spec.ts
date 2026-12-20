import { expect,test,type Page } from "@playwright/test";

const nav = (page:Page)=>page.getByRole("navigation",{name:"Основная навигация"});
const graph = (page:Page)=>page.getByRole("region",{name:"Облачное древо навыков"});

test("twelve clouds, original WIND Focus and archived progress coexist at 320px",async({page})=>{
  await page.setViewportSize({width:320,height:680});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.addInitScript(()=>{
    if(localStorage.getItem("denc.mvp.course"))return;
    localStorage.setItem("denc.mvp.course",JSON.stringify({
      done:["budget-1"], solved:{"budget-1/0":{task:"budget-routine",legacy:false},
        "budget-1/1":{task:"budget-month-end",legacy:false},"budget-1/2":{task:"budget-week-envelope",legacy:false}},
      sessions:{} , days:[],
    }));
  });
  await page.goto("./");
  await nav(page).getByRole("button",{name:"Обучение",exact:true}).click();
  await expect(graph(page).locator(".cloud-stop:not(.cloud-challenge)")).toHaveCount(12);
  await expect(graph(page).getByRole("button",{name:"Повторить навык Управление бюджетом",exact:true})).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
  await graph(page).getByRole("button",{name:/^Основы денег, пройдено/}).click();
  const branch=page.getByRole("dialog",{name:"Основы денег",exact:true});
  await expect(branch.getByRole("button",{name:/^Бартер/})).toBeDisabled();
  await expect(branch.getByRole("button",{name:/^Бартер/})).toContainText("Сначала пройди: Функции денег");
  await branch.getByRole("button",{name:/^Функции денег/}).click();
  const focus=page.getByRole("dialog",{name:"Функции денег",exact:true});
  await expect(focus.getByText("WIND FOCUS", {exact:true})).toBeVisible();
  await focus.getByText("Откуда эта информация?").click();
  await expect(focus.getByRole("link",{name:"Principles of Economics 3e"})).toHaveAttribute("href",/27-1-defining-money/);
  const oldXp=Number((await focus.locator(".task-total-xp").innerText()).replace(/\D/g,""));
  await focus.getByRole("button",{name:"К практике",exact:true}).click();
  const first=focus.getByRole("radio",{name:"Оплата хлеба деньгами",exact:true});
  await first.check();
  await focus.getByRole("button",{name:"Закрыть урок и вернуться назад"}).click();
  await page.reload();
  await nav(page).getByRole("button",{name:"Обучение",exact:true}).click();
  await page.getByRole("button",{name:"Продолжить урок",exact:true}).click();
  await expect(first).toBeChecked();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(focus.locator(".focus-response-wind [data-emotion='happy']")).toBeVisible();
  await focus.getByRole("button",{name:"Следующее задание"}).click();
  await focus.getByRole("radio",{name:"Мера стоимости",exact:true}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await focus.getByRole("button",{name:"Следующее задание"}).click();
  await focus.getByRole("radio",{name:"Деньги служат средством обмена, мерой стоимости и средством накопления.",exact:true}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(focus.locator(".task-total-xp")).toContainText(String(oldXp+30));
  await focus.getByRole("button",{name:"Завершить урок"}).click();
  await expect(page.getByRole("dialog",{name:"Урок пройден"})).toContainText("+30 XP");
  await page.getByRole("button",{name:"К древу навыков",exact:true}).click();
  await graph(page).getByRole("button",{name:/^Основы денег, пройдено 1 из 10/}).click();
  await expect(branch.getByRole("button",{name:/^Бартер/})).toBeEnabled();
});

test("a new budget lesson calculates an answer and sends practice to WIND Recall",async({page})=>{
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./");
  await nav(page).getByRole("button",{name:"Обучение",exact:true}).click();
  await graph(page).getByRole("button",{name:/^Личный бюджет, пройдено/}).click();
  await page.getByRole("dialog",{name:"Личный бюджет"}).getByRole("button",{name:/^Баланс бюджета/}).click();
  const focus=page.getByRole("dialog",{name:"Баланс бюджета",exact:true});
  await focus.getByRole("button",{name:"Попробовать модель"}).click();
  await expect(focus.getByRole("region",{name:"Распределение бюджета"})).toBeVisible();
  await focus.getByRole("button",{name:"К практике",exact:true}).click();
  await focus.getByRole("radio",{name:"Доходы плюс расходы",exact:true}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(focus.locator(".focus-response-wind [data-emotion='thinking']")).toBeVisible();
  await focus.getByRole("radio",{name:"Доходы минус расходы",exact:true}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await focus.getByRole("button",{name:"Следующее задание"}).click();
  await expect(focus.getByText("Доходы, ₽",{exact:true})).toBeVisible();
  await focus.getByLabel("Числовой ответ").fill("3 000");
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await focus.getByRole("button",{name:"Следующее задание"}).click();
  await focus.getByRole("radio",{name:"Баланс бюджета — разность доходов и расходов за период.",exact:true}).check();
  await focus.getByRole("button",{name:"Проверить ответ"}).click();
  await focus.getByRole("button",{name:"Завершить урок"}).click();
  await page.getByRole("button",{name:"Закрепить один навык",exact:true}).click();
  const recall=page.getByRole("dialog",{name:"Баланс бюджета",exact:true});
  await expect(recall.getByText("WIND RECALL",{exact:true})).toBeVisible();
  await expect(recall.getByText("Повтори расчёт с новыми учебными данными.",{exact:true})).toBeVisible();
  const data=await recall.locator(".knowledge-figures dd").allTextContents();
  await recall.getByLabel("Числовой ответ").fill(String(Number(data[0])-Number(data[1])));
  await recall.getByRole("button",{name:"Проверить ответ"}).click();
  await expect(recall.getByText("Повторение запланировано на")).toBeVisible();
  await recall.getByRole("button",{name:"К древу навыков",exact:true}).click();
  await expect(graph(page).getByRole("button",{name:"Повторить навык Баланс бюджета",exact:true})).toHaveCount(0);
});
