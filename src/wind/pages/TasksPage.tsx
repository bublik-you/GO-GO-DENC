import { useEffect, useRef, useState, type RefObject } from "react";
import { BookOpen, ChartNoAxesCombined, ChevronUp, Flag, LibraryBig, ListChecks, Map, Medal, Play, Sparkles } from "lucide-react";
import { articleExercises, exercises, exercisesByTopic } from "../../wind-knowledge/catalog";
import { ExchangeLab } from "../../wind-knowledge/components/MarketLabs";
import { PracticeExercise, type OnAttempt } from "../../wind-knowledge/components/PracticeExercise";
import { ProgramList } from "../../wind-knowledge/components/ProgramList";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import type { Difficulty, Exercise } from "../../wind-knowledge/types";
import type { WindChatContext } from "../behavior/localWind";
import { DialogSheet } from "../components/DialogSheet";
import { LessonExercise } from "../components/LessonExercise";
import { centerTrail, MountainRoute } from "../components/path/MountainRoute";
import { PathProgress } from "../components/path/PathProgress";
import { TopicProgram } from "../components/path/TopicProgram";
import { nextTrailTopic, topicDetails, type TrailId } from "../data/learningPath";
import { getLearningSummary, getTopicProgress, topicCount, topicIds, topics, type LearningProgress, type Lesson, type TopicId } from "../data/lessons";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { reactionFor } from "../data/windReactions";

type ActiveTask = { exercise: Exercise; lesson?: undefined; earned?: number } | { lesson: Lesson; exercise?: undefined; earned?: number };
export type PathArrival = { topic: TopicId; earned: number };

