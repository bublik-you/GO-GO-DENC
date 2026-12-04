import { conceptById } from "../../wind-knowledge/catalog";
import { searchConcepts } from "../../wind-knowledge/search";
import type { CurriculumTopic } from "../../wind-knowledge/types";
import { getCategoryBudget } from "../data/budget";
import { formatRubles, transactionCategories, type Transaction } from "../data/transactions";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import type { WindReply } from "../voice/windApi";
import { classifyWindMessage, localWindLine } from "./windConversation.mjs";

export type WindChatContext = { type: "transaction"; transaction: Transaction }
  | { type: "lesson"; title: string; topic?: CurriculumTopic }
  | { type: "goal"; name: string; saved: number; target: number };

const local = (text: string): WindReply => ({ text, conceptIds: [], source: "local" });

export function contextGreeting(context: WindChatContext | undefined) {
  switch (context?.type) {
    case "transaction": return `Можем обсудить демо-операцию «${context.transaction.name}» и её место в бюджете.`;
    case "lesson": return `Хочешь обсудить решение задания «${context.title}» или разобраться со связанным понятием?`;
    case "goal": return `Для цели «${context.name}» отложено ${formatRubles(context.saved)} из ${formatRubles(context.target)}. Можем посчитать шаги до цели.`;
    default: return windMessages.chatWelcome;
  }
}

export function localWindReply(question: string, mode: ControlMode, preferences: WindPreferences, turn: number,
  context?: WindChatContext, previousId?: string): { reply: WindReply; remote?: boolean; protected?: boolean } {
  const intent = classifyWindMessage(question, Boolean(previousId));
  if (intent === "urgent" || intent === "private") return { reply: local(localWindLine(intent)), protected: true };
  if (/^(?:что было сегодня|сводка(?: за сегодня)?|отч[её]т(?: за сегодня)?)[\s!?.,]*$/i.test(question.trim())) {
    return { reply: local(preferences.dailyReports ? windMessages.dailyReport : "Ежедневные сводки выключены. Историю можно открыть на главном экране.") };
  }
  if (context?.type === "transaction" && /^(?:разбери|разобрать) (?:эту )?операцию[.!?]?$/i.test(question)) {
    const { transaction } = context;
    const amount = formatRubles(transaction.amount);
    if (transaction.category === "income") return { reply: local(`Пополнение на ${amount} есть в демо-истории. Можно сначала отметить обязательные расходы, затем решить, сколько отложить.`) };
    const plan = getCategoryBudget(transaction.category);
    const detail = plan ? ` По категории «${transactionCategories[transaction.category]}» ${plan.remaining < 0 ? "превышение на" : "осталось"} ${formatRubles(Math.abs(plan.remaining))}.` : "";
    return { reply: local(`В демо-истории есть покупка на ${amount}.${detail} Сверим её с тем, на что деньги понадобятся до конца месяца?`) };
  }
  if (intent === "app") {
    const text = /(?:какое задание|что пройти)/i.test(question) && preferences.offerTasks ? windMessages.taskReply
      : /голос|микрофон/i.test(question) ? "Открой вкладку «Голос». Запись начинается по кнопке «Начать разговор», когда подключён голосовой сервис."
        : "В «Заданиях» находятся Финансовый город и уроки. Прогресс виден в профиле. Уровень контроля и анимацию можно поменять в настройках.";
    return { reply: local(text) };
  }
  if (intent !== "finance" && intent !== "follow-up") return { reply: local(localWindLine(intent, turn)) };
  const concept = intent === "follow-up" && previousId ? conceptById.get(previousId) : searchConcepts(question, 1)[0];
  if (!concept) return { reply: local(localWindLine("clarify")), remote: true };
  if (intent === "follow-up") return { reply: { ...local(`${concept.example} ${concept.use}`), conceptIds: [concept.id], source: "library" }, remote: true };
  const detail = mode === "supportive" ? concept.example : mode === "demanding" ? `${concept.detail} ${concept.use}` : `${concept.detail} ${concept.mistake}`;
  return { reply: { text: `${concept.summary} ${detail}`, conceptIds: [concept.id], source: "library" }, remote: true };
}
