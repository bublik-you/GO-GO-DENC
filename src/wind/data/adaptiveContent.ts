import { conceptById, exerciseById, exercisesByTopic } from "../../wind-knowledge/catalog";
import { calculate } from "../../wind-knowledge/finance.mjs";
import { lessonFormats, lessonScenes, type LessonFormat } from "../../wind-knowledge/lessonPlan.mjs";
import type { Activity, CurriculumTopic, Difficulty, Exercise, Operation } from "../../wind-knowledge/types";

export type PathBlock = {
  id: string;
  title: string;
  topic: CurriculumTopic;
  parents: string[];
  concepts: string[];
  difficulty: Difficulty;
  practice: Exercise[];
  repair?: boolean;
};

type Seed = [
  id: string, title: string, topic: CurriculumTopic, parents: string[], concepts: string[], difficulty: Difficulty,
  exercises?: string[],
];

export const directionIds = ["budget", "habits", "savings", "security", "banking", "credit", "investing", "taxes"] as const;
export const directionTitles: Record<CurriculumTopic, string> = {
  budget: "Личный бюджет", habits: "Осознанные покупки", savings: "Накопления",
  security: "Финансовая безопасность", banking: "Банковские продукты", credit: "Кредиты и долги",
  investing: "Инвестиции", taxes: "Налоги",
};

const seeds: Seed[] = [
  ["start", "Основы финансовой грамотности", "budget", [], ["budget", "cashflow", "priority"], 1, ["budget-routine", "budget-month-end"]],
  ["budget", directionTitles.budget, "budget", ["start"], ["budget", "priority"], 1],
  ["habits", directionTitles.habits, "habits", ["start"], ["impulse", "anchor"], 1],
  ["savings", directionTitles.savings, "savings", ["start"], ["saving", "reserve"], 1],
  ["security", directionTitles.security, "security", ["start"], ["phishing", "verify"], 1],
  ["banking", directionTitles.banking, "banking", ["start"], ["account", "deposit"], 1],
  ["credit", directionTitles.credit, "credit", ["start"], ["loan-cost", "amortization"], 1],
  ["investing", directionTitles.investing, "investing", ["start"], ["stock", "bond"], 1],
  ["taxes", directionTitles.taxes, "taxes", ["start"], ["tax", "deduction"], 1],
  ["budget-plan", "Планирование расходов", "budget", ["budget"], ["budget", "planning", "priority"], 2],
  ["budget-income", "Управление доходами", "budget", ["budget"], ["cashflow", "budget"], 2],
  ["budget-essentials", "Обязательные расходы", "budget", ["budget-plan"], ["priority", "opportunity"], 2],
  ["budget-surprise", "Непредвиденные расходы", "budget", ["budget-plan"], ["planning", "reserve"], 3],
  ["budget-variable", "Нестабильный доход", "budget", ["budget-income"], ["cashflow", "reserve"], 4],
  ["habits-impulse", "Импульсивные траты", "habits", ["habits"], ["impulse", "mental"], 2],
  ["habits-discounts", "Скидки и сравнение цен", "habits", ["habits"], ["anchor", "unitprice", "framing"], 2],
  ["habits-adverts", "Реклама и эмоции", "habits", ["habits-impulse"], ["availability", "confidence", "framing"], 3],
  ["savings-reserve", "Финансовая подушка", "savings", ["savings"], ["reserve", "liquidity"], 2],
  ["savings-goals", "Финансовые цели", "savings", ["savings"], ["saving", "cashflow"], 2],
  ["savings-power", "Цели и рост цен", "savings", ["savings-goals"], ["inflation", "purchasing", "real"], 4],
  ["security-messages", "Ссылки, звонки и коды", "security", ["security"], ["credentials", "phishing"], 2],
  ["security-recovery", "Действия после списания", "security", ["security"], ["recovery", "device"], 3],
  ["banking-accounts", "Счета, карты и комиссии", "banking", ["banking"], ["account", "fee"], 2],
  ["banking-deposits", "Вклады и доступ к деньгам", "banking", ["banking"], ["deposit", "compound", "liquidity"], 3],
  ["credit-cost", "Сравнение стоимости кредита", "credit", ["credit"], ["loan-cost", "fee"], 2],
  ["credit-payments", "Платежи и долговая нагрузка", "credit", ["credit"], ["amortization", "debt"], 3],
  ["investing-risk", "Риск и диверсификация", "investing", ["investing"], ["risk", "diversify"], 3],
  ["investing-market", "Рынок и изменение цен", "investing", ["investing"], ["demand", "supply", "shocks"], 3],
  ["taxes-base", "Доход и налоговая база", "taxes", ["taxes"], ["tax", "cashflow"], 2],
  ["taxes-deduction", "Вычеты и документы", "taxes", ["taxes"], ["deduction", "verify"], 3],
  ["budget-with-savings", "Бюджет и накопления", "budget", ["budget-plan", "savings-reserve"], ["budget", "reserve", "saving"], 3,
    ["budget-uncertain", "savings-schedule"]],
  ["credit-with-savings", "Резерв и платёж по долгу", "credit", ["credit-payments", "savings-reserve"], ["debt", "reserve", "cashflow"], 4,
    ["credit-hard-month", "savings-pause"]],
];

