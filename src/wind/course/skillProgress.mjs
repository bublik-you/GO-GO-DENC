import config from "./education.config.json" with { type: "json" };
import { lessonIds } from "./route.mjs";
const valid = new Set(lessonIds);

const dayMs = 86_400_000;
const maxHistory = 48;

const tags = new Set(["choice", "multiple", "match", "sequence", "sort", "number", "allocation", "story", "model", "compare", "error", "other"]);
const level = number => Math.min(5, Math.max(1, number));
const safeTime = value => Number.isSafeInteger(value) && value >= 0 && value <= 8.64e15;

function validAttempt(item) {
  return item && typeof item.task === "string" && item.task.length > 0 && item.task.length <= 110
    && Number.isInteger(item.difficulty) && item.difficulty >= 1 && item.difficulty <= 5 && tags.has(item.format)
    && typeof item.correct === "boolean" && typeof item.hint === "boolean" && typeof item.review === "boolean" && safeTime(item.at);
}

export function readSkills(input) {
  if (!input || typeof input !== "object") return {};
  return Object.fromEntries(Object.entries(input).flatMap(([id, value]) => {
    if (!valid.has(id) || !value || !Array.isArray(value.history)) return [];
    const history = value.history.filter(validAttempt).slice(-maxHistory);
    if (!history.length) return [];
    return [[id, {
      history,
      due: safeTime(value.due) ? value.due : history.at(-1).at,
      stage: Number.isInteger(value.stage) ? Math.min(config.reviewDays.length - 1, Math.max(0,value.stage)) : 0,
      attempts: Math.max(history.length, Number.isSafeInteger(value.attempts) ? value.attempts : 0),
      correct: Math.max(history.filter(item => item.correct).length, Number.isSafeInteger(value.correct) ? value.correct : 0),
      hints: Math.max(history.filter(item => item.hint).length, Number.isSafeInteger(value.hints) ? value.hints : 0),
      lastStudy: safeTime(value.lastStudy) ? value.lastStudy : undefined,
      lastReview: safeTime(value.lastReview) ? value.lastReview : undefined,
      difficulty: Number.isInteger(value.difficulty) ? level(value.difficulty) : 1,
      repair: value.repair === true,
      completed: Array.isArray(value.completed) ? [...new Set(value.completed.filter(task => typeof task === "string" && task.length <= 110))].slice(-48) : [...new Set(history.filter(item => item.correct).map(item => item.task))],
    }]];
  }));
}

export function recordSkill(skills, id, attempt) {
  if (!valid.has(id) || !validAttempt(attempt)) return skills;
  const previous = skills[id];
  const history = [...(previous?.history ?? []), attempt].slice(-maxHistory);
  const recent = history.slice(-6);
  const independent = recent.filter((item,index) => item.correct && !item.hint &&
    !recent.slice(0,index).some(prior => prior.task === item.task));
  const distinctFailures = new Set(recent.filter(item => !item.correct).map(item => item.task));
  const baseLevel = previous?.difficulty ?? attempt.difficulty;
  let difficulty = baseLevel;
  if (!attempt.correct && (distinctFailures.size >= 2 || recent.slice(-3).filter(item => !item.correct).length === 3)) {
    const earlier = recent.slice(0,-1).reverse().find(item => !item.correct);
    if (earlier?.difficulty === attempt.difficulty && attempt.difficulty >= baseLevel) difficulty = level(baseLevel - 1);
  } else if (attempt.correct && !attempt.hint && attempt.difficulty >= baseLevel) {
    const ready = independent.filter(item => item.difficulty >= baseLevel);
    if (ready.length >= 3 && !recent.slice(-3).some(item => !item.correct || item.hint)) difficulty = level(baseLevel + 1);
  }

  const previousError = previous?.history.findLast(item => item.task === attempt.task && !item.correct);
  const cleared = previous?.history.findLast(item => item.task === attempt.task && item.correct);
  const corrected = previousError && (!cleared || previousError.at >= cleared.at);
  const wasDue = !previous || previous.due <= attempt.at;
  let stage = previous?.stage ?? 0;
  let due = previous?.due ?? attempt.at;
  let repair = previous?.repair ?? false;
  if (!attempt.correct) {
    stage = Math.max(0, stage - 1);
    due = attempt.at;
    repair = true;
  } else if (attempt.review && wasDue && !attempt.hint && !corrected) {
    due = attempt.at + config.reviewDays[stage] * dayMs;
    stage = Math.min(config.reviewDays.length - 1, stage + 1);
    repair = false;
  } else if (attempt.hint || corrected) {
    due = Math.min(due, attempt.at);
    repair = true;
  } else if (!previous || (wasDue && !repair)) {
    due = attempt.at + config.reviewDays[stage] * dayMs;
  }

  return { ...skills, [id]: {
    history, due, stage, difficulty, repair,
    attempts: (previous?.attempts ?? 0) + 1,
    correct: (previous?.correct ?? 0) + Number(attempt.correct),
    hints: (previous?.hints ?? 0) + Number(attempt.hint),
    lastStudy: attempt.review ? previous?.lastStudy : attempt.at,
    lastReview: attempt.review ? attempt.at : previous?.lastReview,
    completed: [...new Set([...(previous?.completed ?? []), ...(attempt.correct ? [attempt.task] : [])])].slice(-48),
  }};
}

export function mastery(progress) {
  if (!progress?.correct) return 0;
  const { distinct, firstTry, higherDifficulty, spaced, recentMistake } = config.scores;
  const seen = new Set();
  let points = 0;
  const reviewDays = new Set();
  for (const [index, item] of progress.history.entries()) {
    if (!item.correct) continue;
    if (!seen.has(item.task)) {
      points += distinct + higherDifficulty * (item.difficulty - 1);
      const retries = progress.history.slice(0,index).some(prior => prior.task === item.task && !prior.correct);
      if (!item.hint && !retries) points += firstTry;
      seen.add(item.task);
    }
    const reviewedDay = Math.floor(item.at / dayMs);
    if (item.review && !item.hint && !reviewDays.has(reviewedDay) &&
      progress.history.slice(0,index).some(prior => prior.correct && reviewedDay > Math.floor(prior.at / dayMs))) {
      points += spaced;
      reviewDays.add(reviewedDay);
    }
  }
  points -= progress.history.slice(-4).filter(item => !item.correct).length * recentMistake;
  const ceiling = seen.size === 1 ? 24 : seen.size === 2 ? 49 : seen.size === 3 && reviewDays.size < 2 ? 74 : reviewDays.size < 2 ? 89 : 100;
  return Math.min(ceiling, Math.max(0, points));
}

export function masteryLabel(score) {
  if (score < 25) return "Знакомство";
  if (score < 50) return "Изучение";
  if (score < 75) return "Закрепление";
  if (score < 90) return "Уверенное освоение";
  return "Устойчивый навык";
}
