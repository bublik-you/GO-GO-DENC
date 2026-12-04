import { useEffect, useState } from "react";
import { Flag, LocateFixed, Sparkles, Wind } from "lucide-react";
import { ExchangeLab } from "../../wind-knowledge/components/MarketLabs";
import { PracticeExercise, type OnAttempt } from "../../wind-knowledge/components/PracticeExercise";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import type { Difficulty, Exercise } from "../../wind-knowledge/types";
import type { WindChatContext } from "../behavior/localWind";
import { BuildingInfo } from "../components/city/BuildingInfo";
import { CityMap, focusPoint } from "../components/city/CityMap";
import type { CityWalk } from "../components/city/CityWind";
import { DialogSheet } from "../components/DialogSheet";
import { LessonExercise } from "../components/LessonExercise";
import { cityLocations, entrance, readCityLocation, type CityLocation, type CityLocationId } from "../data/city";
import { getLearningSummary, getTopicProgress, topicCount, topics, type LearningProgress, type Lesson, type TopicId } from "../data/lessons";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { reactionFor } from "../data/windReactions";
import { useCityCamera } from "../hooks/useCityCamera";
import { useLocalStorage } from "../hooks/useLocalStorage";

type CityScene =
  | { type: "map" }
  | { type: "approach"; location: CityLocation; visitable: boolean; walk?: CityWalk }
  | { type: "building"; location: CityLocation; lesson?: Lesson; exercise?: Exercise; exchange?: boolean; earned?: number; improved?: boolean }
  | { type: "celebrate"; location: CityLocation; earned: number; improved?: boolean };

export type CityArrival = { topic: TopicId; earned: number };