const reserved = new Set(seeds.flatMap((seed) => seed[6] ?? []));
const used = new Set(reserved);
export const baseBlocks: PathBlock[] = seeds.map(([id, title, topic, parents, concepts, difficulty, ids]) => {
  const practice = ids?.flatMap((key) => exerciseById.get(key) ?? []) ?? [];
  if (!ids) {
    const rank = (exercise: Exercise) => exercise.concepts.filter((key) => concepts.includes(key)).length * 9
      - Math.abs(exercise.difficulty - difficulty) * 2;
    const pool = exercisesByTopic[topic].filter((exercise) => !used.has(exercise.id)).sort((a, b) => rank(b) - rank(a));
    const first = pool[0];
    if (first) {
      practice.push(first);
      const second = pool.slice(1).find((exercise) => exercise.activity.kind !== first.activity.kind && rank(exercise) >= 1) ?? pool[1];
      if (second) practice.push(second);
    }
  }
  for (const exercise of practice) used.add(exercise.id);
  return { id, title, topic, parents, concepts, difficulty, practice };
});

export const baseBlockById = new Map(baseBlocks.map((block) => [block.id, block]));
export const foundation = baseBlocks[0];

export function blockArticle(block: PathBlock) {
  return block.concepts.flatMap((id) => {
    const concept = conceptById.get(id);
    const summary = block.repair ? concept?.use : concept?.summary;
    return summary ? [summary.split(/(?<=[.!?])\s+/)[0]] : [];
  }).slice(0, 3);
}

export function blockSources(block: Pick<PathBlock, "concepts">) {
  return [...new Set(block.concepts.flatMap((id) => conceptById.get(id)?.sources ?? []))];
}

export type Extension = {
  sequence: number;
  topic: CurriculumTopic;
  difficulty: Difficulty;
  parents: string[];
  scene: number;
  format?: LessonFormat;
  repair?: boolean;
  related?: CurriculumTopic;
};

export const sceneCount = lessonScenes.length;
const generatedConcepts: Record<CurriculumTopic, string[]> = {
  budget: ["budget", "cashflow", "priority"], habits: ["impulse", "unitprice", "anchor"],
  savings: ["saving", "reserve", "inflation"], security: ["phishing", "verify", "recovery"],
  banking: ["account", "fee", "deposit"], credit: ["loan-cost", "debt", "amortization"],
  investing: ["risk", "diversify", "real"], taxes: ["tax", "cashflow", "verify"],
};

