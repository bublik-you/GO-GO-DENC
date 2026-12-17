import { useEffect, useRef, useState } from "react";
import { ArrowRight, Brain, CalendarCheck, ChartNoAxesCombined, Check, ChevronRight, CircleCheck,
  Flag, LibraryBig, LockKeyhole, Play, ShieldCheck, ShoppingBag, Sprout, Wallet } from "lucide-react";
import { exerciseById } from "../../wind-knowledge/catalog";
import { PracticeExercise } from "../../wind-knowledge/components/PracticeExercise";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import type { Exercise } from "../../wind-knowledge/types";
import { DialogSheet } from "../components/DialogSheet";
import { WindCharacter } from "../components/WindCharacter";
import { extensionBlock, sceneCount } from "../data/adaptiveContent";
import { localLedgerDate } from "../data/ledger";
import { api, message } from "../mvp/client";
import type { Intent, Topic } from "../mvp/model";
import { available, courseSummary, directions, migrateCourse, root, starters, topicOf, withSession,
  type Course, type Lesson } from "./model";
import { LessonScreen } from "./LessonScreen";
import { TreeArt } from "./TreeArt";
import "./course.css";

const nodes = {
  budget: [Wallet, "Личные финансы"], economy: [ChartNoAxesCombined, "Экономика"],
  savings: [Sprout, "Накопления"], habits: [Brain, "Психология"], security: [ShieldCheck, "Безопасность"],
} as const;
const simulations = [
  { id: 0, title: "Доживи до зарплаты", Icon: Wallet },
  { id: 1, title: "Хочу или надо", Icon: ShoppingBag },
  { id: 2, title: "Путь к финансовой цели", Icon: Flag },
] as const;
const empty: string[] = [];
type Props = {
  course: Course; onChange: (course: Course) => void; intent: Intent; premium: boolean; reduced: boolean;
  onSimulator: (id: 0 | 1 | 2) => void; onPremium: () => void; onLibrary: () => void; onAsk: (text: string) => void;
  autoStart: boolean; onStarted: () => void; legacy?: string[]; xp?: number;
};

function dailyExercise(course: Course, premium: boolean) {
  const day = Math.floor(Date.parse(localLedgerDate()) / 86_400_000);
  const completed = starters.filter(l => course.done.includes(l.id)).flatMap(l => l.tasks);
  // Free review draws only from lessons the learner has already completed.
  if (!premium) return exerciseById.get(completed[day % completed.length])!;
  const topics = ["budget", "investing", "savings", "habits", "security"] as const;
  const topic = topics[day % topics.length];
  const spec = { sequence: day % 1001 + 1, topic, difficulty: 2 as const, scene: day % sceneCount, parents:[root] };
  return extensionBlock(spec).practice[0];
}

