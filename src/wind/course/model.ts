import { exerciseById } from "../../wind-knowledge/catalog";
import type { TaskDraft } from "../../wind-knowledge/taskState.mjs";
import { isLedgerDate, localLedgerDate } from "../data/ledger";
import type { Intent, Topic } from "../mvp/model";
import intro from "./intro.json";
import type { ModelDraft } from "./Models";
import { groupOf,lessonIds,root,unlockReason } from "./route.mjs";
import { libraryGroupById,libraryGroups,libraryLessons,libraryLessonById,type Lesson } from "./library";
export type { Lesson } from "./library";
import { readSkills, recordSkill, type Attempt, type Skills } from "./skillProgress.mjs";
export { root };


export const starters = intro;
export const directions = {
  budget: "Личные финансы",
  economy: "Основы экономики",
  savings: "Накопления и цели",
  habits: "Финансовая психология",
  security: "Финансовая безопасность",
} satisfies Record<Topic, string>;
export const topics = Object.keys(directions) as Topic[];
export function topicOf(id:string):Topic {
  const group = libraryLessonById.get(id)?.group;
  return group ? libraryGroupById.get(group)!.intent : id.split("-")[0] as Topic;
}


type Session = {
  step: number; // -1 for the introduction, then 0, 1, 2
  draft?: TaskDraft;
  checked?: number;
  errors: number;
  earned: number;
  attempts?: number;
  hint?: boolean;
  explore?: boolean;
  modelDraft?: ModelDraft;
};

export type Course = {
  done: string[];
  // A solved task is identified by its slot in the course. Old XP belongs to the legacy profile.
  solved: Record<string, { task: string; legacy: boolean }>;
  sessions: Record<string, Session>;
  recent?: string;
  lastCompleted?: string;
  practice?: Topic;
  days: string[];
  daily?: string;
  skills: Skills;
};

export const initialCourse: Course = { done: [], solved: {}, sessions: {}, days: [], skills: {} };
const count = (x: unknown) => typeof x === "number" && Number.isSafeInteger(x) && x >= 0 ? x : 0;
const slot = (id: string, index: number) => id + "/" + index;

function readModelDraft(data:unknown): ModelDraft|undefined {
  const draft=data as Partial<ModelDraft>|null;
  if (!draft?.values || typeof draft.values!=="object") return;
  const values=Object.fromEntries(Object.entries(draft.values).slice(0,16).filter(([id,value])=>
    /^[a-z]{2,20}$/.test(id) && typeof value==="number"&&Number.isFinite(value)));
  return {values,method:draft.method==="declining"?"declining":"annuity"};
}

export function readCourse(value: unknown): Course {
  const raw = value as Partial<Course> | null;
  if (!raw || typeof raw !== "object") return initialCourse;
  const solved: Course["solved"] = {};
  const sessions: Course["sessions"] = {};
  for (const id of lessonIds) {
    for (let i = 0; i < 3; i++) {
      const key = slot(id, i);
      const entry = raw.solved?.[key];
      const importedTask=libraryLessonById.get(id)?.tasks[i];
      if (entry && (importedTask ? entry.task===importedTask : exerciseById.has(entry.task))) solved[key] = { task: entry.task, legacy: !!entry.legacy };
    }
    const session = raw.sessions?.[id];
    if (!session || ![-1,0,1,2].includes(session.step)) continue;
    sessions[id] = {
      step: session.step, draft: session.draft, earned: count(session.earned), errors: count(session.errors),
      attempts: count(session.attempts), hint: session.hint === true, explore: session.explore === true, modelDraft:readModelDraft(session.modelDraft),
      checked: session.checked === undefined || !solved[slot(id, session.step)] ? undefined : count(session.checked),
    };
  }
  const done = lessonIds.filter(id => Array.isArray(raw.done) && raw.done.includes(id)
    && [0,1,2].every(i => solved[slot(id, i)]));
  const recent = raw.recent && lessonIds.includes(raw.recent) && sessions[raw.recent] ? raw.recent : undefined;
  const days = Array.isArray(raw.days) ? [...new Set(raw.days.filter(isLedgerDate))].sort() : [];
  return { done, solved, sessions, recent, lastCompleted:raw.lastCompleted&&done.includes(raw.lastCompleted)?raw.lastCompleted:undefined, days, skills:readSkills(raw.skills), daily: isLedgerDate(raw.daily) ? raw.daily : undefined,
    practice: raw.practice && topics.includes(raw.practice) ? raw.practice : undefined };
}