export function TasksPage({ progress, preferences, mode, motionReduced, panelOpen, chatOpen, onCompleteLesson, difficulty, onStudy, onAttempt, onDraft, arrival, onChat }: {
  progress: LearningProgress;
  preferences: WindPreferences;
  mode: ControlMode;
  motionReduced: boolean;
  panelOpen: boolean;
  chatOpen: boolean;
  onCompleteLesson: (lesson: Lesson) => boolean;
  difficulty: Difficulty;
  onStudy: (entry?: StudyEntry) => void;
  onAttempt: OnAttempt;
  onDraft: (id: string, value: unknown) => void;
  onChat: (context: WindChatContext) => void;
  arrival?: CityArrival;
}) {
  const [scene, setScene] = useState<CityScene>({ type: "map" });
  const [guideLocation, setGuideLocation] = useLocalStorage<CityLocationId | null>(
    "denc.city.lastLocation", null, readCityLocation,
  );
  const { xp, completedTopics, nextTopic } = getLearningSummary(progress);
  const currentTopic = nextTopic ?? "habits";
  const nextProgram = nextTopic && getTopicProgress(nextTopic, progress);
  const nextLesson = nextProgram && (nextProgram.next ?? nextProgram.nextExercise);
  const guide = !preferences.assistantOff;
  const approach = scene.type === "approach" ? scene : undefined;
  const celebration = scene.type === "celebrate" ? scene : undefined;
  const building = scene.type === "building" ? scene : undefined;
  const lessonDraft = building?.lesson && progress.drafts[building.lesson.id];
  const spotlight = scene.type === "map" ? undefined : scene.location;
  const topicReaction = spotlight?.topic ? reactionFor({ type: "topic", topic: spotlight.topic }, mode, preferences) : undefined;
  const camera = useCityCamera(spotlight && focusPoint(spotlight));

  useEffect(() => {
    if (!arrival) return;
    const location = cityLocations[arrival.topic];
    setGuideLocation(location.id);
    setScene({ type: "celebrate", location, earned: arrival.earned, improved: true });
  }, [arrival, setGuideLocation]);

  useEffect(() => {
    if (!approach) return;
    if (panelOpen) {
      setScene({ type: "map" });
      return;
    }
    const timer = window.setTimeout(() => {
      if (approach.visitable) setGuideLocation(approach.location.id);
      setScene({ type: "building", location: approach.location });
    }, motionReduced ? 0 : approach.walk?.duration ?? 260);
    return () => window.clearTimeout(timer);
  }, [approach, motionReduced, panelOpen, setGuideLocation]);

  useEffect(() => {
    if (!celebration) return;
    const timer = window.setTimeout(() => setScene({ type: "map" }), 3400);
    return () => window.clearTimeout(timer);
  }, [celebration]);

  function choose(location: CityLocation) {
    const visitable = location.id === "achievement" || Boolean(location.topic
      && getTopicProgress(location.topic, progress).status !== "locked");
    if (motionReduced || !guide) {
      if (visitable) setGuideLocation(location.id);
      setScene({ type: "building", location });
      return;
    }

    const from = entrance(guideLocation);
    const to = entrance(location.id);
    const length = Math.hypot(to.x - from.x, to.y - from.y);
    const walk = visitable && guideLocation !== location.id
      ? { from, to, duration: Math.min(980, 470 + length * .65) } : undefined;
    setScene({ type: "approach", location, visitable, walk });
  }

  function closeBuilding() {
    if (building && building.earned !== undefined) {
      setScene({ type: "celebrate", location: building.location, earned: building.earned, improved: building.improved });
    } else {
      setScene({ type: "map" });
    }
  }

  function closeTask() {
    setScene((current) => current.type === "building" ? {
      ...current, exercise: undefined, lesson: undefined, earned: undefined, improved: undefined,
    } : current);
  }

  return (
    <div className="app-page tasks-page" onKeyDown={(event) => {
      if (event.key === "Escape" && (approach || celebration)) setScene({ type: "map" });
    }}>
      <div className="page-heading"><h1>Финансовый город</h1></div>
      <section className="city-progress" aria-label="Прогресс в городе">
        <div className="city-progress-stat city-progress-xp">
          <span className="city-progress-icon"><Sparkles size={21} aria-hidden="true" /></span>
          <div><span>Общий опыт</span><strong>{xp} XP</strong></div>
        </div>
        <div className="city-progress-stat">
          <div><span>Освоено тем</span><strong>{completedTopics} из {topicCount}</strong></div>
          <progress value={completedTopics} max={topicCount} aria-label="Прогресс обучения" />
        </div>
        <button type="button" className="city-topic-button" disabled={Boolean(spotlight)}
          onClick={() => camera.locate(focusPoint(cityLocations[currentTopic]))}>
          <div>
            <span>{nextTopic ? "Текущая тема" : "Последняя тема"}</span>
            <strong>{topics[currentTopic].name}</strong>
            <small>{nextLesson ? `Урок доступен · ${nextLesson.reward} XP` : "Все доступные задания пройдены"}</small>
          </div>
          <LocateFixed size={20} aria-hidden="true" />
        </button>
      </section>
      <div className="city-scene-frame">
        <CityMap camera={camera} progress={progress} nextTopic={nextTopic} guide={guide} mode={mode}
          spotlight={spotlight?.id} walk={approach?.walk} guideLocation={guideLocation} guideCaption={approach?.location.name}
          motionReduced={motionReduced} celebration={celebration?.location.id} topicReaction={topicReaction} onChoose={choose} />
        {celebration && (
          <div className="city-celebration">
            <span className="city-celebration-icon"><Flag size={22} aria-hidden="true" /></span>
            <div role="status"><strong>+{celebration.earned} XP</strong><span>{celebration.improved ? "Здание улучшено" : "Навык закреплён"}</span></div>
            <button type="button" onClick={() => setScene({ type: "map" })}>Пропустить анимацию</button>
          </div>
        )}
      </div>
      <div className="city-map-footer">
        <p id="city-map-help">Перетаскивай карту и меняй масштаб. На клавиатуре работают стрелки и +/−.</p>
        {guide && preferences.learningReminders && nextTopic === "habits" && (
          <p className="city-lesson-hint" aria-label="Подсказка WIND"><Wind size={18} aria-hidden="true" />{windMessages.learningFirst}</p>
        )}
      </div>
      <div className="knowledge-actions city-study-actions">
        <button type="button" className="primary-button" onClick={() => onStudy()}>Обучение с WIND</button>
        <button type="button" onClick={() => onStudy({ section: "library" })}>Библиотека WIND</button>
        <button type="button" onClick={() => onStudy({ section: "catalog" })}>Все задания</button>
      </div>
      {building && (
        <DialogSheet title={building.location.name} covered={Boolean(building.exercise || building.lesson || chatOpen)}
          className={`dialog-sheet--city ${building.exchange ? "dialog-sheet--knowledge" : building.location.topic || building.location.id === "bonus" ? "dialog-sheet--task-module" : ""}`} onClose={closeBuilding}>
          {building.exchange ? <ExchangeLab /> : <BuildingInfo location={building.location} progress={progress} difficulty={difficulty}
            showWind={guide} motionReduced={motionReduced} guideMessage={topicReaction?.message}
            onStart={(lesson) => setScene((current) => current.type === "building" && !current.lesson && !current.exercise ? { ...current, lesson } : current)}
            onPractice={(exercise) => setScene((current) => current.type === "building" && !current.lesson && !current.exercise ? { ...current, exercise } : current)}
            onExchange={() => setScene({ ...building, exchange: true })}
            onLibrary={(sources) => { setScene({ type: "map" }); onStudy({ section: "library", sources }); }} />}
        </DialogSheet>
      )}
      {building?.exercise && (
        <TaskScreen title={building.exercise.title} label="Учебное задание" xp={xp} onBack={closeTask} covered={chatOpen}>
          <PracticeExercise key={building.exercise.id} exercise={building.exercise} showWind={guide} motionReduced={motionReduced}
              initialDraft={progress.drafts[building.exercise.id]} onDraft={onDraft}
              onChat={() => {
                const exercise = building.exercise;
                if (exercise) onChat({ type: "lesson", title: exercise.title, topic: exercise.topic, conceptId: exercise.concepts[0] });
              }}
              onAttempt={(exercise, correct) => {
                const outcome = onAttempt(exercise, correct);
                const { earned, improved } = outcome;
                if (earned) setScene({ ...building, earned, improved });
                return outcome;
              }} onNext={closeBuilding} nextLabel="Вернуться в город" />
        </TaskScreen>
      )}
      {building?.lesson && (
        <TaskScreen title={building.lesson.name} label="Демо-задание" xp={xp} onBack={closeTask} covered={chatOpen}>
          <LessonExercise key={building.lesson.id} lesson={building.lesson} showWind={guide} motionReduced={motionReduced}
              draft={typeof lessonDraft === "number" ? lessonDraft : undefined} onDraft={onDraft}
              onChat={() => { if (building.lesson) onChat({ type: "lesson", title: building.lesson.name, topic: building.location.topic }); }}
              complete={progress.completed.includes(building.lesson.id)} earned={building.earned !== undefined}
              onComplete={() => {
                if (building.lesson && onCompleteLesson(building.lesson)) {
                  setScene({ ...building, earned: building.lesson.reward, improved: true });
                }
              }} onReturn={closeBuilding} />
        </TaskScreen>
      )}
    </div>
  );
}
