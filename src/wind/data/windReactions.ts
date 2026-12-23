import { getCategoryBudget } from "./budget";
import type { CurriculumTopic } from "../../wind-knowledge/types";
import type { WindIntent } from "../behavior/windConversation.mjs";
import { formatRubles, transactionCategories, type ExpenseCategory, type Transaction } from "./transactions";
import { getControlMode, type ControlMode, type WindPreferences } from "./wind";

export type WindEmotion =
  | "neutral" | "encouraging" | "proud" | "playful" | "calm" | "curious" | "thinking" | "doubtful" | "happy"
  | "surprised" | "concerned" | "serious" | "angry" | "celebrate" | "resting" | "listening";

export type WindEffect = "sun";
export type WindGesture = "none" | "nod" | "ponder" | "celebrate" | "tilt" | "point" | "cross" | "wave" | "listen" | "explain" | "walk";
export type WindChatPhase = "idle" | "welcome" | "attentive" | "thinking" | "reply";

export type WindEvent =
  | { type: "purchase"; transaction: Transaction; planned: boolean }
  | { type: "income"; transaction: Transaction }
  | { type: "budget"; category: ExpenseCategory }
  | { type: "lesson"; id: string; name: string; correct?: boolean; difficult?: boolean }
  | { type: "topic"; topic: CurriculumTopic }
  | { type: "goal"; name: string; saved: number; target: number }
  | { type: "welcome" }
  | { type: "profile"; xp: number }
  | { type: "settings" };

export type WindReaction = {
  emotion: WindEmotion;
  effect?: WindEffect;
  gesture?: WindGesture;
  message: string;
  priority: number;
  category?: ExpenseCategory;
  overBudget?: boolean;
};

export const reactionDuration = 5500;

const topicMessages: Record<CurriculumTopic, string> = {
  budget: "Здесь можно распределить расходы и проверить, что останется до следующего поступления.",
  habits: "Можно сравнить цену по акции с другими предложениями и разобрать, что повлияло на решение.",
  savings: "Выбери сумму и срок. Посмотрим, какой регулярный взнос приблизит к цели.",
  banking: "Здесь можно разобраться во вкладах, картах и банковских условиях.",
  credit: "Сравним полную стоимость кредита и выясним, как платежи влияют на доступный бюджет.",
  investing: "На учебной бирже можно проверить, как события влияют на цены акций и облигаций.",
  taxes: "Здесь разберёмся, чем отличаются доход, налог и сумма после удержания.",
  security: "Потренируйся узнавать подозрительные сообщения и проверять, кто их отправил.",
};

const replyEmotions: Partial<Record<WindIntent, WindEmotion>> = {
  greet: "happy", thanks: "happy", mood: "happy", farewell: "calm", support: "concerned",
  finance: "curious", "follow-up": "curious", private: "serious", urgent: "concerned", redirect: "doubtful", practice: "curious",
};

export function windReplyEmotion(intent: WindIntent): WindEmotion {
  return replyEmotions[intent] ?? "calm";
}

export function conversationPose(phase: WindChatPhase, replyEmotion: WindEmotion):
  { emotion: WindEmotion; gesture?: WindGesture } {
  if (phase === "idle") return { emotion:"neutral" };
  if (phase === "thinking") return { emotion: "thinking" };
  if (phase === "attentive") return { emotion: "listening", gesture: "listen" };
  if (phase === "welcome") return { emotion: "happy", gesture: "wave" };
  return { emotion: replyEmotion, gesture: replyEmotion === "curious" ? "explain" : undefined };
}

export function lessonPose(correct: boolean | undefined, difficult = false): Pick<WindReaction, "emotion" | "effect" | "gesture"> {
  if (correct === undefined) return { emotion: "listening", gesture: "listen" };
  return correct ? { emotion: difficult ? "celebrate" : "happy", effect: "sun" } : { emotion: "thinking" };
}

export function windEventKey(event: WindEvent) {
  switch (event.type) {
    case "purchase": return `purchase:${event.transaction.id}:${event.planned}`;
    case "income": return `income:${event.transaction.id}`;
    case "budget": return `budget:${event.category}`;
    case "lesson": return `lesson:${event.id}:${event.correct !== false}`;
    case "topic": return `topic:${event.topic}`;
    case "goal": return `goal:${event.name}:${event.saved}`;
    default: return event.type;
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
    gesture: mode === "supportive" ? "point" : "cross", priority: 4, category, overBudget: true,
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
      emotion: "thinking", priority: 2,
      message: "Какой лимит ты хотел оставить для этой категории? С ним будет проще оценить покупку.",
    };
  }

  const nearLimit = plan.remaining <= plan.limit * 0.1;
  const material = amount >= plan.limit * 0.15;
  const remaining = formatRubles(plan.remaining);
  if (mode === "maximum" && nearLimit && material) {
    return {
      emotion: "serious", gesture: "point", priority: 3, category,
      message: `Покупка вне плана. Осталось ${remaining}. Сверим будущие покупки и решим, какие можно перенести?`,
    };
  }
  if (mode === "demanding" || mode === "maximum") {
    return {
      emotion: "thinking", gesture: nearLimit ? "point" : undefined, priority: 2,
      category: nearLimit ? category : undefined,
      message: nearLimit
        ? `Покупка вне плана. В категории осталось ${remaining}. Сверим сумму с ближайшими покупками?`
        : `Покупка вне плана. В категории ещё ${remaining}. Сравним с тем, что ты собирался купить?`,
    };
  }
  return {
    emotion: "surprised", priority: 2,
    message: `Эта покупка вне плана. В категории осталось ${remaining}. Хочешь сверить её с ближайшими тратами?`,
  };
}