export function migrateCourse(course: Course, legacy: string[], lessons = starters): Course {
  if (!legacy.length) return course;
  const solved = { ...course.solved };
  const done = [...course.done];
  let changed = false;
  for (const lesson of lessons) {
    lesson.tasks.forEach((task, i) => {
      const key = slot(lesson.id, i);
      if (!solved[key] && legacy.includes(task)) {
        solved[key] = { task, legacy: true };
        changed = true;
      }
    });
    if (!done.includes(lesson.id) && !course.sessions[lesson.id] && lesson.tasks.every((_, i) => solved[slot(lesson.id, i)])) {
      done.push(lesson.id);
      changed = true;
    }
  }
  return changed ? { ...course, solved, done } : course;
}

export function available(course: Course, id: string, premium: boolean) {
  return !unlockReason(course.done,id,premium);
}

function recommend(course: Course, intent: Intent, premium: boolean) {
  const pending = lessonIds.filter(id => available(course, id, premium) && !course.done.includes(id));
  const waiting = [course.recent, ...pending].find(id => id && course.sessions[id] && available(course, id, premium));
  if (waiting) return { id: waiting, reason: "В этом уроке сохранились твои ответы. Продолжим с последнего шага." };
  const lastImported=course.lastCompleted&&libraryLessonById.get(course.lastCompleted);
  if (lastImported) {
    const continuation=pending.find(id=>libraryLessonById.get(id)?.group===lastImported.group);
    if(continuation) return {id:continuation,reason:"Продолжи начатое направление. Следующее облако открыто."};
  }
  if (!course.done.includes(root)) return { id: root, reason: "Начнём с расчёта свободного остатка. Можно также выбрать любую тему облачного древа." };
  const byTopic = (topic?: Topic) => pending.find(id => topicOf(id) === topic);
  const weakSkill = pending.find(id => course.skills[id]?.repair);
  if (weakSkill) return { id: weakSkill, reason:"WIND предложит пошаговый разбор навыка, который пока требует практики." };
  const mistake = byTopic(course.practice);
  if (mistake) return { id: mistake, reason: "В прошлый раз здесь понадобилась ещё одна попытка. Закрепим навык на другом примере." };
  const habit = byTopic(intent.habit);
  if (habit) return { id: habit, reason: intent.habitReason || "Тема подходит к твоим записям в разделе «Финансы»." };
  // Keep the diagnosis linked to its original introductory quests. The
  // imported courses continue that choice or can be selected independently.
  const weak = intent.weak.map(topic=>pending.find(id=>!libraryLessonById.has(id)&&topicOf(id)===topic)).find(Boolean);
  if (weak) return { id: weak, reason: "На диагностике этот вопрос вызвал затруднение. Разберём его на практике." };
  const goal = byTopic(intent.goal);
  if (goal) return { id: goal, reason: "Ты выбрал эту цель при знакомстве. Посмотрим, какое решение к ней приблизит." };
  const interest = intent.interests.map(byTopic).find(Boolean);
  if (interest) return { id: interest, reason: "Ты отметил эту тему среди интересов. Давай попробуем её на практике." };
  const importedWeak = intent.weak.map(byTopic).find(Boolean);
  if (importedWeak) return { id: importedWeak, reason:"Начни с понятия, которое стоит закрепить после диагностики." };
  const suitable = pending.find(id => (libraryLessonById.get(id)?.difficulty ?? Number(id.at(-1))) <= intent.level);
  if (suitable || pending.length) return { id: suitable ?? pending[0], reason: "Здесь можно применить то, что ты уже умеешь, и освоить новый приём." };
  const revisit = (course.practice ?? intent.goal) + "-1";
  return { id: revisit, reason: "Доступные уроки пройдены. Повтори задания по своей теме или проверь решения в симуляторе." };
}

