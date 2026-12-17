import { isCents, localLedgerDate, summarizeLedger, type LedgerEntry } from "./ledger";

export type Wallet = { id: string; name: string };
export type SavingsGoal = { id: string; name: string; target: number; saved: number };
export type FinancePlan = { wallets: Wallet[]; goals: SavingsGoal[]; limits: Record<string, number> };
export const mainWallet = { id: "main", name: "Основной" };
export const emptyPlan: FinancePlan = { wallets: [], goals: [], limits: {} };

function namedItem(value: unknown): value is Wallet {
  return typeof value === "object" && !!value && "id" in value && typeof value.id === "string"
    && /^[a-f0-9]{32}$/.test(value.id) && "name" in value && typeof value.name === "string"
    && !!value.name.trim() && value.name.length <= 40;
}

export function readFinancePlan(value: unknown): FinancePlan {
  if (!value || typeof value !== "object") return emptyPlan;
  const { wallets, goals, limits } = value as Partial<FinancePlan>;
  return {
    wallets: Array.isArray(wallets) ? wallets.filter(namedItem) : [],
    goals: Array.isArray(goals) ? goals.filter((goal) =>
      namedItem(goal) && isCents(goal.target) && goal.target > 0 && isCents(goal.saved)) : [],
    limits: Object.fromEntries(Object.entries(limits ?? {}).filter(([month, limit]) =>
      /^\d{4}-(0[1-9]|1[0-2])$/.test(month) && isCents(limit) && limit > 0)),
  };
}

export function inWallet(entries: LedgerEntry[], id: string) {
  return id ? entries.filter((entry) => (entry.walletId ?? mainWallet.id) === id) : entries;
}

type Hint = { topic: "budget" | "savings" | "habits"; reason: string };

// Called only after opting in. Recommendations deliberately contain no amounts or descriptions.
export function financeHint(entries: readonly LedgerEntry[], plan: FinancePlan, now = new Date()): Hint | undefined {
  const today = localLedgerDate(now);
  const recent = entries.filter(({ date }) => date <= today);
  const month = today.slice(0, 7);
  const current = recent.filter(({ date }) => date.startsWith(month));
  const summary = summarizeLedger(current);
  if (summary.expenseCount >= 3 && summary.expenses > plan.limits[month]) {
    return { topic: "budget", reason: "Записанные расходы за месяц превысили твой лимит. Потренируемся распределять бюджет." };
  }
  const spontaneous = current.filter(({ unplanned }) => unplanned);
  if (spontaneous.length >= 3 && new Set(spontaneous.map(({ date }) => date)).size >= 2) {
    return { topic: "habits", reason: "В этом месяце ты несколько раз отмечал покупки вне плана. Разберём, когда помогает пауза." };
  }
  // Compare only completed, adjacent months with records on each side.
  const history = [1, 2, 3].map((offset) => {
    const key = localLedgerDate(new Date(now.getFullYear(), now.getMonth() - offset, 1)).slice(0, 7);
    return summarizeLedger(recent.filter(({ date }) => date.startsWith(key)));
  });
  const amounts = history.map(({ income }) => income);
  if (amounts.every((sum) => sum > 0) && Math.max(...amounts) >= Math.min(...amounts) * 1.4) {
    return { topic: "budget", reason: "Поступления в записях за три прошлых месяца заметно различаются. Попробуй планирование при переменном доходе." };
  }
  if (history.every(({ income, expenseCount }) => income > 0 && expenseCount >= 3)
    && plan.goals.length && plan.goals.every(({ saved }) => saved === 0)) {
    return { topic: "savings", reason: "В целях пока нет отметок о накоплениях. Разберём, как начать с небольшого резерва." };
  }
}
