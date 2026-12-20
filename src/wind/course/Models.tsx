import { useId } from "react";
import { allocation, equilibrium, growth, loan, purchasingPower } from "./modelMath.mjs";

type Control = [string, string, number, number, number, number, string];
const money = new Intl.NumberFormat("ru-RU", { style:"currency",currency:"RUB",maximumFractionDigits:2 });
const rub = (value:number) => money.format(value);
const number = new Intl.NumberFormat("ru-RU",{maximumFractionDigits:2});
const names = { budget:"Распределение бюджета", inflation:"Инфляция", saving:"Сложный процент",
  loan:"Сравнение кредитов", market:"Спрос и предложение" } as const;
export type ModelName = keyof typeof names;
export type ModelDraft = { values: Record<string,number>; method?: "annuity"|"declining" };
const inputs:Record<ModelName,Control[]> = {
  budget:[["total","Доступно",2000,11000,100,3000,"₽"],["essential","Обязательное",0,5000,100,600,"₽"],
    ["flexible","Другие траты",0,5000,100,1000,"₽"],["reserve","В накопления",0,4000,100,400,"₽"],["target","Цель накоплений",0,4000,100,600,"₽"]],
  inflation:[["amount","Стоимость корзины сегодня",1000,20000,1000,10000,"₽"],["rate","Инфляция в год",0,20,1,7,"%"],["years","Срок",1,15,1,3,"лет"]],
  saving:[["amount","Начальный капитал",0,100000,1000,10000,"₽"],["deposit","Пополнение в месяц",0,10000,500,2000,"₽"],
    ["rate","Ставка в год",0,20,1,8,"%"],["years","Срок",1,15,1,5,"лет"]],
  loan:[["amount","Сумма кредита",10000,300000,5000,60000,"₽"],["months","Срок",3,60,1,12,"мес."],
    ["rate","Ставка А в год",0,40,1,16,"%"],["other","Ставка Б в год",0,40,1,12,"%"],["fee","Разовая комиссия Б",0,10000,500,2000,"₽"]],
  market:[["demand","Спрос",120,220,10,160,""],["supply","Предложение",0,70,10,40,""]],
};
const assumptions:Record<ModelName,string> = {
  budget:"Виртуальные суммы. Нераспределённый остаток можно сохранить или запланировать на следующую покупку.",
  inflation:"Цены условно растут одинаковым темпом каждый год. Покупательная способность выражена в сегодняшних рублях.",
  saving:"Условная ставка постоянна. Проценты начисляются раз в месяц, пополнение в конце месяца. Налоги и комиссии не учтены.",
  loan:"Условный пример. Предложения сравниваются при одинаковом сроке и типе платежей. Комиссия Б платится отдельно в начале. Округление только для отображения.",
  market:"Учебная модель линейных спроса и предложения. Цена равновесия находится там, где объёмы совпадают.",
};

function Curve({ data, graphLabel, second, point, unit, xLabel, yLabel }:{
  data:Array<[number,number]>; graphLabel:string; second?:Array<[number,number]>; point?:[number,number]; unit?:string; xLabel:string; yLabel:string;
}) {
  const values = [...data,...(second??[])];
  const xmax = Math.max(1,...values.map(([x])=>x));
  const ymax = Math.max(1,...values.map(([,y])=>y));
  const x = (n:number) => 38 + 244 * n / xmax;
  const y = (n:number) => 131 - 112 * n / ymax;
  const line = (items:Array<[number,number]>) => items.map(([a,b])=>x(a)+","+y(b)).join(" ");
  return <figure className="focus-graph">
    <svg viewBox="0 0 310 168" role="img" aria-label={graphLabel}>
      <path d="M38 6V131H293 M38 75H290 M38 19H290" fill="none" stroke="#bfd3c6"/>
      <text x="34" y="23" textAnchor="end">{number.format(ymax/(unit==="₽"?1000:1))}</text>
      <text x="36" y="146">0</text><text x="282" y="146" textAnchor="end">{number.format(xmax)}</text>
      <polyline points={line(data)} fill="none" stroke="#497b29" strokeWidth="3" strokeLinejoin="round"/>
      {second&&<polyline points={line(second)} fill="none" stroke="#34786c" strokeWidth="2.6" strokeDasharray="5 3"/>}
      {point&&<circle cx={x(point[0])} cy={y(point[1])} r="5" fill="#b0d721" stroke="#244734" strokeWidth="2"/>}
      <text x="5" y="154">{yLabel}</text><text x="284" y="160" textAnchor="end">{xLabel}</text>
    </svg>
    <figcaption>{graphLabel}</figcaption>
  </figure>;
}

