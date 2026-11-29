import type { ExpenseCategory } from "./transactions";

export const budgetCategories: { category: ExpenseCategory; amount: number; color: string }[] = [
  { category: "groceries", amount: 8640, color: "var(--chart-groceries)" },
  { category: "shopping", amount: 6420, color: "var(--chart-shopping)" },
  { category: "transport", amount: 2580, color: "var(--chart-transport)" },
  { category: "cafe", amount: 2360, color: "var(--chart-cafe)" },
  { category: "subscriptions", amount: 1700, color: "var(--chart-subscriptions)" },
];

const income = 38400;
const expenses = budgetCategories.reduce((sum, entry) => sum + entry.amount, 0);
const openingBalance = 17820;

export const budget = {
  month: "Ноябрь",
  income,
  expenses,
  monthBalance: income - expenses,
  available: openingBalance + income - expenses,
  subscriptionLimit: 1500,
  subscriptionExpenses: budgetCategories.find(({ category }) => category === "subscriptions")!.amount,
};

export const goals = [
  { id: "headphones", name: "Наушники", saved: 6200, target: 10000 },
  { id: "trip", name: "Поездка", saved: 8400, target: 18000 },
] as const;