export function TasksPage({ progress, preferences, mode, motionReduced, chatOpen, onCompleteLesson,
  difficulty, onStudy, onAttempt, onDraft, arrival, onChat, position }: {
  progress: LearningProgress; preferences: WindPreferences; mode: ControlMode; motionReduced: boolean; chatOpen: boolean;
  onCompleteLesson: (lesson: Lesson) => boolean; difficulty: Difficulty; onStudy: (entry?: StudyEntry) => void;
  onAttempt: OnAttempt; onDraft: (id: string, value: unknown) => void; onChat: (context: WindChatContext) => void;
  arrival?: PathArrival; position: RefObject<number | null>;
}) {
  const [view, setView] = useState<"path" | "catalog">("path");
  const [catalogTopic, setCatalogTopic] = useState<TopicId>();
  const [reading, setReading] = useState(false);
  const [selected, setSelected] = useState<TopicId | "summit" | "exchange">();
  const [activeTask, setActiveTask] = useState<ActiveTask>();
  const [reward, setReward] = useState<PathArrival>();
  const lastArrival = useRef<PathArrival | undefined>(undefined);
  const scroll = useRef<HTMLDivElement>(null);
  const { xp, completedTopics, achievements } = getLearningSummary(progress);
  const current = nextTrailTopic(progress);
  const next = current ? getTopicProgress(current, progress) : undefined;
  const guide = !preferences.assistantOff;
  const topic = selected && selected !== "summit" && selected !== "exchange" ? selected : undefined;
  const guideMessage = topic ? reactionFor({ type: "topic", topic }, mode, preferences)?.message : undefined;

  useEffect(() => {
    if (!arrival || arrival === lastArrival.current) return;
    lastArrival.current = arrival;
    setView("path");
    setReward(arrival);
  }, [arrival]);

  useEffect(() => {
    if (!reward) return;
    const timer = window.setTimeout(() => setReward(undefined), 4200);
    return () => window.clearTimeout(timer);
  }, [reward]);

  function choose(id: TrailId) {
    if (id === "start") onStudy({ concept: "budget" });
    else setSelected(id);
  }

  function continuePath() {
    if (scroll.current) centerTrail(scroll.current, current ?? "summit", motionReduced ? "instant" : "smooth")?.focus({ preventScroll: true });
  }

  function showCatalog(id?: TopicId) {
    setSelected(undefined);
    setReading(false);
    setCatalogTopic(id);
    setView("catalog");
  }

  function study(entry?: StudyEntry) {
    setSelected(undefined);
    onStudy(entry);
  }

  function finishTask() {
    const earned = activeTask?.earned;
    const finishedTopic = activeTask?.exercise?.topic ?? topic;
    setActiveTask(undefined);
    setSelected(undefined);
    if (earned && finishedTopic) setReward({ topic: finishedTopic, earned });
  }

  const nextTitle = next?.next?.name ?? next?.nextExercise?.title;

  return (
    <div className="app-page tasks-page">
      <div className="page-heading path-heading">
        <div><p className="section-kicker">Задания</p><h1>{view === "path" ? "Финансовый путь" : "Каталог заданий"}</h1></div>
        <button type="button" className="icon-button path-library-button" aria-label="Библиотека WIND" onClick={() => study({ section: "library" })}>
          <LibraryBig size={21} aria-hidden="true" />
        </button>
      </div>
      <PathProgress xp={xp} completedTopics={completedTopics} totalTopics={topicCount} />
      <div className="path-toolbar">
        <div className="path-views" role="group" aria-label="Вид заданий">
          <button type="button" aria-pressed={view === "path"} onClick={() => setView("path")}><Map size={17} /> Маршрут</button>
          <button type="button" aria-pressed={view === "catalog"} onClick={() => setView("catalog")}><ListChecks size={17} /> Все задания</button>
        </div>
        {view === "catalog" && <button type="button" className="outline-button catalog-fincult-toggle" aria-pressed={reading} onClick={() => {
          setReading(!reading);
          setCatalogTopic(undefined);
        }}><BookOpen size={16} aria-hidden="true" /> По статьям «Финкульта»</button>}
      </div>
      {view === "path" ? (
        <div className="path-layout">
          <section className="trail-frame" aria-label="Финансовый путь">
            <MountainRoute progress={progress} current={current} selected={topic ?? (selected === "summit" ? selected : undefined)}
              position={position} reduced={motionReduced} onChoose={choose} scrollRef={scroll} />
            <div className="trail-controls">
              <button type="button" className="path-scroll-next" onClick={continuePath}>
                <ChevronUp size={17} aria-hidden="true" /> {current ? "Продолжить обучение" : "К вершине"}
              </button>
            </div>
          </section>
          <aside className="path-sidebar">
            <div className="path-next">
              <p className="section-kicker"><Flag size={17} aria-hidden="true" /> {current ? "На маршруте" : "Маршрут пройден"}</p>
              <h2>{current ? topics[current].name : "Достижения"}</h2>
              {nextTitle && <p>{nextTitle}</p>}
              {current === "habits" && guide && preferences.learningReminders && (
                <p aria-label="Подсказка WIND">{windMessages.learningFirst}</p>
              )}
              <button type="button" className="primary-button" onClick={() => choose(current ?? "summit")}>
                <Play size={16} fill="currentColor" aria-hidden="true" /> {current ? "Открыть тему" : "Посмотреть достижения"}
              </button>
            </div>
            <div className="path-toolbox">
              <button type="button" className="outline-button" onClick={() => study()}><BookOpen size={19} aria-hidden="true" /> Обучение с WIND</button>
              <button type="button" className="outline-button" onClick={() => study({ section: "library" })}><LibraryBig size={19} aria-hidden="true" /> Материалы и книги</button>
              <button type="button" className="outline-button" onClick={() => study({ section: "catalog", topic: "investing" })}>
                <ChartNoAxesCombined size={19} aria-hidden="true" /> Учебные тренажёры
              </button>
            </div>
          </aside>
        </div>
      ) : (
        <section className="trail-catalog" aria-label="Каталог заданий">
          {!reading && <label className="catalog-direction">Направление
            <select value={catalogTopic ?? ""} onChange={(event) => setCatalogTopic((event.target.value || undefined) as TopicId | undefined)}>
              <option value="">Все темы</option>
              {topicIds.map((id) => <option key={id} value={id}>{topicDetails[id].filter}</option>)}
            </select>
          </label>}
          {catalogTopic && <div className="catalog-topic-intro">
            <div><h2>{topics[catalogTopic].name}</h2><p>{topicDetails[catalogTopic].description}</p></div>
            <button type="button" className="outline-button" onClick={() => study({ section: "library", topic: catalogTopic })}>
              <BookOpen size={17} aria-hidden="true" /> Почитать по теме
            </button>
          </div>}
          <ProgramList key={reading ? "fincult" : catalogTopic ?? "all"} items={reading ? articleExercises : catalogTopic ? exercisesByTopic[catalogTopic] : exercises}
            progress={progress} preferredLevel={difficulty} motionReduced={motionReduced} compactFilters onChoose={(exercise) => setActiveTask({ exercise })} />
        </section>
      )}
      {reward && <div className="path-reward" role="status">
        <Sparkles size={20} aria-hidden="true" /><strong>+{reward.earned} XP</strong><span>{topics[reward.topic].name}</span>
      </div>}
      {topic && (
        <DialogSheet title={topics[topic].name} label="Финансовый путь" covered={Boolean(activeTask || chatOpen)}
          className="dialog-sheet--knowledge dialog-sheet--task-module" onClose={() => setSelected(undefined)}>
          <TopicProgram key={topic} topic={topic} progress={progress} difficulty={difficulty}
            motionReduced={motionReduced} guideMessage={guideMessage}
            onStart={(lesson) => setActiveTask({ lesson })} onPractice={(exercise) => setActiveTask({ exercise })}
            onExchange={() => setSelected("exchange")} onLibrary={() => study({ section: "library", topic })}
            onPrerequisite={setSelected} onCatalog={() => showCatalog(topic)} />
        </DialogSheet>
      )}
      {selected === "summit" && <DialogSheet title="Достижения" onClose={() => setSelected(undefined)}>
        <ul className="achievement-list" aria-label="Полученные достижения">
          {achievements.map(({ id, title, description }) => (
            <li key={id}><span><Medal size={22} aria-hidden="true" /></span><div><strong>{title}</strong><p>{description}</p></div></li>
          ))}
        </ul>
      </DialogSheet>}
      {selected === "exchange" && <DialogSheet title="Учебная биржа" className="dialog-sheet--knowledge" onClose={() => setSelected("investing")}>
        <ExchangeLab />
      </DialogSheet>}
      {activeTask?.exercise && (
        <TaskScreen title={activeTask.exercise.title} label="Учебное задание" xp={xp} onBack={() => setActiveTask(undefined)} covered={chatOpen}>
          <PracticeExercise key={activeTask.exercise.id} exercise={activeTask.exercise} showWind={guide} motionReduced={motionReduced}
            initialDraft={progress.drafts[activeTask.exercise.id]} onDraft={onDraft}
            onChat={() => {
              const { exercise } = activeTask;
              onChat({ type: "lesson", title: exercise.title, topic: exercise.topic, conceptId: exercise.concepts[0] });
            }}
            onAttempt={(exercise, correct) => {
              const outcome = onAttempt(exercise, correct);
              if (outcome.earned) setActiveTask({ exercise, earned: outcome.earned });
              return outcome;
            }} onNext={finishTask} nextLabel={view === "path" ? "Вернуться на маршрут" : "К списку заданий"} />
        </TaskScreen>
      )}
      {activeTask?.lesson && (
        <TaskScreen title={activeTask.lesson.name} label="Демо-задание" xp={xp} onBack={() => setActiveTask(undefined)} covered={chatOpen}>
          <LessonExercise key={activeTask.lesson.id} lesson={activeTask.lesson} showWind={guide} motionReduced={motionReduced}
            draft={typeof progress.drafts[activeTask.lesson.id] === "number" ? Number(progress.drafts[activeTask.lesson.id]) : undefined} onDraft={onDraft}
            onChat={() => onChat({ type: "lesson", title: activeTask.lesson.name, topic })}
            complete={progress.completed.includes(activeTask.lesson.id)} earned={activeTask.earned !== undefined}
            onComplete={() => {
              if (onCompleteLesson(activeTask.lesson)) setActiveTask({ lesson: activeTask.lesson, earned: activeTask.lesson.reward });
            }} onReturn={finishTask} />
        </TaskScreen>
      )}
    </div>
  );
}
