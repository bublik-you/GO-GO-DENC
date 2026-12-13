import { useEffect, useRef, useState, type RefObject } from "react";
import { BookOpen, ChartNoAxesCombined, ChevronUp, Flag, LibraryBig, ListChecks, Map, Medal, Play, Sparkles } from "lucide-react";
import { articleExercises, exercises, exercisesByTopic, scenarioById } from "../../wind-knowledge/catalog";
import { readTaskDraft } from "../../wind-knowledge/taskState.mjs";
import { ExchangeLab } from "../../wind-knowledge/components/MarketLabs";
import { PracticeExercise, type OnAttempt } from "../../wind-knowledge/components/PracticeExercise";
import { ProgramList } from "../../wind-knowledge/components/ProgramList";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import type { Difficulty, Exercise } from "../../wind-knowledge/types";
import type { WindChatContext } from "../behavior/localWind";
import { planWindLesson } from "../behavior/windApi";
import { DialogSheet } from "../components/DialogSheet";
import { LessonExercise } from "../components/LessonExercise";
import { centerTrail, MountainRoute } from "../components/path/MountainRoute";
import { PathProgress } from "../components/path/PathProgress";
import { TopicProgram } from "../components/path/TopicProgram";
import { AdaptiveLesson } from "../components/path/AdaptiveLesson";
import { extensionBlock, extensionId, type PathBlock } from "../data/adaptiveContent";
import { advancePathBlock, answerPathBlock, freshExtension, openPathBlock, pathOf, recommendBlock, updatePathSession,
  visibleBlocks, type LearningIntent } from "../data/adaptivePath";
import { topicDetails } from "../data/learningPath";
import { getLearningSummary, topicIds, topics, type LearningProgress, type Lesson, type TopicId } from "../data/lessons";
import type { ControlMode, WindPreferences } from "../data/wind";
import { reactionFor } from "../data/windReactions";

type ActiveTask = { exercise: Exercise; lesson?: undefined; earned?: number } | { lesson: Lesson; exercise?: undefined; earned?: number };
export type PathArrival = { topic: TopicId; earned: number };

