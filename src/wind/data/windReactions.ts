import { getCategoryBudget } from "./budget";
import { formatRubles, transactionCategories, type ExpenseCategory, type Transaction } from "./transactions";
import { getControlMode, type ControlMode, type WindPreferences } from "./wind";

export type WindEmotion =
  | "calm" | "curious" | "thinking" | "doubtful" | "happy"
  | "surprised" | "concerned" | "serious" | "angry" | "celebrate";

export type WindEffect = "sun" | "question" | "alert" | "plus" | "thought";

export type WindEvent =
  | { type: "purchase"; transaction: Transaction; planned: boolean }
  | { type: "income"; transaction: Transaction }
  | { type: "budget"; category: ExpenseCategory }
  | { type: "lesson"; id: string; name: string };

export type WindReaction = {
  emotion: WindEmotion;
  effect?: WindEffect;
  message: string;
  priority: number;
  category?: ExpenseCategory;
  overBudget?: boolean;
};

export const reactionDuration = 4400;

export function windEventKey(event: WindEvent) {
  switch (event.type) {
    case "purchase": return `purchase:${event.transaction.id}:${event.planned}`;
    case "income": return `income:${event.transaction.id}`;
    case "budget": return `budget:${event.category}`;
    case "lesson": return `lesson:${event.id}`;
  }
}

function budgetReaction(category: ExpenseCategory, mode: ControlMode): WindReaction | undefined {
  const plan = getCategoryBudget(category);
  if (!plan || plan.remaining >= 0) return;

  const overrun = formatRubles(-plan.remaining);
  const name = transactionCategories[category];
  const nextStep = mode === "maximum"
    ? "Сверим оставшиеся покупки и решим, какие можно перенести."
    : mode === "demanding"
      ? "Проверь, какие траты этой категории ещё запланированы."
      : "Хочешь сверить план на оставшуюся часть месяца?";

  return {
    emotion: mode === "maximum" ? "angry" : mode === "demanding" ? "serious" : "concerned",
    effect: "alert", priority: 4, category, overBudget: true,
    message: `${name} на ${overrun} выше лимита. ${nextStep}`,
  };
}

function purchaseReaction(transaction: Transaction, planned: boolean, mode: ControlMode, preferences: WindPreferences):
  WindReaction | undefined {
  if (!preferences.purchaseQuestions || transaction.type !== "expense" || transaction.category === "income") return;
  const { category, amount } = transaction;
  const plan = getCategoryBudget(category);

  if (planned) {
    if (plan && plan.remaining >= 0) {
      return { emotion: "happy", effect: "sun", priority: 1, message: "Покупка была в плане, и по категории есть запас." };
    }
    return;
  }
  if (!preferences.analyzeUnplanned) return;
  if (preferences.budgetAlerts) {
    const warning = budgetReaction(category, mode);
    if (warning) return warning;
  }
  if (!plan || plan.remaining < 0) {
    return {
      emotion: "thinking", effect: "thought", priority: 2,
      message: "Какой лимит ты хотел оставить для этой категории? С ним будет проще оценить покупку.",
    };
  }

  const nearLimit = plan.remaining <= plan.limit * 0.1;
  const material = amount >= plan.limit * 0.15;
  const remaining = formatRubles(plan.remaining);
  if (mode === "maximum" && nearLimit && material) {
    return {
      emotion: "angry", effect: "alert", priority: 3, category,
      message: `Покупка вне плана. Осталось ${remaining}. Сверим будущие покупки и решим, какие можно перенести?`,
    };
  }
  if (mode === "demanding" || mode === "maximum") {
    return {
      emotion: nearLimit ? "serious" : "doubtful", effect: nearLimit ? "alert" : "question", priority: 2,
      category: nearLimit ? category : undefined,
      message: nearLimit
        ? `Покупка вне плана. В категории осталось ${remaining}. Сверим сумму с ближайшими покупками?`
        : `Покупка вне плана. В категории ещё ${remaining}. Сравним с тем, что ты собирался купить?`,
    };
  }
  return {
    emotion: "surprised", effect: "question", priority: 2,
    message: getControlMode("supportive").preview,
  };
}

export function reactionFor(event: WindEvent, mode: ControlMode, preferences: WindPreferences): WindReaction | undefined {
  if (preferences.assistantOff) return;
  switch (event.type) {
    case "purchase": return purchaseReaction(event.transaction, event.planned, mode, preferences);
    case "budget": return preferences.budgetAlerts ? budgetReaction(event.category, mode) : undefined;
    case "income": return preferences.purchaseQuestions ? {
      emotion: "curious", effect: "plus", priority: 1,
      message: `Демо-пополнение ${formatRubles(event.transaction.amount)}. Распределим сумму между расходами, накоплениями и целями?`,
    } : undefined;
    case "lesson": return {
      emotion: "celebrate", effect: "sun", priority: 2,
      message: `Урок «${event.name}» пройден. Результат уже в профиле!`,
    };
  }
}
