import { profileStore, signedIn } from "../mvp/client";
import { learningAchievements, legacyStartingXP } from "./profile";
import { exerciseById, exercisesByTopic, scenarioById } from "../../wind-knowledge/catalog";
import { readTaskDraft, type TaskDraft } from "../../wind-knowledge/taskState.mjs";
import { readTraining, type Training } from "../../wind-knowledge/training";
import { migrateAdaptivePath, readAdaptivePath, type AdaptivePath } from "./adaptivePath";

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
export type LearningProgress = {
  startingXP: 0 | typeof legacyStartingXP;
  completed: string[];
  training: Training;
  drafts: Record<string, TaskDraft | undefined>;
  path?: AdaptivePath;
};
export type TopicStatus = "complete" | "available" | "locked";
export const topicIds = Object.keys(topics) as TopicId[];

const allLessons: Lesson[] = Object.values(topics).flatMap(({ lessons }): readonly Lesson[] => lessons);

export function normalizeDraft(id: string, value: unknown): TaskDraft | undefined {
  const activity = exerciseById.get(id)?.activity;
  if (activity) return readTaskDraft(activity, value, activity.kind === "story" ? scenarioById.get(activity.scenario) : undefined);
  const lesson = allLessons.find((entry) => entry.id === id)?.exercise;
  if (typeof value === "number" && lesson?.answers.includes(value)) return value;
}

export function readInitialLearningProgress(): LearningProgress {
  let startingXP: LearningProgress["startingXP"] = 0;
  let finishedHabits = false;
  try {
    // The presentation also stores the seasonal setting and can be visited independently.
    const visited = profileStore.keys().some((key) => key.startsWith("denc.") && key !== "denc.app.christmasMode");
    if (!signedIn() && visited) startingXP = legacyStartingXP;
    finishedHabits = profileStore.getItem("denc.lessons.habits") === "true";
  } catch {
    // Start with an empty profile when browser storage is unavailable.
  }
  return readLearningProgress({ startingXP, completed: finishedHabits ? ["habits"] : [] });
}

export function readLearningProgress(value: unknown): LearningProgress {
  const stored = value as Partial<LearningProgress> | undefined;
  if (!Array.isArray(stored?.completed)) return readInitialLearningProgress();
  const startingXP = stored.startingXP === 0 ? 0 : legacyStartingXP;
  const complete = new Set(stored.completed);
  const training = readTraining(stored.training);
  const previous = allLessons.filter(({ id, initial }) => complete.has(id) || startingXP > 0 && initial).map(({ id }) => id);
  const knowledge = [...exerciseById.keys()].filter((id) => complete.has(id) || (training.results[id]?.correct ?? 0) > 0);
  const drafts: LearningProgress["drafts"] = {};
  if (stored.drafts && typeof stored.drafts === "object") {
    for (const [id, value] of Object.entries(stored.drafts)) {
      const draft = normalizeDraft(id, value);
      if (draft !== undefined) drafts[id] = draft;
    }
  }
  const completed = [...previous, ...knowledge];
  return { startingXP, completed, training, drafts,
    path: stored.path ? readAdaptivePath(stored.path) : migrateAdaptivePath(completed, training.results) };
}

export function getTopicProgress(id: TopicId, progress: LearningProgress) {
  const legacy: readonly Lesson[] = topics[id].lessons;
  const lessons = legacy.filter((lesson) => lesson.exercise || progress.completed.includes(lesson.id));
  const finished = lessons.filter((lesson) => progress.completed.includes(lesson.id)).length;
  const next = lessons.find((lesson) => lesson.exercise && !progress.completed.includes(lesson.id));
  const program = exercisesByTopic[id];
  const completedIds = new Set(progress.completed);
  const programFinished = program.filter((exercise) => completedIds.has(exercise.id)).length;
  const nextExercise = program.find((exercise) => !completedIds.has(exercise.id));
  const mastered = program.length > 0 && programFinished === program.length;
  const total = lessons.length + program.length;
  const complete = finished + programFinished;
  const earnedBefore = lessons.length > 0 && finished === lessons.length;
  const status: TopicStatus = earnedBefore || mastered ? "complete" : next || nextExercise ? "available" : "locked";
  const stage: 1 | 2 | 3 = status === "complete" ? 3 : complete > 0 ? 2 : 1;

  return { total, finished: complete, status, stage, next, nextExercise, programFinished, programTotal: program.length, mastered };
}

export function getLearningSummary(progress: LearningProgress) {
  const topicProgress = topicIds.map((id) => ({ id, ...getTopicProgress(id, progress) }));
  const nextTopic = (topicProgress.find(({ next }) => next) ?? topicProgress.find(({ nextExercise }) => nextExercise))?.id;
  const xp = progress.completed.reduce((total, id) => total
    + (exerciseById.get(id)?.reward ?? allLessons.find((lesson) => lesson.id === id)?.reward ?? 0), progress.startingXP + (progress.path?.extraXP ?? 0));
  const started = progress.completed.length > 0 || (progress.path?.history.length ?? 0) > 0;
  const achievements = [
    ...learningAchievements.filter(({ id, lesson }) => id === "first" ? started : progress.completed.includes(lesson)),
    ...topicProgress.filter(({ mastered }) => mastered).map(({ id }) => ({
      id: `program-${id}`, title: topics[id].name, description: "Выполнены все задания темы",
    })),
  ];
  return { xp, nextTopic, achievements };
}