export function reactionFor(event: WindEvent, mode: ControlMode, preferences: WindPreferences): WindReaction | undefined {
  if (preferences.assistantOff) return;
  switch (event.type) {
    case "purchase": return purchaseReaction(event.transaction, event.planned, mode, preferences);
    case "budget": return preferences.budgetAlerts ? budgetReaction(event.category, mode) : undefined;
    case "income": return preferences.purchaseQuestions ? {
      emotion: "curious", gesture: "wave", priority: 1,
      message: `Демо-пополнение ${formatRubles(event.transaction.amount)}. Распределим сумму между расходами, накоплениями и целями?`,
    } : undefined;
    case "lesson": return event.correct === false ? {
      ...lessonPose(false), priority: 2, message: "Давай сверим решение. В этом задании есть подсказка.",
    } : {
      ...lessonPose(true, event.difficult), priority: 2,
      message: `Урок «${event.name}» пройден. Результат уже в профиле.`,
    };
    case "topic": return preferences.learningReminders ? {
      emotion: "curious", gesture: "point", priority: 1, message: topicMessages[event.topic],
    } : undefined;
    case "goal": return event.saved >= event.target ? {
      emotion: "celebrate", effect: "sun", priority: 3, message: `Цель «${event.name}» достигнута! Собрано ${formatRubles(event.saved)}.`,
    } : {
      emotion: "curious", gesture: "point", priority: 1,
      message: `На цель «${event.name}» отложено ${formatRubles(event.saved)}. До цели осталось ${formatRubles(event.target - event.saved)}.`,
    };
    case "profile": return preferences.learningReminders ? {
      emotion: "happy", priority: 1, message: `В твоём профиле ${event.xp} XP. Можешь продолжить урок или повторить знакомую тему.`,
    } : undefined;
    case "settings": return {
      emotion: "calm", priority: 1, message: getControlMode(mode).lines[0],
    };
    case "welcome": return preferences.initiativeMessages ? {
      emotion: "happy", gesture: "wave", priority: 0, message: "Привет! Можно продолжить с привычной темы или просто поговорить.",
    } : undefined;
  }
}

// Offline cues are intentionally conservative. In a live dialogue the validated
// reply from the provider owns both the message and the expression.
export function localMilestone(text:string):{
  text:string; emotion:WindEmotion; gesture:WindGesture; intensity:number
} | undefined {
  const cue=text.toLowerCase().replaceAll("ё","е");
  if (/мне тревожно|боюсь.{0,30}(?:платеж|долг|денег)|не хватает (?:денег )?на (?:еду|жилье|аренду)/.test(cue)) {
    return {text:"Давай разберёмся без спешки. На первом месте еда, жильё и лекарства. Сколько денег осталось и когда будет следующее поступление?",
      emotion:"concerned",gesture:"tilt",intensity:.3};
  }
  if (/\?|(?:^|\s)(?:не|если|как|бы|но|чтобы)(?:\s|$)/.test(cue)) return;
  if (/(?:наконец|впервые|удалось|получилось).{0,30}(?:накоп|отлож|скоп)|(?:закрыл[аи]?|погасил[аи]?) (?:весь |последний )?(?:кредит|долг)|дотянул[аи]? до зарплаты без долгов/.test(cue))
    return {text:"Это здорово! Что помогло тебе справиться? Давай подумаем, как повторить этот успех.",emotion:"proud",gesture:"celebrate",intensity:.85};
  if (/^ого[,! ]+.{0,28}(?:потратил|ушло|траты)/.test(cue))
    return {text:"Сумма оказалась неожиданной? В «Финансах» можно сравнить категории за месяц. С какой начнём?",emotion:"surprised",gesture:"tilt",intensity:.6};
  if (/^пошути (?:про|о) (?:бюджет|деньг|накоплен)/.test(cue))
    return {text:"Копилка попросила прибавку. Говорит, мелочь уже не мотивирует.",emotion:"playful",gesture:"tilt",intensity:.65};
}