type CalculationPlan = [operation: Operation, prompt: string, inputs: [string, number][], unit?: string];
function calculation(topic: CurriculumTopic, seed: number, harder: boolean): CalculationPlan {
  const money = 16_000 + seed * 31;
  const first = 5_200 + seed * 7;
  const second = Math.round(first / 3);
  switch (topic) {
    case "budget": return harder
      ? ["remaining", "Сколько денег останется после расходов и пополнения резерва?", [["Доход, ₽", money], ["Обязательные траты, ₽", first], ["В резерв, ₽", second]]]
      : ["difference", "Сколько останется после обязательных расходов?", [["Доход, ₽", money], ["Обязательные траты, ₽", first]]];
    case "habits": return harder
      ? ["divide", "Сколько стоит один предмет в наборе? Округли до копеек.", [["Цена набора, ₽", first], ["Предметов", 6]]]
      : ["difference", "На сколько рублей дешевле альтернативный вариант?", [["Первая цена, ₽", first], ["Цена альтернативы, ₽", second]]];
    case "savings": return harder
      ? ["divide", "Сколько нужно откладывать в месяц? Округли до копеек.", [["Сумма цели, ₽", money], ["Месяцев", 8]]]
      : ["difference", "Сколько ещё нужно отложить?", [["Сумма цели, ₽", money], ["Уже отложено, ₽", first]]];
    case "banking": return harder
      ? ["simple", "Какой будет итоговая сумма с простыми процентами при учебных условиях?", [["Вклад, ₽", money], ["Годовая ставка, %", 6], ["Лет", 2]]]
      : ["difference", "Сколько поступит после комиссии?", [["Перевод, ₽", first], ["Комиссия, ₽", 25 + seed]]];
    case "credit": return harder
      ? ["weighted-share", "Какая доля дохода уйдёт на платёж? Округли до сотых процента.", [["Платёж, ₽", first], ["Доход, ₽", money]], "%"]
      : ["loan-overpayment", "Сколько заплатят сверх суммы кредита при заданных условиях?", [["Выдано, ₽", money],
        ["Платёж, ₽", Math.ceil((money + first) / 4)], ["Платежей", 4], ["Комиссия, ₽", 50]]];
    case "investing": return harder
      ? ["real-return", "Какова реальная доходность в учебном примере? Округли до сотых процента.", [["Номинальная доходность, %", 7 + (seed % 50) / 10], ["Инфляция, %", 6 + (seed % 49) / 10]], "%"]
      : ["weighted-share", "Какую долю занимает один актив? Округли до сотых процента.", [["Позиция, ₽", first], ["Виртуальный портфель, ₽", money]], "%"];
    case "taxes": return harder
      ? ["net", "Сколько останется после удержания по условной учебной ставке?", [["Сумма, ₽", money], ["Условная ставка, %", 10]]]
      : ["percent", "Сколько составит удержание по условной учебной ставке?", [["Учебная база, ₽", first], ["Условная ставка, %", 10]]];
    case "security": return ["difference", "Какова разница между суммой в сообщении и суммой в своей истории операций?", [["В сообщении, ₽", first], ["В своей выписке, ₽", second]]];
  }
}

