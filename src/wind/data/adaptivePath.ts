import { exerciseById, scenarioById } from "../../wind-knowledge/catalog";
import { gradeTask, readTaskDraft, type TaskDraft } from "../../wind-knowledge/taskState.mjs";
import { recordAttempt, topicSkills } from "../../wind-knowledge/training";
import { readLessonPlan } from "../../wind-knowledge/lessonPlan.mjs";
import type { CurriculumTopic, Difficulty, Exercise } from "../../wind-knowledge/types";
import { baseBlockById, baseBlocks, directionIds, extensionBlock, extensionId, foundation, sceneCount,
  type Extension, type PathBlock } from "./adaptiveContent";
import type { LearningProgress } from "./lessons";

type Answer = { correct: boolean; earned: number; value?: TaskDraft };
export type PathSession = {
  step: "article" | "practice" | "result";
  index: number;
  answers: Answer[];
  drafts: Record<string, TaskDraft | undefined>;
  bonus?: number;
};
type Run = { id: string; at: number; reviewAt: number; streak: number; answers: boolean[]; earned: number };
export type AdaptivePath = {
  generated: Extension[];
  history: Run[];
  sessions: Record<string, PathSession>;
  active?: string;
  extraXP: number;
  rewarded: string[];
};
export const initialPath: AdaptivePath = { generated: [], history: [], sessions: {}, extraXP: 0, rewarded: [] };
export type LearningIntent = { goal?: CurriculumTopic; budget?: "budget" | "habits"; difficulty: Difficulty };
export type Recommendation = { block: PathBlock; reason: string; extension?: Extension };

const day = 86_400_000;
const intervals = [1, 3, 7, 14, 30];
const count = (value: unknown): value is number => typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
const date = (value: unknown): value is number => count(value) && value <= 8.64e15;
const isTopic = (value: unknown): value is CurriculumTopic => directionIds.some((id) => id === value);
export const readPathTopic = (value: unknown) => isTopic(value) ? value : undefined;
const scenario = (exercise: Exercise) => exercise.activity.kind === "story" ? scenarioById.get(exercise.activity.scenario) : undefined;

export function readAdaptivePath(value: unknown): AdaptivePath {
  if (!value || typeof value !== "object") return initialPath;
  const raw = value as Partial<AdaptivePath>;
  const generated: Extension[] = [];
  const known = new Map(baseBlockById);
  const generatedInput = Array.isArray(raw.generated) ? [...raw.generated].sort((a, b) => (a?.sequence ?? 0) - (b?.sequence ?? 0)) : [];
  for (const spec of generatedInput) {
    if (!spec || !count(spec.sequence) || spec.sequence < 1 || spec.sequence > 1_000_000_000
      || !isTopic(spec.topic) || !count(spec.difficulty) || spec.difficulty < 1 || spec.difficulty > 5
      || !count(spec.scene) || spec.scene >= sceneCount || !Array.isArray(spec.parents)
      || spec.parents.length < 1 || spec.parents.length > 2 || !spec.parents.every((id) => known.has(id))
      || known.has(extensionId(spec.sequence))) continue;
    const item = { sequence: spec.sequence, topic: spec.topic, difficulty: spec.difficulty, scene: spec.scene,
      format: readLessonPlan({ scene: spec.scene, format: spec.format })?.format,
      parents: [...new Set(spec.parents)], related: readPathTopic(spec.related), repair: spec.repair === true };
    generated.push(item);
    known.set(extensionId(item.sequence), extensionBlock(item));
  }
  const history: Run[] = [];
  for (const run of Array.isArray(raw.history) ? raw.history : []) {
    const block = known.get(run?.id);
    if (!block || !date(run.at) || !date(run.reviewAt) || run.reviewAt < run.at || !count(run.streak)
      || !count(run.earned) || !Array.isArray(run.answers) || run.answers.length !== block.practice.length
      || run.answers.some((answer) => typeof answer !== "boolean")) continue;
    history.push({ id: run.id, at: run.at, reviewAt: run.reviewAt, streak: run.streak, earned: run.earned, answers: run.answers });
  }
  const sessions: AdaptivePath["sessions"] = {};
  for (const [id, input] of Object.entries(raw.sessions ?? {})) {
    const block = known.get(id);
    if (!block || !input || !["article", "practice", "result"].includes(input.step) || !count(input.index)
      || input.index >= block.practice.length || !Array.isArray(input.answers)) continue;
    const answers: Answer[] = [];
    const drafts: PathSession["drafts"] = {};
    for (const [index, exercise] of block.practice.entries()) {
      drafts[exercise.id] = readTaskDraft(exercise.activity, input.drafts?.[exercise.id], scenario(exercise));
      const answer = input.answers[index];
      if (answers.length === index && answer && typeof answer.correct === "boolean" && count(answer.earned)) {
        answers.push({ correct: answer.correct, earned: answer.earned, value: readTaskDraft(exercise.activity, answer.value, scenario(exercise)) });
      }
    }
    if (answers.length < input.index || (input.step === "result" && answers.length !== block.practice.length)) continue;
    sessions[id] = { step: input.step, index: input.index, answers, drafts, bonus: count(input.bonus) ? input.bonus : undefined };
  }
  const earnedIds = new Set(generated.flatMap((item) => known.get(extensionId(item.sequence))?.practice.map(({ id }) => id) ?? []));
  return {
    generated, history, sessions, active: raw.active && known.has(raw.active) && sessions[raw.active] ? raw.active : undefined,
    extraXP: count(raw.extraXP) ? raw.extraXP : 0,
    rewarded: [...new Set((Array.isArray(raw.rewarded) ? raw.rewarded : []).filter((id) => earnedIds.has(id)))],
  };
}