function streak(days: string[]) {
  // Local calendar dates avoid a 23 or 25 hour day turning into a missed visit.
  const cursor = new Date();
  const previous = () => cursor.setDate(cursor.getDate() - 1);
  const active = new Set(days);
  if (!active.has(localLedgerDate(cursor))) previous();
  let total = 0;
  while (active.has(localLedgerDate(cursor))) { total++; previous(); }
  return total;
}

export function courseSummary(course: Course, intent: Intent, premium: boolean) {
  const { id, reason } = recommend(course, intent, premium);
  const title = libraryLessonById.get(id)?.title ?? starters.find(lesson => lesson.id === id)?.title ?? directions[topicOf(id)] + " · Урок " + id.at(-1);
  const entitled = new Set(Object.values(course.solved).filter(entry => !entry.legacy).map(entry => entry.task));
  const xp = [...entitled].reduce((sum, task) => sum + (exerciseById.get(task)?.reward ?? 0), 0);
  return {
    id, title, reason, xp, streak: streak(course.days), tasks: Object.keys(course.solved).length, lessons: course.done.length,
    freeComplete: starters.every(lesson => course.done.includes(lesson.id)),
    curriculumTotal:libraryLessons.length,
    curriculumDone:course.done.filter(id=>libraryLessonById.has(id)).length,
    byTopic: libraryGroups.map(group=>({ title:group.title, topic:group.id,total:group.ids.length,
      done:group.ids.filter(id=>course.done.includes(id)).length,
      practiceDone:course.done.filter(id=>!libraryLessonById.has(id)&&groupOf(id)===group.id).length })),

  };
}

export function withSession(course: Course, id: string, patch: Partial<Session> = {}): Course {
  const previous = course.sessions[id] ?? { step: -1, earned: 0, errors: 0 };
  return { ...course, recent: id, sessions: { ...course.sessions, [id]: { ...previous, ...patch } } };
}

export function answer(course: Course, lesson: Lesson, correct: boolean, draft?: TaskDraft, legacy: string[] = [],
  details?: Pick<Attempt, "difficulty"|"format"|"hint">) {
  const session = course.sessions[lesson.id];
  if (!session || session.step < 0 || session.checked !== undefined) return { course, earned: 0 };
  const task = lesson.tasks[session.step];
  if (details) {
    const skills = recordSkill(course.skills, lesson.id, { task, at:Date.now(), correct, review:false, ...details });
    course = {...course, skills};
  }
  if (!correct) return { course: withSession(course, lesson.id, { errors: session.errors + 1,
    attempts: (session.attempts ?? 0) + 1, draft }), earned: 0 };
  const key = slot(lesson.id, session.step);
  const solved = course.solved[key];
  const earned = solved || legacy.includes(task) ? 0 : exerciseById.get(task)!.reward;
  const next = withSession(course, lesson.id, { draft, checked: earned, earned: session.earned + earned });
  const today = localLedgerDate();
  return { course: { ...next,
    solved: { ...course.solved, [key]: solved ?? { task, legacy: legacy.includes(task) } },
    days: course.days.includes(today) ? course.days : [...course.days, today],
  }, earned };
}

export function advance(course: Course, id: string): Course {
  const session = course.sessions[id];
  if (!session || (session.step >= 0 && session.checked === undefined)) return course;
  if (session.step < 2) return withSession(course, id, { step: session.step + 1, draft: undefined, checked: undefined, attempts: 0, hint: false, explore: false });
  const sessions = { ...course.sessions };
  delete sessions[id];
  return { ...course, done: course.done.includes(id) ? course.done : [...course.done, id],
    practice: session.errors ? topicOf(id) : undefined, sessions, recent: undefined, lastCompleted:id };
}
