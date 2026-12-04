import { formatRubles, transactions } from "./transactions";

export const controlModes = [
  {
    id: "supportive", emoji: "🙂", label: "Поддерживающий", color: "#79a935",
    description: "Мягкие вопросы и спокойные подсказки.",
    preview: "Эту покупку мы не планировали. Хочешь посмотреть, как она повлияла на бюджет?",
    face: "surprised", pause: 18_000,
    lines: ["Посмотрим, куда сегодня ушли деньги?", "Есть покупка, которая тебя удивила? Давай посмотрим."],
  },
  {
    id: "demanding", emoji: "🤔", label: "Требовательный", color: "#dfa829",
    description: "Сверка с лимитом и конкретные предложения.",
    preview: "Покупка вне плана. Проверим, сколько осталось в этой категории?",
    face: "serious", pause: 15_000,
    lines: ["Давай сверим покупки с твоим планом.", "С какой категории начнём сверку?"],
  },
  {
    id: "maximum", emoji: "🧐", label: "Максимальный контроль", color: "#db7058",
    description: "Подробный разбор отклонений и план корректировки.",
    preview: "Мы вышли за запланированный бюджет. Предлагаю пересмотреть оставшиеся расходы.",
    face: "angry", pause: 12_000,
    lines: ["Сверим лимиты и найдём расходы, которые стоит проверить.", "Выбери одну покупку и сравни её с планом."],
  },
] as const;

export type ControlMode = (typeof controlModes)[number]["id"];
export const defaultControlMode: ControlMode = "supportive";

export function getControlMode(mode: ControlMode) {
  return controlModes.find(({ id }) => id === mode)!;
}

export function readControlMode(value: unknown): ControlMode {
  if (value === "strict") return "maximum";
  if (value === "direct") return "demanding";
  return controlModes.find(({ id }) => id === value)?.id ?? defaultControlMode;
}

export const defaultPreferences = {
  purchaseQuestions: true,
  budgetAlerts: true,
  analyzeUnplanned: true,
  offerTasks: true,
  learningReminders: true,
  dailyReports: true,
  initiativeMessages: true,
  voiceEnabled: true,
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
  { id: "learningReminders", label: "Напоминать об обучении", description: "Показывать подсказки в финансовом городе." },
  { id: "dailyReports", label: "Показывать ежедневные отчёты", description: "Давать сводку за сегодня в чате." },
  { id: "initiativeMessages", label: "Отправлять инициативные сообщения", description: "Иногда начинать разговор на главном экране." },
  { id: "voiceEnabled", label: "Разрешить голосовой режим", description: "Микрофон включается только после начала разговора." },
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
const largest = today.reduce<(typeof today)[number] | undefined>((top, row) => !top || row.amount > top.amount ? row : top, undefined);

export const windMessages = {
  initiative: "Я рядом, если захочешь сверить покупку с планом.",
  budgetAlert: (amount: number) => `Подписки на ${formatRubles(amount)} выше плана на месяц.`,
  learningFirst: "В магазине привычек есть короткая задача на остаток бюджета.",
  chatWelcome: "Привет! Что разберём?",
  dailyPrompt: "Что было сегодня?",
  dailyReport: `В демо-истории за сегодня ${today.length === 3 ? "три покупки" : `покупок ${today.length}`} на ${formatRubles(spentToday)}.${largest ? ` Самая крупная — ${largest.name.toLocaleLowerCase("ru")}.` : ""}`,
  taskPrompt: "Какое задание пройти?",
  taskReply: "Открой «Задания» и попробуй «Финансовые привычки». Там короткая задача на остаток бюджета.",
};
