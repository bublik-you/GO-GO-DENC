import { useState } from "react";
import { useLocalStorage } from "../../wind/hooks/useLocalStorage";
import { marketSnapshot, nextRound, portfolioStats, quotesAt, readPortfolio, rounds, startingPortfolio, trade, tradeFee } from "../market.mjs";
import { Sources } from "./Sources";

const numeric = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 2 });
const format = (value: number) => numeric.format(value);

export function MarketLab() {
  const [price, setPrice] = useState(40);
  const [boost, setBoost] = useState(0);
  const [cost, setCost] = useState(25);
  const result = marketSnapshot(price, boost, cost);
  const controls = [
    { label: "Цена", value: price, set: setPrice, min: 20, max: 65 },
    { label: "Изменение спроса", value: boost, set: setBoost, min: -20, max: 50 },
    { label: "Затраты на единицу", value: cost, set: setCost, min: 15, max: 48 },
  ];
  return (
    <section className="knowledge-lab" aria-label="Виртуальный рынок">
      <h3>Рынок учебной ярмарки</h3>
      <div className="lab-sliders">
        {controls.map(({ label, value, set, min, max }) => (
          <label key={label}><span>{label}</span><strong>{value}</strong>
            <input type="range" min={min} max={max} value={value} onChange={(event) => set(+event.target.value)} />
          </label>
        ))}
      </div>
      <div className="lab-bars" aria-label="Сравнение спроса и предложения">
        {([["Спрос", result.demand], ["Предложение", result.supply]] as const).map(([label, value]) => (
          <div key={label}><span>{label} <strong>{value}</strong></span><meter max={175} value={value} aria-label={label} /></div>
        ))}
      </div>
      <p aria-live="polite">Продано {result.sold} · Выручка {format(result.revenue)} · Прибыль {format(result.profit)} баллов</p>
      <details><summary>Правила модели</summary>
        <p>Спрос = 154 + изменение спроса − 2 × цена. Предложение = 24 + 2 × (цена − затраты на единицу). Отрицательные количества считаются нулём. Продажи ограничены меньшей величиной. Постоянные затраты составляют 90 баллов.</p>
      </details>
      <Sources ids={["market", "cost"]} />
    </section>
  );
}

