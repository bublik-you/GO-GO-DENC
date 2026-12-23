import {test,expect} from "@playwright/test";

test("four tabs stay usable on mobile and retain real finance data",async({page},info)=>{
  test.setTimeout(120_000);
  await page.setViewportSize({width:390,height:844});
  await page.emulateMedia({reducedMotion:"reduce"});
  await page.goto("./");
  await page.screenshot({path:info.outputPath("welcome-390.png")});
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.evaluate(()=>{
    const entry=(id:string,kind:string,cents:number,date:string,category:string)=>JSON.stringify({id,kind,cents,date,category,description:""});
    const now=new Date();
    const month=now.getFullYear()+"-"+String(now.getMonth()+1).padStart(2,"0");
    localStorage.setItem("denc.ledger.entry.one",entry("one","income",250000,month+"-03","salary"));
    localStorage.setItem("denc.ledger.entry.two",entry("two","expense",50000,month+"-05","groceries"));
    localStorage.setItem("denc.finance.plan",JSON.stringify({wallets:[],goals:[],limits:{[month]:1000000}}));
  });
  await page.reload();
  const nav=page.getByRole("navigation",{name:"Основная навигация"});
  const entries=[{tab:"WIND",name:"wind"},{tab:"Обучение",name:"education"},
    {tab:"Финансы",name:"finance"},{tab:"Профиль",name:"profile"}];
  for(const entry of entries){
    await nav.getByRole("button",{name:entry.tab,exact:true}).click();
    await expect(nav.getByRole("button",{name:entry.tab,exact:true})).toHaveAttribute("aria-current","page");
    if(entry.tab==="Финансы") {
      await expect(page.getByLabel("Динамика баланса по выбранным записям")).toBeVisible();
      await expect(page.getByText(/2\s?000/).first()).toBeVisible();
      await expect(page.getByRole("progressbar",{name:"Расходы за месяц"})).toHaveAttribute("max","1000000");
    }
    await page.screenshot({path:info.outputPath(entry.name+"-390.png")});
    for(const width of [320,360,375,390,414,430]){
      await page.setViewportSize({width,height:800});
      if(width===320) await page.screenshot({path:info.outputPath(entry.name+"-320.png")});
      await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
      if(width===320) {
        const small=await page.locator("main button:visible").evaluateAll(buttons=>buttons.flatMap(button=>{
          const box=button.getBoundingClientRect();
          return box.width<43.5 || box.height<43.5 ? [button.getAttribute("aria-label") || button.textContent?.trim() || "кнопка"] : [];
        }));
        expect(small).toEqual([]);
      }
      for(const button of await nav.getByRole("button").all()){
        const box=await button.boundingBox();
        expect(box && Math.min(box.width,box.height)).toBeGreaterThanOrEqual(44);
      }
      await page.evaluate(()=>window.scrollTo(0,document.documentElement.scrollHeight));
      const clearance=await page.evaluate(()=>{
        const main=document.querySelector("main.app-view")!.getBoundingClientRect();
        const bottom=document.querySelector(".bottom-nav")!.getBoundingClientRect();
        return bottom.top-main.bottom;
      });
      expect(clearance).toBeGreaterThanOrEqual(-1);
    }
    await page.setViewportSize({width:390,height:844});
    await page.evaluate(()=>window.scrollTo(0,0));
  }
  await page.getByRole("button",{name:"Создать аккаунт",exact:true}).click();
  await expect(page.getByRole("dialog",{name:"Создать аккаунт"})).toBeVisible();
  await page.getByRole("dialog",{name:"Создать аккаунт"}).getByRole("button",{name:"Закрыть",exact:true}).click();
  await nav.getByRole("button",{name:"WIND",exact:true}).click();
  await page.getByRole("button",{name:"Написать WIND",exact:true}).click();
  await page.setViewportSize({width:320,height:325});
  const chat=page.getByRole("dialog",{name:"Чат с WIND"});
  const input=chat.getByRole("textbox",{name:"Сообщение WIND"});
  await input.focus();
  await expect(input).toBeInViewport({ratio:1});
  await expect(chat.getByRole("button",{name:"Отправить сообщение"})).toBeInViewport({ratio:1});
});

test("four tabs remain navigable with enlarged text",async({page})=>{
  test.setTimeout(60_000);
  await page.setViewportSize({width:320,height:740});
  await page.goto("./");
  await page.getByRole("button",{name:"Пропустить",exact:true}).click();
  await page.addStyleTag({content:"html { font-size: 125% !important; }"});
  const nav=page.getByRole("navigation",{name:"Основная навигация"});
  for(const name of ["WIND","Обучение","Финансы","Профиль"]){
    const button=nav.getByRole("button",{name,exact:true});
    await button.click();
    await expect(button).toHaveAttribute("aria-current","page");
    await expect.poll(()=>page.evaluate(()=>document.documentElement.scrollWidth-window.innerWidth)).toBeLessThanOrEqual(1);
  }
});
