import sourcesData from "./data/sources.json";
import { libraryExercises,librarySourceList } from "../wind/course/library";
import conceptsData from "./data/concepts.json";
import scenariosData from "./data/scenarios.json";
import budget from "./data/exercises/budget.json";
import habits from "./data/exercises/habits.json";
import savings from "./data/exercises/savings.json";
import banking from "./data/exercises/banking.json";
import credit from "./data/exercises/credit.json";
import investing from "./data/exercises/investing.json";
import taxes from "./data/exercises/taxes.json";
import security from "./data/exercises/security.json";
import interactive from "./data/exercises/interactive.json";
import articles from "./data/article-exercises.json";
import type { Concept, CurriculumTopic, Difficulty, Exercise, Scenario, Source } from "./types";

export const sources = [...sourcesData,...librarySourceList] as Source[];
export const concepts = conceptsData as Concept[];
export const scenarios = scenariosData as Scenario[];
export const exercises = [budget, habits, savings, banking, credit, investing, taxes, security, interactive].flat() as Exercise[];
export const articleExercises = articles as Exercise[];
export const conceptById = new Map(concepts.map((concept) => [concept.id, concept]));
export const exerciseById = new Map([...exercises, ...articleExercises,...libraryExercises].map((exercise) => [exercise.id, exercise]));
export const scenarioById = new Map(scenarios.map((scenario) => [scenario.id, scenario]));
export const sourceById = new Map(sources.map((source) => [source.id, source]));

export const topicNames: Record<CurriculumTopic, string> = {
  budget: "Личный бюджет",
  habits: "Финансовые привычки",
  savings: "Накопления и инфляция",
  banking: "Банковские продукты",
  credit: "Кредиты и долги",
  investing: "Инвестиции и рынки",
  taxes: "Налоги и доходы",
  security: "Финансовая безопасность",
};

export const levels: Record<Difficulty, string> = {
  1: "Начинающий", 2: "Базовый", 3: "Практический", 4: "Продвинутый", 5: "Экспертный",
};

export const activityNames: Record<Exercise["activity"]["kind"], string> = {
  choice: "Финансовый выбор",
  allocation: "Распределение бюджета",
  error: "Поиск ошибки",
  compare: "Сравнение условий",
  calculator: "Калькулятор",
  story: "Сценарий",
  plan: "Финансовый план",
  purchase: "Разбор покупки",
  cards: "Карточки",
  market: "Виртуальный рынок",
  exchange: "Учебная биржа",
  dialogue: "Диалог с WIND",
  multiple: "Несколько ответов",
  open: "Открытый вопрос",
};

export const exercisesByTopic = Object.fromEntries(
  Object.keys(topicNames).map((topic) => [topic, exercises.filter((exercise) => exercise.topic === topic)]),
) as Record<CurriculumTopic, Exercise[]>;

export function readDifficulty(value: unknown): Difficulty {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 5 ? value as Difficulty : 2;
}
