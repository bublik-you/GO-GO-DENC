import { exerciseById, exercises } from "./catalog";
import type { CurriculumTopic, Difficulty, Exercise } from "./types";

export type Result = { attempts: number; correct: number; streak: number; lastAt: number; reviewAt: number };
export type Attempt = { id: string; correct: boolean; at: number };
export type Training = { results: Record<string, Result>; history: Attempt[] };
export const emptyTraining: Training = { results: {}, history: [] };

const day = 86_400_000;
const intervals = [1, 3, 7, 14, 30];
const isCounter = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const isDate = (value: unknown): value is number => isCounter(value) && value <= 8.64e15;

function readResult(value: unknown): Result | undefined {
  const item = value as Partial<Result> | null;
  if (!item || !isCounter(item.attempts) || item.attempts === 0 || !isCounter(item.correct)
    || !isCounter(item.streak) || !isDate(item.lastAt) || !isDate(item.reviewAt)
    || item.correct > item.attempts || item.streak > item.correct || item.reviewAt < item.lastAt) return;
  return { attempts: item.attempts, correct: item.correct, streak: item.streak, lastAt: item.lastAt, reviewAt: item.reviewAt };
}

export function readTraining(value: unknown): Training {
  const stored = value as Partial<Training> | undefined;
  const results: Training["results"] = {};
  if (stored?.results && typeof stored.results === "object") {
    for (const [id, value] of Object.entries(stored.results)) {
      const valid = exerciseById.has(id) && readResult(value);
      if (valid) results[id] = valid;
    }
  }
  const history = (Array.isArray(stored?.history) ? stored.history.slice(-300) : [])
    .filter((event) => event && exerciseById.has(event.id) && typeof event.correct === "boolean" && isDate(event.at))
    .map(({ id, correct, at }) => ({ id, correct, at }));
  return { results, history };
}

export function recordAttempt(training: Training, id: string, correct: boolean, at: number): Training {
  const past = training.results[id];
  const advance = !past?.streak || at >= past.reviewAt;
  const streak = correct ? (past?.streak ?? 0) + Number(advance) : 0;
  const spacing = correct ? day * intervals[Math.min(streak - 1, intervals.length - 1)] : day;
  const reviewAt = correct && !advance ? past.reviewAt : at + spacing;
  return {
    results: {
      ...training.results,
      [id]: { attempts: (past?.attempts ?? 0) + 1, correct: (past?.correct ?? 0) + Number(correct),
        streak, lastAt: at, reviewAt },
    },
    history: [...training.history.slice(-299), { id, correct, at }],
  };
}

export function topicSkills(training: Training) {
  const grouped = new Map<CurriculumTopic, { attempts: number; correct: number; mastered: number; practiced: number; lastAt: number }>();
  for (const [id, result] of Object.entries(training.results)) {
    const exercise = exerciseById.get(id);
    if (!exercise) continue;
    const topic = exercise.topic;
    const counts = grouped.get(topic) ?? { attempts: 0, correct: 0, mastered: 0, practiced: 0, lastAt: 0 };
    grouped.set(topic, {
      attempts: counts.attempts + result.attempts, correct: counts.correct + result.correct,
      mastered: counts.mastered + Number(result.correct > 0), practiced: counts.practiced + 1, lastAt: Math.max(counts.lastAt, result.lastAt),
    });
  }
  return grouped;
}

export function recommendExercises(training: Training, level: Difficulty, mode: "learn" | "review" | "quiz", now: number,
  topic?: CurriculumTopic, concept?: string): Exercise[] {
  const latest = training.history.slice(-30);
  const trouble = new Set(latest.filter((entry) => !entry.correct && !training.results[entry.id]?.streak)
    .flatMap(({ id }) => exerciseById.get(id)?.concepts ?? []));
  const recentSuccess = new Set(latest.slice(-5).filter(({ correct }) => correct).map(({ id }) => id));
  const higher = recentSuccess.size >= 4;
  const limit = Math.min(5, level + Number(higher));
  const items = mode === "review" ? [...exerciseById.values()] : exercises;
  const eligible = items.filter((item) => (!topic || topic === item.topic) && (!concept || item.concepts.includes(concept)));
  if (mode === "review") {
    return eligible.filter(({ id }) => (training.results[id]?.reviewAt ?? Infinity) <= now)
      .sort((a, b) => training.results[a.id].reviewAt - training.results[b.id].reviewAt).slice(0, 8);
  }
  if (mode === "quiz") {
    const studied = new Set(Object.keys(training.results).flatMap((id) => exerciseById.get(id)?.concepts ?? []));
    const quick = eligible.filter(({ difficulty, activity }) => difficulty <= limit
      && !["story", "market", "exchange", "allocation", "plan"].includes(activity.kind));
    const familiar = quick.filter((item) => item.concepts.some((tag) => studied.has(tag)));
    const pool = familiar.length ? familiar : quick;
    return pool.sort((a, b) => rank(b) - rank(a));
  }
  return eligible.filter((item) => item.difficulty <= limit && !training.results[item.id]?.correct)
    .sort((a, b) => rank(b) - rank(a));

  function rank(item: Exercise) {
    const revisit = Boolean(training.results[item.id]);
    const related = item.concepts.some((tag) => trouble.has(tag));
    const proximity = Math.abs(item.difficulty - (related ? Math.max(1, level - 1) : limit));
    return (related ? 8 : 0) - proximity * 2 - Number(revisit) * (mode === "quiz" ? 3 : 12);
  }
}
