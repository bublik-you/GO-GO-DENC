import type { ExpenseCategory } from "./transactions";

export const budgetCategories = [
  { category: "groceries", amount: 8640, limit: 10000, color: "var(--chart-groceries)" },
  { category: "shopping", amount: 6420, limit: 7000, color: "var(--chart-shopping)" },
  { category: "transport", amount: 2580, limit: 3100, color: "var(--chart-transport)" },
  { category: "cafe", amount: 2360, limit: 3200, color: "var(--chart-cafe)" },
  { category: "subscriptions", amount: 1700, limit: 1500, color: "var(--chart-subscriptions)" },
] satisfies { category: ExpenseCategory; amount: number; limit: number; color: string }[];

export function getCategoryBudget(category: ExpenseCategory) {
  // Monthly demo totals already include the entries shown in card history.
  const item = budgetCategories.find((entry) => entry.category === category);
  return item && { ...item, remaining: item.limit - item.amount };
}

export const overBudgetCategories = budgetCategories.filter(({ amount, limit }) => amount > limit);

const income = 38400;
const expenses = budgetCategories.reduce((sum, entry) => sum + entry.amount, 0);
const openingBalance = 17820;

export const budget = {
  month: "Ноябрь",
  income,
  expenses,
  monthBalance: income - expenses,
  available: openingBalance + income - expenses,
};

export const goals = [
  { id: "headphones", name: "Наушники", saved: 6200, target: 10000 },
  { id: "trip", name: "Поездка", saved: 8400, target: 18000 },
] as const;