function Summary({items}:{items:Array<[string,string]>}){
  return <dl className="focus-stats">{items.map(([label,value])=><div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>;
}

export function FinanceModel({kind,draft,onChange}:{kind:ModelName;draft?:ModelDraft;onChange:(draft:ModelDraft)=>void}) {
  const prefix=useId();
  const values=Object.fromEntries(inputs[kind].map(([key,,min,max,step,initial])=>{
    const value=draft?.values[key];
    return [key,value!==undefined && value>=min && value<=max && (value-min)%step===0 ? value : initial];
  }));
  const method=draft?.method==="declining"?"declining":"annuity";
  const {amount,rate,years,total,essential,flexible,reserve,target,deposit,months,other,fee,supply,demand}=values;
  const budget=kind==="budget"?allocation(total,essential,reserve,flexible,target):undefined;
  const inflation=kind==="inflation"?purchasingPower(amount,rate,years):undefined;
  const savings=kind==="saving"?growth(amount,deposit,rate,years):undefined;
  const offer=kind==="loan"?loan(amount,rate,months,0,method):undefined;
  const alternative=kind==="loan"?loan(amount,other,months,fee,method):undefined;
  const market=kind==="market"?equilibrium(demand,supply):undefined;
  const segment=(value:number)=>Math.max(0, Math.min(100, 100*value/(total||1)));
  const must=segment(essential), saved=segment(essential+reserve), spend=segment(essential+reserve+flexible);

  return <section className="focus-model" aria-labelledby={prefix+"title"}>
    <header><span>Финансовая модель</span><h3 id={prefix+"title"}>{names[kind]}</h3><p>{assumptions[kind]}</p></header>
    <p className="focus-live" aria-live="polite">
      {budget&&<>Остаток <strong>{rub(budget.remaining)}</strong></>}
      {inflation&&<>Покупательная способность <strong>{rub(inflation.real)}</strong></>}
      {savings&&<>Итоговый капитал <strong>{rub(savings.balance)}</strong></>}
      {offer&&alternative&&<>Вернёшь всего <strong>{rub(offer.total)} и {rub(alternative.total)}</strong></>}
      {market&&<>Равновесная цена <strong>{number.format(market.price)}</strong></>}
    </p>
    <div className="focus-model-grid">
      <div className="focus-controls">
        {inputs[kind].map(([id,label,min,max,step,,suffix])=><label key={id} htmlFor={prefix+id}>
          <span>{label}<output id={prefix+id+"value"}>{number.format(values[id])} {suffix}</output></span>
          <input type="range" id={prefix+id} min={min} max={max} step={step} value={values[id]}
            aria-valuetext={number.format(values[id])+" "+suffix} onChange={event=>onChange({values:{...values,[id]:Number(event.target.value)},method})}/>
        </label>)}
        {kind==="loan"&&<label>Вид платежей<select value={method} onChange={event=>onChange({values,method:event.target.value==="annuity"?"annuity":"declining"})}>
          <option value="annuity">Равные платежи</option><option value="declining">Погашение равными долями</option>
        </select></label>}
      </div>
      <div className="focus-model-result">
        {budget&&<>
          <div className="focus-donut" role="img" aria-label="Обязательное, накопления, другие расходы и остаток"
            style={{background:`conic-gradient(#2d6249 0 ${must}%, #bbdf36 ${must}% ${saved}%, #7cc0ac ${saved}% ${spend}%, #e1eee6 ${spend}% 100%)`}}>
              <span>{rub(total)}</span>
          </div>
          <Summary items={[["Обязательное",rub(essential)],["Накопления",rub(reserve)],["Другие траты",rub(flexible)],["Остаток",rub(budget.remaining)]]}/>
          <p>{budget.remaining<0?"Расходы и накопления превышают доступную сумму.":budget.reaches?"Запланированная сумма покрывает цель.":"До цели не хватает "+rub(target-reserve)+"."}</p>
        </>}
        {inflation&&<>
          <Summary items={[["Корзина сегодня",rub(amount)],["Та же корзина через "+years+" г.",rub(inflation.futureCost)],
            ["Покупательная способность суммы",rub(inflation.real)]]}/>
          <p>Будущая стоимость = цена сегодня × (1 + инфляция) ^ срок.</p>
        </>}
        {savings&&<>
          <Curve data={savings.timeline.map(point=>[point.year,point.balance])} second={savings.timeline.map(point=>[point.year,point.principal])}
            graphLabel="Капитал и собственные взносы" xLabel="Годы" yLabel="тыс. ₽" unit="₽"/>
          <Summary items={[["Капитал",rub(savings.balance)],["Свои средства",rub(savings.principal)],["Проценты",rub(savings.interest)]]}/>
        </>}
        {offer&&alternative&&<>
          {([["А",offer],["Б",alternative]] as const).map(([name,item])=>(
            <div className="focus-offer" key={name}><h4>Предложение {name}</h4><Summary items={[
              ["Первый платёж",rub(item.first)],["Последний платёж",rub(item.last)],
              ["Вернёшь всего",rub(item.total)],["Переплата",rub(item.excess)]]}/></div>))}
          <p>{offer.total===alternative.total?"Итого одинаково.":`Предложение ${offer.total<alternative.total?"А":"Б"} дешевле на ${rub(Math.abs(offer.total-alternative.total))}.`}</p>
        </>}
        {market&&<>
          <Curve data={[[0,demand/2],[demand,0]]} second={[[supply,0],[demand,(demand-supply)/2]]}
            point={[market.quantity,market.price]} graphLabel="Спрос, предложение и точка равновесия" xLabel="Количество" yLabel="Цена"/>
          <Summary items={[["Равновесная цена",number.format(market.price)],["Количество",number.format(market.quantity)]]}/>
        </>}
      </div>
    </div>
  </section>;
}
