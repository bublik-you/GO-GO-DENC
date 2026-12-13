import { conceptById } from "../../wind-knowledge/catalog";
import { searchConcepts } from "../../wind-knowledge/search";
import type { Concept, CurriculumTopic } from "../../wind-knowledge/types";
import { getCategoryBudget } from "../data/budget";
import { formatCents, localLedgerDate, summarizeLedger, type LedgerEntry } from "../data/ledger";
import { formatRubles, transactionCategories, type Transaction } from "../data/transactions";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import type { WindReply } from "./windApi";
import { classifyWindMessage, localWindLine, normalizeWindMessage, windFollowUp, type WindFollowUp, type WindIntent } from "./windConversation.mjs";

export type WindChatContext = { type: "transaction"; transaction: Transaction }
  | { type: "lesson"; title: string; topic?: CurriculumTopic; conceptId?: string }
  | { type: "goal"; name: string; saved: number; target: number };

export type WindChatMemory = { conceptId?: string; examples?: number; previousIntent?: WindIntent };
type LocalTurn = { reply: WindReply; intent: WindIntent; facet?: WindFollowUp; remote?: boolean; protected?: boolean };

const alternateExamples: Record<string, string> = {
  budget: "Допустим, на неделю есть 900 ₽, из которых 300 ₽ нужны на проезд и 400 ₽ на обеды. На остальные планы остаётся 200 ₽.",
  inflation: "Если условная корзина подорожала с 500 до 550 ₽, её цена выросла на 10%. Со старой суммой в 500 ₽ ту же корзину уже не собрать.",
  anchor: "Объявление обещает скидку с 5 000 до 3 000 ₽. Если в другом магазине та же модель стоит 2 800 ₽, первый ценник мог создать ложное впечатление выгоды.",
  saving: "Если условная цель стоит 2 400 ₽, за шесть недель можно накопить её равными взносами по 400 ₽. В реальном плане темп зависит от других расходов.",
  reserve: "Допустим, понадобилась срочная замена проездного. Деньги из резерва покрывают этот расход, пока накопления на плановую покупку остаются на месте.",
  impulse: "Представь, ты увидел товар за 700 ₽ только по дороге к кассе. Если взять паузу и вернуться к решению позже, будет проще сравнить его с тем, на что деньги уже нужны.",
  phishing: "В чате пришла ссылка якобы от банка. Можно самостоятельно открыть приложение банка и проверить, есть ли там такое сообщение.",
};

export function contextGreeting(context: WindChatContext | undefined) {
  switch (context?.type) {
    case "transaction": return `Смотрим демо-операцию «${context.transaction.name}». Хочешь сверить её с бюджетом?`;
    case "lesson": return `Разберём «${context.title}»? Можно начать с того места, где было непонятно.`;
    case "goal": return `Для цели «${context.name}» отложено ${formatRubles(context.saved)} из ${formatRubles(context.target)}. Можем посчитать, сколько ещё нужно.`;
    default: return windMessages.chatWelcome;
  }
}

function transactionReply(transaction: Transaction) {
  const amount = formatRubles(transaction.amount);
  if (transaction.category === "income") {
    return `В демо-истории пришло ${amount}. Можно сначала отметить обязательные расходы и посмотреть, сколько останется на цели.`;
  }
  const plan = getCategoryBudget(transaction.category);
  const detail = plan ? ` По категории «${transactionCategories[transaction.category]}» ${plan.remaining < 0 ? "превышение на" : "осталось"} ${formatRubles(Math.abs(plan.remaining))}.` : "";
  return `В демо-истории есть покупка на ${amount}.${detail} Можно сравнить остаток с ближайшими тратами.`;
}

function personalDailyReport(entries: readonly LedgerEntry[]) {
  const today = localLedgerDate();
  const { income, expenses, incomeCount, expenseCount } = summarizeLedger(entries.filter(({ date }) => date === today));
  if (incomeCount + expenseCount === 0) return "За сегодня в твоём бюджете пока нет операций.";
  return `За сегодня в твоём бюджете записано доходов на ${formatCents(income)} и расходов на ${formatCents(expenses)}.`;
}

function followUpText(concept: Concept, facet: WindFollowUp, examples: number) {
  switch (facet) {
    case "short": return concept.summary.match(/^.*?[.!?](?=\s|$)/)?.[0] ?? concept.summary;
    case "example": return examples > 1
      ? "Можем взять пример из твоей ситуации. Опиши её условными числами, чтобы не раскрывать личные данные."
      : examples
      ? alternateExamples[concept.id] ?? `Вот как применить эту идею в жизни. ${concept.use}`
      : concept.example;
    case "detail": return concept.detail;
    case "use": return concept.use;
    case "source": return "Я сверил объяснение с учебной базой. Ссылки и нужные разделы есть под этим сообщением.";
    case "mistake": return `Частая ошибка — ${concept.mistake.charAt(0).toLowerCase()}${concept.mistake.slice(1)}`;
  }
}

