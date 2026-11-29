export const transactionCategories = {
  cafe: "Кафе и рестораны",
  shopping: "Покупки",
  transport: "Транспорт",
  subscriptions: "Подписки",
  groceries: "Продукты",
  income: "Доход",
} as const;

export type TransactionCategory = keyof typeof transactionCategories;
export type ExpenseCategory = Exclude<TransactionCategory, "income">;

export type Transaction = {
  id: string;
  name: string;
  category: TransactionCategory;
  date: "Сегодня" | "Вчера";
  time: string;
  amount: number;
  type: "expense" | "income";
};

export const transactions: Transaction[] = [
  { id: "cafe", name: "Кофейня", category: "cafe", date: "Сегодня", time: "12:48", amount: 250, type: "expense" },
  { id: "market", name: "Маркетплейс", category: "shopping", date: "Сегодня", time: "10:22", amount: 1490, type: "expense" },
  { id: "metro", name: "Транспорт", category: "transport", date: "Сегодня", time: "08:54", amount: 45, type: "expense" },
  { id: "subscription", name: "Подписка", category: "subscriptions", date: "Вчера", time: "19:30", amount: 399, type: "expense" },
  { id: "grocery", name: "Продукты", category: "groceries", date: "Вчера", time: "17:12", amount: 780, type: "expense" },
  { id: "transfer", name: "Пополнение", category: "income", date: "Вчера", time: "11:02", amount: 5000, type: "income" },
];

const rubles = new Intl.NumberFormat("ru-RU", {
  style: "currency",
  currency: "RUB",
  maximumFractionDigits: 0,
});

export function formatRubles(amount: number) {
  return rubles.format(amount);
}

export function signedAmount(transaction: Transaction) {
  return `${transaction.type === "income" ? "+" : "−"}${formatRubles(transaction.amount)}`;
}

export const transactionAnswerOptions = {
  expense: {
    planned: "Да, была запланирована",
    spontaneous: "Нет, купил спонтанно",
    skip: "Не хочу отвечать",
  },
  income: {
    planned: "Да, ждал пополнение",
    spontaneous: "Нет, оно было неожиданным",
    skip: "Не хочу отвечать",
  },
} as const;

export type TransactionAnswer = keyof typeof transactionAnswerOptions.expense;
export type TransactionAnswers = Partial<Record<string, TransactionAnswer>>;

export function readTransactionAnswers(value: unknown): TransactionAnswers {
  if (typeof value !== "object" || value === null) return {};

  const stored = value as Record<string, unknown>;
  const answers: TransactionAnswers = {};
  for (const { id } of transactions) {
    const answer = stored[id];
    if (answer === "planned" || answer === "spontaneous" || answer === "skip") {
      answers[id] = answer;
    }
  }
  return answers;
}