export function TasksPage({ progress, preferences, mode, motionReduced, chatOpen, onCompleteLesson,
  difficulty, onStudy, onAttempt, onDraft, arrival, onChat, position, intent, onProgress, lessonCode }: {
  progress: LearningProgress; preferences: WindPreferences; mode: ControlMode; motionReduced: boolean; chatOpen: boolean;
  onCompleteLesson: (lesson: Lesson) => boolean; difficulty: Difficulty; onStudy: (entry?: StudyEntry) => void;
  onAttempt: OnAttempt; onDraft: (id: string, value: unknown) => void; onChat: (context: WindChatContext) => void;
  arrival?: PathArrival; position: RefObject<number | null>;
  intent: LearningIntent; onProgress: (change: (current: LearningProgress) => LearningProgress) => void;
  lessonCode?: string;
}) {
  const [view, setView] = useState<"path" | "catalog">("path");
  const [catalogTopic, setCatalogTopic] = useState<TopicId>();
  const [reading, setReading] = useState(false);
  const [selected, setSelected] = useState<TopicId | "summit" | "exchange">();
  const [activeTask, setActiveTask] = useState<ActiveTask>();
  const [activeBlock, setActiveBlock] = useState<PathBlock>();
  const [loadingLesson, setLoadingLesson] = useState(false);
  const lessonRequest = useRef<AbortController | null>(null);
  const [reward, setReward] = useState<PathArrival>();
  const lastArrival = useRef<PathArrival | undefined>(undefined);
  const scroll = useRef<HTMLDivElement>(null);
  const { xp, achievements } = getLearningSummary(progress);
  const path = pathOf(progress);
  const recommendation = recommendBlock(progress, intent, Date.now());
  const current = recommendation.block.id;
  const blocks = visibleBlocks(path, recommendation);
  const session = activeBlock && path.sessions[activeBlock.id];
  const guide = !preferences.assistantOff;
  const topic = selected && selected !== "summit" && selected !== "exchange" ? selected : undefined;
  const guideMessage = topic ? reactionFor({ type: "topic", topic }, mode, preferences)?.message : undefined;
  useEffect(() => () => lessonRequest.current?.abort(), []);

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

  async function choose(block: PathBlock) {
    if (lessonRequest.current) return;
    let extension = recommendation.extension && extensionId(recommendation.extension.sequence) === block.id
      ? recommendation.extension : undefined;
    if (extension && lessonCode) {
      const request = new AbortController();
      lessonRequest.current = request;
      setLoadingLesson(true);
      try {
        const plan = await planWindLesson(lessonCode, block.concepts, block.difficulty, request.signal);
        if (plan) {
          extension = freshExtension(path, { ...extension, ...plan });
          block = extensionBlock(extension);
        }
      } catch { /* The same route can open with its verified local variant. */ }
      finally {
        if (lessonRequest.current === request) {
          lessonRequest.current = null;
          if (!request.signal.aborted) setLoadingLesson(false);
        }
      }
      if (request.signal.aborted) return;
    }
    onProgress((previous) => openPathBlock(previous, block.id, extension));
    setActiveBlock(block);
  }

  function continuePath() {
    if (scroll.current) centerTrail(scroll.current, current, motionReduced ? "instant" : "smooth")?.focus({ preventScroll: true });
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
    if (topic) setView("path");
    if (earned && finishedTopic) setReward({ topic: finishedTopic, earned });
  }

  return (
    <div className="app-page tasks-page">
      <div className="page-heading path-heading">
        <div><p className="section-kicker">Задания</p><h1>{view === "path" ? "Финансовый путь" : "Каталог заданий"}</h1></div>
        <button type="button" className="icon-button path-library-button" aria-label="Библиотека WIND" onClick={() => study({ section: "library" })}>
          <LibraryBig size={21} aria-hidden="true" />
        </button>
      </div>
      <PathProgress xp={xp} />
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
            <MountainRoute blocks={blocks} path={path} current={current}
              position={position} reduced={motionReduced} onChoose={choose} scrollRef={scroll} />
            <div className="trail-controls">
              <button type="button" className="path-scroll-next" onClick={continuePath}>
                <ChevronUp size={17} aria-hidden="true" /> Продолжить обучение
              </button>
            </div>
          </section>
          <aside className="path-sidebar">
            <div className="path-next">
              <p className="section-kicker"><Flag size={17} aria-hidden="true" /> {guide ? "Следующий шаг от WIND" : "Следующий шаг"}</p>
              <h2>{recommendation.block.title}</h2>
              {(!guide || preferences.learningReminders) && <p aria-label={guide ? "Подсказка WIND" : undefined}>{recommendation.reason}</p>}
              <button type="button" className="primary-button" disabled={loadingLesson} onClick={() => { void choose(recommendation.block); }}>
                <Play size={16} fill="currentColor" aria-hidden="true" /> {loadingLesson ? "Подбираю практику…" : "Открыть тему"}
              </button>
            </div>
            <div className="path-toolbox">
              <button type="button" className="outline-button" onClick={() => study()}><BookOpen size={19} aria-hidden="true" /> Обучение с WIND</button>
              <button type="button" className="outline-button" onClick={() => study({ section: "library" })}><LibraryBig size={19} aria-hidden="true" /> Материалы и книги</button>
              <button type="button" className="outline-button" onClick={() => study({ section: "catalog", topic: "investing" })}>
                <ChartNoAxesCombined size={19} aria-hidden="true" /> Учебные тренажёры
              </button>
              <button type="button" className="outline-button" onClick={() => setSelected("summit")}><Medal size={19} aria-hidden="true" /> Достижения</button>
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
            <div className="knowledge-actions">
              <button type="button" className="outline-button" onClick={() => setSelected(catalogTopic)}>Открыть программу</button>
              <button type="button" className="outline-button" onClick={() => study({ section: "library", topic: catalogTopic })}>
                <BookOpen size={17} aria-hidden="true" /> Почитать по теме
              </button>
            </div>
          </div>}
          <ProgramList key={reading ? "fincult" : catalogTopic ?? "all"} items={reading ? articleExercises : catalogTopic ? exercisesByTopic[catalogTopic] : exercises}
            progress={progress} preferredLevel={difficulty} motionReduced={motionReduced} compactFilters onChoose={(exercise) => setActiveTask({ exercise })} />
        </section>
      )}
      {reward && <div className="path-reward" role="status">
        <Sparkles size={20} aria-hidden="true" /><strong>+{reward.earned} XP</strong><span>{topics[reward.topic].name}</span>
      </div>}
      {activeBlock && session && (
        <AdaptiveLesson key={activeBlock.id} block={activeBlock} session={session} next={recommendation} xp={xp}
          covered={chatOpen} showWind={guide} motionReduced={motionReduced}
          onClose={() => {
            lessonRequest.current?.abort();
            lessonRequest.current = null;
            setLoadingLesson(false);
            setActiveBlock(undefined);
          }} onContinue={() => { void choose(recommendation.block); }} loadingNext={loadingLesson}
          onAdvance={() => onProgress((previous) => advancePathBlock(previous, activeBlock, Date.now()))}
          onDraft={(id, value) => onProgress((previous) => {
            const open = pathOf(previous).sessions[activeBlock.id];
            const exercise = activeBlock.practice[open?.index];
            if (!open || !exercise || exercise.id !== id || open.answers[open.index]) return previous;
            const scenario = exercise.activity.kind === "story" ? scenarioById.get(exercise.activity.scenario) : undefined;
            const draft = readTaskDraft(exercise.activity, value, scenario);
            return updatePathSession(previous, activeBlock.id, { ...open, drafts: { ...open.drafts, [id]: draft } });
          })}
          onAttempt={(_, correct, value) => {
            let earned = 0;
            onProgress((previous) => {
              const next = answerPathBlock(previous, activeBlock, correct, value, Date.now());
              earned = next.earned;
              return next.progress;
            });
            return { earned, improved: false, topicComplete: false };
          }}
          onChat={(exercise) => onChat({ type: "lesson", title: exercise?.title ?? activeBlock.title,
            conceptId: exercise?.concepts[0] ?? activeBlock.concepts[0], topic: activeBlock.topic })} />
      )}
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
            }} onNext={finishTask} nextLabel={view === "path" || topic ? "Вернуться на маршрут" : "К списку заданий"} />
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