export function migrateAdaptivePath(completed: readonly string[], attempts: LearningProgress["training"]["results"]): AdaptivePath {
  const previous = new Set(completed);
  const history = baseBlocks.flatMap((block) => {
    if (!block.practice.every(({ id }) => previous.has(id))) return [];
    const at = Math.max(...block.practice.map(({ id }) => attempts[id]?.lastAt ?? 0));
    return [{ id: block.id, at, reviewAt: at + day, streak: 1, answers: block.practice.map(() => true), earned: 0 }];
  });
  return history.length ? { ...initialPath, history } : initialPath;
}

export const pathOf = (progress: LearningProgress) => progress.path ?? initialPath;
export const blocksFor = (path: AdaptivePath) => [...baseBlocks, ...path.generated.map(extensionBlock)];
const fingerprint = (block: PathBlock) => JSON.stringify(block.practice.map(({ situation, prompt, activity }) => [situation, prompt, activity]));

export function freshExtension(path: AdaptivePath, candidate: Extension): Extension {
  const known = new Set(path.generated.map((spec) => fingerprint(extensionBlock(spec))));
  let next = candidate;
  while (known.has(fingerprint(extensionBlock(next)))) {
    next = { ...next, sequence: next.sequence + 1, scene: (next.scene + 1) % sceneCount };
  }
  return next;
}

const latestRuns = (path: AdaptivePath) => new Map(path.history.map((run) => [run.id, run]));
const available = (block: PathBlock, latest: ReadonlyMap<string, Run>) =>
  block.id === foundation.id || latest.has(foundation.id) && block.parents.every((parent) => latest.has(parent));

export function visibleBlocks(path: AdaptivePath, recommendation: Recommendation) {
  const latest = latestRuns(path);
  const eligible = blocksFor(path).filter((block) => latest.has(block.id) || available(block, latest));
  if (!eligible.some((block) => block.id === recommendation.block.id)) eligible.push(recommendation.block);
  return eligible;
}

