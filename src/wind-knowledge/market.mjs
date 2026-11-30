import { roundMoney } from "./finance.mjs";

export const companies = [
  { id: "cedar", name: "Кедр Схемы", sector: "Технологии", price: 210, quantity: 90, unitPrice: 72, unitCost: 30, fixed: 600, debt: 3000 },
  { id: "shelf", name: "Северная Полка", sector: "Розница", price: 145, quantity: 140, unitPrice: 34, unitCost: 22, fixed: 300, debt: 800 },
  { id: "line", name: "Цех Линия", sector: "Производство", price: 135, quantity: 100, unitPrice: 48, unitCost: 31, fixed: 400, debt: 1700 },
  { id: "light", name: "Световой Контур", sector: "Энергетика", price: 185, quantity: 85, unitPrice: 56, unitCost: 25, fixed: 650, debt: 2100 },
  { id: "trail", name: "Тихий Путь", sector: "Транспорт", price: 118, quantity: 110, unitPrice: 43, unitCost: 27, fixed: 370, debt: 1100 },
];

export const rounds = [
  { name: "Исходный квартал", description: "Сопоставь пять отраслей и условия облигации.", rate: 4, inflation: 0, demand: {}, costs: {} },
  { name: "Дороже топливо", description: "Подорожали перевозки и материалы. Часть энергетических затрат тоже выросла.", rate: 4, inflation: 2, demand: {}, costs: { trail: 1.4, line: 1.16, light: 1.08 } },
  { name: "Сезон покупок", description: "Розница получила больше заказов, а транспорт перевозит больше товаров.", rate: 4, inflation: 1, demand: { shelf: 1.3, trail: 1.14 }, costs: {} },
  { name: "Рост ставки", description: "Дороже обслуживать модельный заем. При прежнем купоне цена облигации снижается.", rate: 9, inflation: 2, demand: {}, costs: {} },
  { name: "Слабые заказы", description: "Спрос снизился в нескольких отраслях. Постоянные расходы остались.", rate: 7, inflation: 1, demand: { cedar: .68, shelf: .86, line: .73, trail: .9 }, costs: {} },
  { name: "Обновление станков", description: "Новая технология снизила затраты на одно изделие в производстве.", rate: 6, inflation: 1, demand: { line: 1.1 }, costs: { line: .73 } },
];

export const startingPortfolio = { step: 0, cash: 10_000, positions: {}, payouts: 0, fees: 0 };
export const tradeFee = 2;
const bond = { id: "bond", name: "Городская учебная облигация", sector: "Облигации" };
const allIds = [...companies.map(({ id }) => id), bond.id];

function accounts(company, event) {
  const quantity = Math.round(company.quantity * (event.demand[company.id] ?? 1));
  const revenue = quantity * company.unitPrice;
  const costs = Math.round(quantity * company.unitCost * (event.costs[company.id] ?? 1) + company.fixed + company.debt * event.rate / 100);
  return { quantity, revenue, costs, profit: revenue - costs };
}

export function quotesAt(step) {
  const event = rounds[step];
  const stocks = companies.map((company) => {
    const current = accounts(company, event);
    const baseProfit = accounts(company, rounds[0]).profit;
    const profitChange = (current.profit - baseProfit) / Math.max(1, Math.abs(baseProfit));
    return {
      ...company, ...current,
      price: Math.max(1, Math.round(company.price * (1 + .65 * profitChange))),
      payout: Math.floor(Math.max(0, current.profit) / 1000),
    };
  });
  return [...stocks, { ...bond, price: Math.round(102 / (1 + event.rate / 100)), payout: 2 }];
}

export function readPortfolio(value) {
  if (!value || !Number.isInteger(value.step) || value.step < 0 || value.step >= rounds.length
    || !Number.isSafeInteger(value.cash) || value.cash < 0 || !Number.isSafeInteger(value.payouts)
    || value.payouts < 0 || !Number.isSafeInteger(value.fees) || value.fees < 0) return startingPortfolio;
  const positions = {};
  for (const id of allIds) {
    const held = value.positions?.[id];
    if (Number.isSafeInteger(held) && held > 0 && held <= 10_000) positions[id] = held;
  }
  return { step: value.step, cash: value.cash, positions, payouts: value.payouts, fees: value.fees };
}

export function trade(portfolio, id, quantity, direction) {
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > 100 || !["buy", "sell"].includes(direction)) return portfolio;
  const instrument = quotesAt(portfolio.step).find((item) => item.id === id);
  if (!instrument) return portfolio;
  const units = portfolio.positions[id] ?? 0;
  const sign = direction === "buy" ? 1 : -1;
  const nextCash = portfolio.cash - sign * quantity * instrument.price - tradeFee;
  const nextUnits = units + sign * quantity;
  if (nextCash < 0 || nextUnits < 0 || nextUnits > 10_000) return portfolio;
  return {
    ...portfolio, cash: nextCash, fees: portfolio.fees + tradeFee,
    positions: { ...portfolio.positions, [id]: nextUnits },
  };
}

export function nextRound(portfolio) {
  if (portfolio.step >= rounds.length - 1) return portfolio;
  const step = portfolio.step + 1;
  const payout = quotesAt(step).reduce((sum, { id, payout }) => sum + payout * (portfolio.positions[id] ?? 0), 0);
  return { ...portfolio, step, cash: portfolio.cash + payout, payouts: portfolio.payouts + payout };
}

export function portfolioStats(portfolio) {
  const holdings = quotesAt(portfolio.step).map((quote) => ({
    id: quote.id, value: quote.price * (portfolio.positions[quote.id] ?? 0),
  }));
  const invested = holdings.reduce((sum, { value }) => sum + value, 0);
  const nominal = portfolio.cash + invested;
  const index = rounds.slice(1, portfolio.step + 1).reduce((product, event) => product * (1 + event.inflation / 100), 1);
  return {
    invested, nominal, real: roundMoney(nominal / index), index: roundMoney(index * 100),
    sectors: holdings.filter(({ id, value }) => id !== "bond" && value > 0).length,
    concentration: invested ? roundMoney(Math.max(...holdings.map(({ value }) => value)) / invested * 100) : 0,
  };
}

export function marketSnapshot(price, boost, inputCost) {
  const demand = Math.max(0, 154 + boost - 2 * price);
  const supply = Math.max(0, 24 + 2 * (price - inputCost));
  const sold = Math.min(demand, supply);
  return { demand, supply, sold, revenue: sold * price, profit: sold * (price - inputCost) - 90 };
}