export function CoursePage({ course, intent, premium, reduced, onChange, onLibrary, onPremium,
  onAsk, onSimulator, autoStart, onStarted, legacy = empty, xp }: Props) {
  const [paid, setPaid] = useState<Lesson[]>();
  const [failure, setFailure] = useState("");
  const [attempt, retry] = useState(0);
  const [branch, setBranch] = useState<Topic>();
  const [lessonId, setLessonId] = useState<string>();
  const [review, setReview] = useState<Exercise>();
  const [result, setResult] = useState<{ earned: number; errors: number; id: string }>();
  const started = useRef(false);

  useEffect(() => {
    if (!premium) { setPaid(undefined); setFailure(""); return; }
    const controller = new AbortController();
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(8500)]);
    setFailure("");
    void api<Lesson[]>("premium/course", undefined, signal).then(lessons => {
      if (!Array.isArray(lessons) || !lessons.length || lessons.some(l => !l.tasks?.every(task => exerciseById.has(task)))) {
        throw new Error("invalid_course");
      }
      if (!controller.signal.aborted) setPaid(lessons);
    }).catch(error => { if (!controller.signal.aborted) setFailure(message(error)); });
    return () => controller.abort();
  }, [premium, attempt]);

  useEffect(() => {
    if (!premium || !paid || !legacy.length) return;
    const migrated = migrateCourse(course, legacy, paid);
    if (migrated !== course) onChange(migrated);
  }, [premium, paid, course, legacy, onChange]);

  const lessons = premium && paid ? [...starters, ...paid] : starters;
  const find = (id: string) => lessons.find(lesson => lesson.id === id);
  const summary = courseSummary(course, intent, premium);
  const next = find(summary.id);
  const current = lessonId && find(lessonId);
  const unlocked = course.done.includes(root);
  const dailyDone = course.daily === localLedgerDate();
  const total = xp ?? summary.xp;
  const nextLabel = course.sessions[summary.id] ? "Продолжить урок" : course.done.includes(summary.id) ? "Повторить урок" : "Начать урок";

  function open(id: string) {
    if (!find(id) || !available(course, id, premium)) return;
    setBranch(undefined);
    setResult(undefined);
    setLessonId(id);
    onChange(withSession(course, id));
  }
  useEffect(() => {
    if (!autoStart) { started.current = false; return; }
    if (started.current || !next && !failure) return;
    started.current = true;
    if (next) open(next.id);
    onStarted();
  });

  function simulate(id: 0|1|2) {
    setResult(undefined);
    if (id !== 0 && !premium) onPremium();
    else onSimulator(id);
  }

  return (
    <section className="course-board" aria-labelledby="course-title">
      <header className="course-head">
        <h1 id="course-title">Обучение</h1>
        <button type="button" aria-label="Библиотека WIND" onClick={onLibrary}>
          <LibraryBig size={20} aria-hidden="true" /> Библиотека
        </button>
      </header>
      <div className="course-body">
        <div className="course-tree" role="group" aria-label="Древо навыков">
          <TreeArt active={topicOf(summary.id)} unlocked={unlocked}
            complete={summary.byTopic.filter(t => t.done > 0).map(t => t.topic).join(" ")} />
          {summary.byTopic.map(({topic, title, done, total}) => {
            const [Icon, name] = nodes[topic];
            const locked = !unlocked && topic !== "budget";
            const selected = topicOf(summary.id) === topic;
            return <button key={topic} type="button" className="course-node" data-topic={topic} data-locked={locked || undefined}
              data-current={selected || undefined} aria-haspopup="dialog"
              aria-label={title + (locked ? ", после вводного урока" : ", пройдено " + done + " из " + total)}
              onClick={() => topic === "budget" && !unlocked ? open(root) : setBranch(topic)}>
              <Icon size={23} strokeWidth={1.85} aria-hidden="true" />
              <span>{name}<small>{locked ? <><LockKeyhole size={12} /> После вводного</>
                : !unlocked ? "Начни здесь" : <>{done > 0 && <CircleCheck size={12} />} {done} из {total}</>}</small></span>
            </button>;
          })}
        </div>
        <div className="course-panel">
          <section className="course-next" aria-label="Следующий шаг от WIND">
            <div className="course-advice">
              <WindCharacter emotion="happy" gesture="point" animated={!reduced} />
              <div><span>WIND рекомендует</span><h2>{next?.title ?? summary.title}</h2></div>
            </div>
            <p>{summary.reason}</p>
            {next && <button type="button" className="primary-button" onClick={() => open(summary.id)}>
              {nextLabel} <ArrowRight size={19} aria-hidden="true" />
            </button>}
            {premium && !paid && (failure ? <div role="alert">{failure} <button type="button" className="outline-button"
              onClick={() => retry(attempt + 1)}>Повторить загрузку</button></div> : <span role="status">Загружаю уроки Premium…</span>)}
          </section>
          {unlocked && <button type="button" className="course-row course-daily" onClick={() => setReview(dailyExercise(course, Boolean(premium && paid)))}>
            <CalendarCheck size={22} aria-hidden="true" />
            <span>Задание дня<small>{dailyDone ? "Выполнено · можно повторить" : "Одна задача для серии занятий"}</small></span>
            {dailyDone ? <Check size={20} aria-hidden="true" /> : <ChevronRight size={19} aria-hidden="true" />}
          </button>}
          <section className="course-games" aria-label="Симуляторы">
            <h2>Симуляторы</h2>
            {simulations.map(({ id, title, Icon }) => {
              const locked = id !== 0 && !premium;
              return <button type="button" key={id} className="course-row" onClick={() => simulate(id)}>
                <Icon size={21} aria-hidden="true" /> <span>{title}</span>
                {locked ? <small><LockKeyhole size={13} aria-hidden="true" /> Premium</small> : <Play size={16} fill="currentColor" aria-hidden="true" />}
              </button>;
            })}
          </section>
        </div>
      </div>
      {branch && <DialogSheet title={directions[branch]} onClose={() => setBranch(undefined)}>
        {!unlocked ? <div className="knowledge-stack">
          <p>Пройди вводный урок о свободном остатке. После него ты сможешь выбрать любое из пяти направлений.</p>
          <button type="button" className="primary-button" onClick={() => open(root)}>К вводному уроку</button>
        </div> : <div className="course-branch">
          {lessons.filter(lesson => topicOf(lesson.id) === branch).map(({ id, title }) => {
            const lock = !available(course, id, premium);
            const done = course.done.includes(id);
            const session = course.sessions[id];
            return <button key={id} type="button" className="course-row" disabled={lock} onClick={() => open(id)}>
              <span className="course-number">{id.at(-1)}</span>
              <span>{title}<small>{lock ? "После предыдущего урока" : session ? "Продолжить" : done ? "Повторить" : "3 задания"}</small></span>
              {lock ? <LockKeyhole size={18} /> : done ? <CircleCheck size={20} /> : <ChevronRight size={18} />}
            </button>;
          })}
          {!premium && <button className="course-row" type="button" onClick={() => { setBranch(undefined); onPremium(); }}>
            <LockKeyhole size={19} aria-hidden="true" /><span>Ещё 4 урока<small>Открываются с WIND Premium</small></span><ChevronRight size={18} />
          </button>}
          {premium && !paid && <p role="status">{failure || "Загружаю продолжение…"}</p>}
        </div>}
      </DialogSheet>}
      {current && course.sessions[current.id] && <LessonScreen lesson={current} course={course} onChange={onChange}
        legacy={legacy} xp={total} reduced={reduced} onAsk={onAsk} onClose={() => setLessonId(undefined)}
        onFinish={(earned, errors) => { setLessonId(undefined); setResult({ earned, errors, id: current.id }); }} />}
      {result && <DialogSheet title="Урок пройден" onClose={() => setResult(undefined)}>
        <div className="course-result knowledge-stack">
          <WindCharacter emotion="celebrate" effect="sun" gesture="wave" animated={!reduced} />
          <h3>{result.earned ? "+" + result.earned + " XP" : "Повторение завершено"} · 3 из 3</h3>
          <p>{result.errors ? "Ты разобрался с ошибками и решил все три задания." : "Все три задания решены с первой попытки!"}
            {result.id === root && " Теперь тебе доступны все пять направлений."}</p>
          <div className="knowledge-note"><strong>{next?.title ?? summary.title}</strong><p>{summary.reason}</p></div>
          <button type="button" className="primary-button" onClick={() => setResult(undefined)}>К древу навыков</button>
          {(summary.freeComplete || result.id === root) && <button type="button" className="outline-button" onClick={() => simulate(0)}>
            Доживи до зарплаты <Play size={16} aria-hidden="true" />
          </button>}
        </div>
      </DialogSheet>}
      {review && <TaskScreen title="Задание дня" label="Закрепление навыка" xp={total} onBack={() => setReview(undefined)}>
        <PracticeExercise exercise={review} showWind motionReduced={reduced} onDraft={() => {}}
          onAttempt={(_, correct) => {
            const today = localLedgerDate();
            if (correct) onChange({ ...course, daily: today, days: course.days.includes(today) ? course.days : [...course.days, today] });
            return { earned: 0, improved: correct, topicComplete: false };
          }} nextLabel="К древу навыков" onNext={() => setReview(undefined)} />
      </TaskScreen>}
    </section>
  );
}