export function recommendBlock(progress: LearningProgress, intent: LearningIntent, now: number): Recommendation {
  const path = pathOf(progress);
  const latest = latestRuns(path);
  const blocks = blocksFor(path);
  const byId = new Map(blocks.map((block) => [block.id, block]));
  const inProgress = path.active ? path.sessions[path.active] : undefined;
  const active = path.active ? byId.get(path.active) : undefined;
  if (active && inProgress?.step !== "result" && available(active, latest)) {
    return { block: active, reason: "Здесь сохранена твоя практика. Продолжи с того же шага." };
  }
  if (!latest.has(foundation.id)) return { block: foundation, reason: "Короткий блок про доходы, расходы и остаток откроет направления." };

  const skills = topicSkills(progress.training);
  const misses = new Map<CurriculumTopic, number>();
  const reviewedTopics = new Map<CurriculumTopic, number>();
  for (const run of path.history.slice(-12)) {
    const block = byId.get(run.id);
    if (!block) continue;
    if (run.id !== "start") reviewedTopics.set(block.topic, (reviewedTopics.get(block.topic) ?? 0) + 1);
    run.answers.forEach((correct, index) => {
      const topic = block.practice[index]?.topic ?? block.topic;
      const current = misses.get(topic) ?? 0;
      misses.set(topic, Math.max(0, current + (correct ? -1 : 2)));
    });
  }
  for (const { id, correct } of progress.training.history.slice(-24)) {
    const topic = exerciseById.get(id)?.topic;
    if (topic && !correct && !progress.training.results[id]?.streak) misses.set(topic, (misses.get(topic) ?? 0) + 1);
  }
  const last = path.history.at(-1);
  const previous = last && byId.get(last.id);
  const repair = Boolean(last && previous && last.id !== "start" && !last.id.startsWith("practice-")
    && last.answers.filter((correct) => !correct).length >= 2);
  if (repair && previous) return extend(previous.topic, true, [previous.id]);

  const due = blocks.filter((block) => available(block, latest) && (latest.get(block.id)?.reviewAt ?? Infinity) <= now)
    .sort((a, b) => latest.get(a.id)!.reviewAt - latest.get(b.id)!.reviewAt)[0];
  if (due) return { block: due, reason: "Пришло время повторить материал. Небольшая практика поможет закрепить навык." };

  const score = (topic: CurriculumTopic) => (misses.get(topic) ?? 0) * 5 + Number(topic === intent.goal) * 14
    + Number(topic === intent.budget) * 8 - (reviewedTopics.get(topic) ?? 0) * 3;
  const candidates = blocks.filter((block) => available(block, latest) && !latest.has(block.id));
  candidates.sort((a, b) => (score(b.topic) - score(a.topic))
    + Number(b.parents.length > 1) * 5 - Number(a.parents.length > 1) * 5
    + Math.abs(a.difficulty - intent.difficulty) - Math.abs(b.difficulty - intent.difficulty));
  const next = candidates[0];
  if (next) {
    const reason = (misses.get(next.topic) ?? 0) > 0 ? "В этой теме были ошибки. Здесь можно отработать те же навыки на другом задании."
      : next.parents.length > 1 ? "Ты прошёл связанные темы. Попробуй применить их вместе."
      : next.topic === intent.goal ? "Тема приближает к цели, которую ты выбрал в настройках."
      : next.topic === intent.budget ? "Эта тема связана со структурой расходов в твоих записях."
      : skills.get(next.topic)?.mastered ? "Начальные задания уже получаются. Примени навык в новой ситуации."
      : "Эта развилка открылась после пройденного блока. Можно продолжить здесь.";
    return { block: next, reason };
  }
  const topic = [...directionIds].sort((a, b) => score(b) - score(a))[0];
  const parent = [...path.history].reverse().map(({ id }) => byId.get(id)).find((block) => block?.topic === topic && block.id !== "start");
  return extend(topic, false, [parent?.id ?? foundation.id]);

  function extend(topic: CurriculumTopic, repair: boolean, parents: string[]): Recommendation {
    const sequence = (path.generated.at(-1)?.sequence ?? 0) + 1;
    const knownSkills = skills.get(topic);
    const successful = (knownSkills?.mastered ?? 0) >= 3 || (reviewedTopics.get(topic) ?? 0) >= 2;
    const difficulty = Math.max(1, Math.min(5, intent.difficulty + (repair ? -1 : Number(successful)))) as Difficulty;
    const related = !repair && sequence % 3 === 0
      ? directionIds.find((id) => id !== topic && latest.has(id)) : undefined;
    const extension = freshExtension(path, { sequence, topic, difficulty, parents: related ? [...parents, related] : parents,
      scene: ((topic === intent.budget ? 2 : 0) + sequence) % sceneCount, repair, related });
    return { block: extensionBlock(extension), extension, reason: repair
      ? "В последнем блоке было несколько ошибок. WIND предложил более простой вариант с другим объяснением."
      : related ? "Ты освоил несколько направлений. Здесь они встречаются в одной практике."
        : "Доступен новый набор упражнений. Его сложность учитывает результаты и выбранную цель." };
  }
}

