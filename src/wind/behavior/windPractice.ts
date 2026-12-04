import { conceptById, exercises } from "../../wind-knowledge/catalog";
import type { CurriculumTopic, Decision, Difficulty, Exercise } from "../../wind-knowledge/types";

export type WindPractice = Exercise & { activity: Decision };

const questions = exercises.filter((exercise): exercise is WindPractice => {
  const { activity } = exercise;
  return "options" in activity && activity.kind !== "dialogue" && activity.options.length === 3;
});

export function pickWindPractice({ conceptId, topic, difficulty, used }: {
  conceptId?: string; topic?: CurriculumTopic; difficulty: Difficulty; used: ReadonlySet<string>;
}) {
  const related = conceptId ? conceptById.get(conceptId)?.related ?? [] : [];
  const available = questions.filter(({ id }) => !used.has(id));
  const pool = available.length ? available : questions;
  const score = (item: WindPractice) => {
    const relevance = conceptId && item.concepts.includes(conceptId) ? 0
      : item.concepts.some((id) => related.includes(id)) ? 1
        : topic && item.topic === topic ? 2 : 3;
    return relevance * 8 + Math.abs(item.difficulty - difficulty);
  };
  return pool.reduce((best, item) => score(item) < score(best) ? item : best, pool[0]);
}