export function ExchangeLab() {
  const [portfolio, setPortfolio] = useLocalStorage("denc.learning.exchange", startingPortfolio, readPortfolio);
  const [selected, setSelected] = useState("cedar");
  const [units, setUnits] = useState("1");
  const quotes = quotesAt(portfolio.step);
  const quote = quotes.find(({ id }) => id === selected)!;
  const event = rounds[portfolio.step];
  const stats = portfolioStats(portfolio);
  const quantity = Number(units);
  const held = portfolio.positions[selected] ?? 0;
  const valid = Number.isInteger(quantity) && quantity > 0 && quantity <= 100;
  const final = portfolio.step === rounds.length - 1;
  const prices = rounds.slice(0, portfolio.step + 1).map((_, step) => quotesAt(step).find(({ id }) => id === selected)!.price);
  const maxPrice = Math.max(...prices) * 1.12;
  const points = prices.map((price, i) => `${16 + i * 49},${82 - price / maxPrice * 62}`).join(" ");
  const previous = prices.at(-2);
  const holdings = quotes.filter(({ id }) => portfolio.positions[id] > 0);

  return (
    <section className="knowledge-lab exchange-lab" aria-label="Учебная биржа">
      <header><h3>Учебная биржа</h3><p>Вымышленные компании, виртуальные баллы и шесть учебных кварталов.</p></header>
      <div className="lab-event"><strong>{event.name}</strong><p>{event.description}</p>
        <span>Условная ставка {event.rate}% · изменение цен {event.inflation}%</span>
      </div>
      <dl className="lab-stats">
        <div><dt>Свободно</dt><dd>{format(portfolio.cash)}</dd></div>
        <div><dt>Итог портфеля</dt><dd>{format(stats.nominal)}</dd></div>
        <div><dt>В ценах начала</dt><dd>{format(stats.real)}</dd></div>
      </dl>
      <p className="lab-note">Результат с начала игры {format(stats.nominal - startingPortfolio.cash)} баллов · Изменение цен {format(stats.index - 100)}%</p>
      <label className="knowledge-field">Учебный актив
        <select value={selected} onChange={(event) => setSelected(event.target.value)}>
          {quotes.map(({ id, name, price }) => <option key={id} value={id}>{name} · {price} баллов</option>)}
        </select>
      </label>
      <div className="lab-chart">
        <svg viewBox="0 0 278 90" role="img" aria-label={`Цена по кварталам: ${prices.join(", ")}`}>
          <path d="M12 22h252M12 50h252M12 78h252" stroke="currentColor" strokeOpacity=".24" />
          <polyline points={points} fill="none" stroke="#c8ff00" strokeWidth="3.5" strokeLinejoin="round" />
          <circle cx={16 + (prices.length - 1) * 49} cy={82 - prices.at(-1)! / maxPrice * 62} r="4" fill="#c8ff00" />
        </svg>
        <p>{quote.sector} · Цена {quote.price} · В портфеле {held}</p>
        {previous !== undefined && <p>За квартал {format((quote.price / previous - 1) * 100)}%</p>}
      </div>
      {"profit" in quote
        ? <p className="lab-note">Выручка {format(quote.revenue!)} · Издержки {format(quote.costs!)} · Прибыль {format(quote.profit!)}. Выплата на акцию по правилам квартала {quote.payout}.</p>
        : <p className="lab-note">Номинал 100, модельный купон 2 за квартал. Цена меняется при смене условной ставки.</p>}
      <label className="knowledge-field trade-quantity">Количество
        <input type="number" min="1" max="100" step="1" value={units} onChange={(input) => setUnits(input.target.value)} />
      </label>
      <div className="knowledge-actions">
        <button type="button" disabled={!valid || quantity * quote.price + tradeFee > portfolio.cash}
          onClick={() => setPortfolio((previous) => trade(previous, selected, quantity, "buy"))}>Купить виртуально</button>
        <button type="button" disabled={!valid || quantity > held}
          onClick={() => setPortfolio((previous) => trade(previous, selected, quantity, "sell"))}>Продать виртуально</button>
      </div>
      <p aria-live="polite">Отраслей {stats.sectors} · Крупнейшая доля {format(stats.concentration)}% · Выплаты {format(portfolio.payouts)} · Комиссии {format(portfolio.fees)}</p>
      {holdings.length > 0 && <details className="knowledge-preview"><summary>Распределение активов</summary>
        <ul className="lab-bars">{holdings.map(({ id, name, price }) => {
          const share = price * portfolio.positions[id] / stats.invested * 100;
          return <li key={id}><span>{name} · {format(share)}%</span><meter aria-label={name} value={share} max={100} /></li>;
        })}</ul>
        <p>Доли рассчитаны среди активов. Сравни отрасли и попробуй событие, которое влияет сразу на несколько компаний.</p>
      </details>}
      <div className="knowledge-actions">
        <button className="primary-button" type="button" disabled={final}
          onClick={() => setPortfolio(nextRound)}>{final ? "Все события пройдены" : "Следующий квартал"}</button>
        <button type="button" onClick={() => setPortfolio(startingPortfolio)}>Начать новый опыт</button>
      </div>
      <details><summary>Как считаются результаты</summary>
        <p>Выручка = объем × цена товара. Издержки включают переменную часть, постоянные расходы и проценты на условный долг. Оценка акции меняется на 65% относительного изменения прибыли от исходного квартала. Цена облигации = 102 ÷ (1 + ставка). Комиссия за операцию — 2 балла. Реальная оценка делится на накопленный индекс цен.</p>
      </details>
      <Sources ids={["stocks", "bonds", "market", "price"]} />
    </section>
  );
}