export function openPathBlock(progress: LearningProgress, id: string, extension?: Extension): LearningProgress {
  const path = pathOf(progress);
  const generated = extension && !path.generated.some((item) => extensionId(item.sequence) === id)
    ? [...path.generated, extension] : path.generated;
  const session: PathSession = path.sessions[id]?.step !== "result" && path.sessions[id]
    ? path.sessions[id] : { step: "article", index: 0, answers: [], drafts: {} };
  return { ...progress, path: { ...path, generated, active: id, sessions: { ...path.sessions, [id]: session } } };
}

export function updatePathSession(progress: LearningProgress, id: string, session: PathSession): LearningProgress {
  const path = pathOf(progress);
  return { ...progress, path: { ...path, sessions: { ...path.sessions, [id]: session } } };
}

export function answerPathBlock(progress: LearningProgress, block: PathBlock, correct: boolean, value: TaskDraft | undefined, now: number) {
  const path = pathOf(progress);
  const session = path.sessions[block.id];
  const exercise = session && block.practice[session.index];
  if (!session || session.step !== "practice" || !exercise || session.answers[session.index]) return { progress, earned: 0 };
  const draft = readTaskDraft(exercise.activity, value, scenario(exercise));
  if (gradeTask(exercise.activity, draft, scenario(exercise)) !== correct) return { progress, earned: 0 };
  const catalog = exerciseById.has(exercise.id);
  const first = correct && !(catalog ? progress.completed.includes(exercise.id) : path.rewarded.includes(exercise.id));
  const earned = first ? exercise.reward : 0;
  const nextPath = { ...path, extraXP: path.extraXP + (!catalog ? earned : 0),
    rewarded: first && !catalog ? [...path.rewarded, exercise.id] : path.rewarded };
  const updated = { ...progress, path: nextPath,
    completed: first && catalog ? [...progress.completed, exercise.id] : progress.completed,
    training: catalog ? recordAttempt(progress.training, exercise.id, correct, now) : progress.training };
  return { progress: updatePathSession(updated, block.id, { ...session, answers: [...session.answers, { correct, earned, value: draft }] }), earned };
}

export function advancePathBlock(progress: LearningProgress, block: PathBlock, now: number) {
  const path = pathOf(progress);
  const session = path.sessions[block.id];
  if (!session || session.step === "result") return progress;
  if (session.step === "article") return updatePathSession(progress, block.id, { ...session, step: "practice" });
  if (!session.answers[session.index]) return progress;
  if (session.index + 1 < block.practice.length) return updatePathSession(progress, block.id, { ...session, index: session.index + 1 });
  const answers = session.answers.map(({ correct }) => correct);
  const prior = latestRuns(path).get(block.id);
  const due = Boolean(prior && prior.reviewAt <= now);
  const useful = answers.filter(Boolean).length >= Math.ceil(answers.length / 2);
  const bonus = useful ? !prior ? 12 : due ? 8 : 0 : 0;
  const streak = useful ? (prior?.streak ?? 0) + Number(!prior || due) : 0;
  const reviewAt = prior && !due ? prior.reviewAt : now + day * intervals[Math.max(0, Math.min(intervals.length - 1, streak - 1))];
  const earned = session.answers.reduce((sum, answer) => sum + answer.earned, bonus);
  const history = [...path.history, { id: block.id, at: now, reviewAt, streak, answers, earned }];
  return updatePathSession({ ...progress, path: { ...path, history, extraXP: path.extraXP + bonus } },
    block.id, { ...session, step: "result", bonus });
}
