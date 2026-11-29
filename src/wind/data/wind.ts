import { formatRubles, transactions } from "./transactions";

export const moods = [
  {
    id: "loyal", emoji: "😇", label: "Лояльный",
    lines: ["Как твои финансовые дела?", "С какой покупки начнём? Можно выбрать любую."],
  },
  {
    id: "friendly", emoji: "🙂", label: "Дружелюбный",
    lines: ["Посмотрим, куда сегодня ушли деньги?", "Есть покупка, которая тебя удивила? Давай посмотрим."],
  },
  {
    id: "direct", emoji: "😐", label: "Прямолинейный",
    lines: ["Новые расходы. Разберёмся?", "Выбери операцию, которую хочешь разобрать."],
  },
  {
    id: "demanding", emoji: "😠", label: "Требовательный",
    lines: ["Давай сверим покупки с твоим планом.", "С какой категории начнём сверку?"],
  },
  {
    id: "strict", emoji: "😈", label: "Максимально строгий",
    lines: ["Бюджет изменился. Какие покупки были запланированы?", "Выбери одну покупку и сравни её с планом."],
  },
] as const;

export type Mood = (typeof moods)[number]["id"];
export const defaultMood: Mood = "friendly";

export function readMood(value: unknown): Mood {
  return moods.find(({ id }) => id === value)?.id ?? defaultMood;
}

export const defaultPreferences = {
  purchaseQuestions: true,
  budgetAlerts: true,
  analyzeUnplanned: true,
  offerTasks: true,
  learningReminders: true,
  dailyReports: true,
  initiativeMessages: true,
  assistantOff: false,
};

export type WindPreferences = typeof defaultPreferences;
export type WindPreference = keyof WindPreferences;

export const windSettings: {
  id: Exclude<WindPreference, "assistantOff">;
  label: string;
  description: string;
}[] = [
  { id: "purchaseQuestions", label: "Задавать вопросы о покупках", description: "Спрашивать о планах при просмотре операций." },
  { id: "budgetAlerts", label: "Предупреждать о превышении бюджета", description: "Показывать заметку рядом с расходами." },
  { id: "analyzeUnplanned", label: "Анализировать незапланированные расходы", description: "Предлагать сверку с бюджетом после ответа." },
  { id: "offerTasks", label: "Предлагать финансовые задания", description: "Предлагать упражнение в чате." },
  { id: "learningReminders", label: "Напоминать об обучении", description: "Показывать подсказки на маршруте." },
  { id: "dailyReports", label: "Показывать ежедневные отчёты", description: "Давать сводку за сегодня в чате." },
  { id: "initiativeMessages", label: "Отправлять инициативные сообщения", description: "Иногда начинать разговор на главном экране." },
];

export function readWindPreferences(value: unknown): WindPreferences {
  const preferences = { ...defaultPreferences };
  if (typeof value !== "object" || value === null) return preferences;

  const stored = value as Record<string, unknown>;
  for (const key of Object.keys(preferences) as WindPreference[]) {
    const setting = stored[key];
    if (typeof setting === "boolean") preferences[key] = setting;
  }
  return preferences;
}

const today = transactions.filter(({ date, type }) => date === "Сегодня" && type === "expense");
const spentToday = today.reduce((sum, { amount }) => sum + amount, 0);

export const windMessages = {
  initiative: "Я рядом, если захочешь сверить покупку с планом.",
  unplanned: "Можем посмотреть в «Бюджете», сколько ещё осталось на эту категорию.",
  budgetAlert: (amount: number) => `Подписки на ${formatRubles(amount)} выше плана на месяц.`,
  learningFirst: "По пути есть короткая задача. Её можно решить за минуту.",
  learningComplete: "Задача решена. Твой результат уже в профиле.",
  chatWelcome: "Привет! Что разберём?",
  dailyPrompt: "Что было сегодня?",
  dailyReport: `Сегодня в истории три покупки на ${formatRubles(spentToday)}. Самая крупная — маркетплейс.`,
  taskPrompt: "Какое задание пройти?",
  taskReply: "Открой «Задания» и попробуй «Финансовые привычки». Там короткая задача на остаток бюджета.",
  chatFallback: [
    "Можно начать с расходов за день. В истории нажми на интересующую операцию.",
    "В «Бюджете» видны расходы по категориям и сумма, которую ещё можно распределить.",
    "Если запланировал накопления, загляни в финансовые цели в разделе «Бюджет».",
  ],
};

export function getChatReply(message: string, preferences: WindPreferences, messageIndex: number) {
  if (preferences.dailyReports && /сегодня|отч[её]т|сводк/i.test(message)) {
    return windMessages.dailyReport;
  }
  if (preferences.offerTasks && /задан|урок|уч[её]б/i.test(message)) {
    return windMessages.taskReply;
  }
  return windMessages.chatFallback[messageIndex % windMessages.chatFallback.length];
}
