import { profile } from "./profile";

export type Lesson = {
  id: string;
  name: string;
  reward: number;
  initial?: boolean;
  exercise?: {
    question: string;
    answers: readonly number[];
    correct: number;
    retry: string;
    explanation: string;
  };
};

type Topic = { name: string; lessons: readonly Lesson[] };

export const topics = {
  budget: {
    name: "Основы личного бюджета",
    lessons: [{ id: "budget-intro", name: "Доходы и расходы", reward: 0, initial: true }],
  },
  habits: {
    name: "Финансовые привычки",
    lessons: [{
      id: "habits",
      name: "Финансовые привычки",
      reward: 60,
      exercise: {
        question: "Ты выделил 1 500 ₽ на покупки и уже потратил 950 ₽. Сколько осталось в этой категории?",
        answers: [450, 550, 650],
        correct: 550,
        retry: "Попробуй вычесть 950 ₽ из 1 500 ₽.",
        explanation: "1 500 ₽ − 950 ₽ = 550 ₽. Столько ещё можно потратить по плану.",
      },
    }],
  },
  savings: { name: "Накопления", lessons: [] },
  banking: { name: "Банковские продукты", lessons: [] },
  credit: { name: "Кредиты и долги", lessons: [] },
  investing: { name: "Инвестиционная грамотность", lessons: [] },
  taxes: { name: "Налоги", lessons: [] },
  security: { name: "Финансовая безопасность", lessons: [] },
} satisfies Record<string, Topic>;

export type TopicId = keyof typeof topics;
export type LearningProgress = { completed: string[] };
export type TopicStatus = "complete" | "available" | "locked";
export const topicIds = Object.keys(topics) as TopicId[];
export const topicCount = topicIds.length;

const allLessons: Lesson[] = Object.values(topics).flatMap(({ lessons }): readonly Lesson[] => lessons);

export function readLegacyLearningProgress(): LearningProgress {
  let finishedHabits = false;
  try {
    finishedHabits = window.localStorage.getItem("denc.lessons.habits") === "true";
  } catch {
    // The demo topic is still available when storage is blocked.
  }
  return readLearningProgress({ completed: finishedHabits ? ["habits"] : [] });
}

export function readLearningProgress(value: unknown): LearningProgress {
  const stored = value as Partial<LearningProgress> | undefined;
  if (!Array.isArray(stored?.completed)) return readLegacyLearningProgress();
  const complete = stored.completed;
  return { completed: allLessons.filter(({ id, initial }) => initial || complete.includes(id)).map(({ id }) => id) };
}

export function getTopicProgress(id: TopicId, progress: LearningProgress) {
  const lessons: readonly Lesson[] = topics[id].lessons;
  const finished = lessons.filter((lesson) => progress.completed.includes(lesson.id)).length;
  const next = lessons.find((lesson) => lesson.exercise && !progress.completed.includes(lesson.id));
  const isComplete = lessons.length > 0 && finished === lessons.length;
  const status: TopicStatus = isComplete ? "complete" : next ? "available" : "locked";
  const stage: 1 | 2 | 3 = isComplete ? 3 : finished > 0 ? 2 : 1;

  return { total: lessons.length, finished, status, stage, next };
}

export function getLearningSummary(progress: LearningProgress) {
  const completedTopics = topicIds.filter((id) => getTopicProgress(id, progress).status === "complete").length;
  const nextTopic = topicIds.find((id) => getTopicProgress(id, progress).next);
  const xp = allLessons.reduce<number>((total, lesson) => (
    progress.completed.includes(lesson.id) ? total + lesson.reward : total
  ), profile.xp);
  const achievements = profile.achievements.filter(({ lesson }) => progress.completed.includes(lesson));
  return { xp, completedTopics, nextTopic, achievements };
}