function practiceFor(spec: Extension, topic: CurriculumTopic, slot: number): Exercise {
  const concepts = generatedConcepts[topic].slice(0, 2);
  const [first, second] = concepts.map((id) => conceptById.get(id)!);
  const stem = lessonScenes[spec.scene];
  const format = spec.format ?? lessonFormats[spec.sequence % lessonFormats.length];
  const situation = topic === "security"
    ? "Пришло сообщение о списании " + (650 + spec.sequence * 17) + " ₽. Проверь ситуацию безопасным способом."
    : stem;
  const shared = {
    id: extensionId(spec.sequence) + "-" + slot, topic, skill: first.title, difficulty: spec.difficulty,
    situation, concepts, sources: blockSources({ concepts }), reward: 18 + spec.difficulty * 3, repeat: "spaced" as const,
  };
  const numberMode = topic !== "security" && (slot === 0 || slot === 2);
  if (numberMode) {
    const [operation, prompt, values, unit = "₽"] = calculation(topic, spec.sequence, slot === 2 || spec.sequence % 2 === 0);
    const inputs = values.map(([label, value]) => ({ label, value }));
    const expected = calculate(operation, inputs.map(({ value }) => value));
    const activity: Activity = { kind: "calculator", operation, expected, inputs, unit };
    return { ...shared, title: "Расчёт по условиям", prompt, activity,
      explanation: "По указанным условиям получается " + expected.toLocaleString("ru-RU") + " " + unit + ".",
      hint: "Выпиши данные из условия. Проверь, что ответ дан в нужных единицах.",
      mistake: "Сверь числа из условия и действие, которое требуется выполнить." };
  }
  if (topic === "security") {
    if (slot > 0) return { ...shared, title: "Объясни свой выбор", prompt: "Опиши безопасный порядок действий.",
      activity: { kind: "open", criteria: ["Проверил операцию в приложении банка", "Связался с банком по знакомому каналу"],
        example: "Открою банковское приложение сам. Если операция мне незнакома, ограничу доступ к карте и свяжусь с банком." },
      explanation: second.use, hint: "Укажи, где проверишь информацию и как свяжешься с банком.", mistake: "Проверь, что оба действия есть в ответе." };
    return { ...shared, title: "Безопасная проверка", prompt: "Какие действия помогут проверить уведомление?",
      activity: { kind: "multiple", options: ["Открыть банковское приложение самостоятельно", "Сообщить отправителю код", "Связаться с банком по номеру с карты", "Перейти по ссылке из сообщения"], correct: [0, 2] },
      explanation: second.use, hint: "Проверяй через канал, который знаешь сам.", mistake: "Сообщение ещё не подтверждает, кто его отправил." };
  }
  if (format === "cards") return { ...shared, title: "Свяжи понятия", prompt: "Подбери определение к каждому понятию.",
    activity: { kind: "cards", pairs: [first, second].map((concept) => ({ term: concept.title, meaning: concept.summary })) },
    explanation: first.summary + " " + second.summary, hint: "Сравни определения с короткой статьёй.", mistake: "Одно или несколько определений стоят около другого понятия." };
  if (format === "open") return { ...shared, title: "Объясни решение", prompt: "Запиши два действия, которые применишь в учебной ситуации.",
    activity: { kind: "open", criteria: [first.title + " учтён в решении", second.title + " учтён в решении"], example: first.use + " " + second.use },
    explanation: first.use + " " + second.use, hint: "Сформулируй решение своими словами и сверь с примером.", mistake: "Сверь оба критерия с текстом своего ответа." };
  if (topic === "budget" || topic === "savings") {
    const budget = 4_000 + spec.sequence * 17;
    const minimum = Math.floor(budget / 5);
    return { ...shared, title: "Распредели сумму", prompt: "Распредели все деньги. У каждой категории есть нижняя граница.",
      activity: { kind: "allocation", budget, buckets: [
        { label: "Обязательные расходы", min: minimum * 2, max: budget },
        { label: "Запас", min: minimum, max: budget },
        { label: "Остальные расходы", min: 0, max: budget },
      ] }, explanation: "Сначала покрой обязательные расходы и запас, затем проверь общую сумму.",
      hint: "Сложи суммы трёх категорий: должен получиться весь бюджет.", mistake: "Проверь минимумы и сумму распределения." };
  }
  return { ...shared, title: "Проверь решение", prompt: "Какие шаги подходят к условиям задачи?",
    activity: { kind: "multiple", options: [first.use, "Выбрать вариант по одному привлекательному числу.", second.use, "Считать учебный пример гарантией результата."], correct: [0, 2] },
    explanation: first.use + " " + second.use, hint: "Опирайся на оба понятия из статьи.", mistake: "Сверь расчёт и условия до принятия решения." };
}

export const extensionId = (sequence: number) => "practice-" + sequence;

export function extensionBlock(spec: Extension): PathBlock {
  const practice = [practiceFor(spec, spec.topic, 0), practiceFor(spec, spec.topic, 1)];
  if (spec.related) practice.push(practiceFor(spec, spec.related, 2));
  const concepts = spec.related
    ? [generatedConcepts[spec.topic][0], generatedConcepts[spec.topic][1], generatedConcepts[spec.related][0]]
    : generatedConcepts[spec.topic];
  return {
    id: extensionId(spec.sequence), topic: spec.topic, parents: spec.parents, difficulty: spec.difficulty,
    title: spec.related ? directionTitles[spec.topic] + " и " + directionTitles[spec.related].toLocaleLowerCase("ru")
      : (spec.repair ? "Другой подход · " : "Новая практика · ") + directionTitles[spec.topic],
    concepts: [...new Set(concepts)], practice, repair: spec.repair,
  };
}