export function localWindReply(question: string, mode: ControlMode, preferences: WindPreferences, turn: number,
  context?: WindChatContext, memory: WindChatMemory = {}, personalEntries?: readonly LedgerEntry[]): LocalTurn {
  const clean = normalizeWindMessage(question);
  const previous = memory.conceptId ? conceptById.get(memory.conceptId) : undefined;
  const intent = classifyWindMessage(question, Boolean(previous));
  const local = (text: string, nextIntent = intent): LocalTurn => ({ reply: { text, conceptIds: [], source: "local" }, intent: nextIntent });
  if (intent === "urgent" || intent === "private") return { ...local(localWindLine(intent)), protected: true };
  if (/^(?:что было (?:сегодня|за сегодня)|сводка(?: за сегодня)?|отчет(?: за сегодня)?|сколько сегодня (?:потратил[аи]?|ушло))$/.test(clean)) {
    if (!preferences.dailyReports) return local("Ежедневные сводки выключены. Историю можно открыть на главном экране.", "finance");
    return local(personalEntries ? personalDailyReport(personalEntries) : windMessages.dailyReport, "finance");
  }
  if (context?.type === "transaction" && /^(?:(?:разбери|разобрать|обсуди) (?:эту )?(?:операцию|покупку)|(?:а )?сколько (?:еще )?осталось(?: в бюджете)?|а что с лимитом)$/.test(clean)) {
    return local(transactionReply(context.transaction), "finance");
  }
  if (context?.type === "goal" && /^(?:(?:а )?сколько (?:еще )?(?:осталось|нужно|не хватает)(?: (?:до цели|накопить))?|посчитаем остаток|посчитать остаток|как накопить)$/.test(clean)) {
    const remaining = context.target - context.saved;
    return local(remaining <= 0 ? `На «${context.name}» уже отложено достаточно.`
      : `До цели «${context.name}» осталось ${formatRubles(remaining)}. Можно разделить эту сумму на число недель, которое тебе подходит.`, "finance");
  }
  if (context?.type === "lesson" && /^(?:как (?:это|решить(?: эту задачу)?|подойти к задаче)|(?:дай |нужна )?подсказк[ау]|разберем (?:задание|решение))$/.test(clean)) {
    return local(`В задании «${context.title}» сначала выдели, что известно и что нужно найти. Где стало непонятно?`, "app");
  }

  if (intent === "app") {
    if (/(?:голос[а-я]*|микрофон)/.test(clean)) return local("С WIND можно переписываться здесь. Напиши вопрос внизу — я отвечу текстом.");
    if (/(?:какое задание|что пройти)/.test(clean) && preferences.offerTasks) {
      return local(personalEntries ? "Загляни в «Задания». В блоке «Следующий шаг от WIND» есть тема для тебя." : windMessages.taskReply);
    }
    if (/настрой|режим контрол/.test(clean)) return local("Открой «Настройки». Там можно выбрать режим контроля, выключить подсказки или уменьшить анимацию.");
    if (/профил|прогресс/.test(clean)) return local("Прогресс занятий и XP можно посмотреть во вкладке «Профиль».");
    return local("В «Заданиях» находятся Финансовый путь и каталог уроков. В чате можно разобрать учебный пример или задать вопрос о бюджете.");
  }

  const facet = windFollowUp(question);
  if (intent === "follow-up" && previous && facet) {
    return { reply: { text: followUpText(previous, facet, memory.examples ?? 0), conceptIds: [previous.id], source: "library" }, intent, facet };
  }
  if (facet && !previous) return local("Какую тему разобрать? Напиши, например, про скидку, накопления или инфляцию.", "finance");
  if (memory.previousIntent === "mood") {
    if (/^(?:да )?(?:все )?(?:хорошо|нормально|норм|отлично|неплохо)(?:[,. ]+(?:спасибо|а у тебя))?$/.test(clean)) {
      return local("Хорошо! Что хочешь сегодня разобрать?", "mood");
    }
    if (/^(?:так себе|не очень|пока не очень)$/.test(clean)) return local(localWindLine("support", turn), "support");
  }
  if (intent !== "finance") return local(localWindLine(intent, turn));

  const concept = searchConcepts(question, 1)[0];
  if (!concept) return { ...local(localWindLine("clarify", turn)), remote: true };
  const questionFacet = /пример|на цифрах/.test(clean) ? "example" : undefined;
  const leanReply = concept.summary;
  const detail = questionFacet ? concept.example : mode === "supportive" ? "" : mode === "demanding" ? concept.detail : `${concept.detail} ${concept.mistake}`;
  return { reply: { text: detail ? `${leanReply} ${detail}` : leanReply, conceptIds: [concept.id], source: "library" },
    intent, facet: questionFacet, remote: true };
}
