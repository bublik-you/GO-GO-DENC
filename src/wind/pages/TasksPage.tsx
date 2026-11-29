import { useEffect, useState } from "react";
import { Flag, LocateFixed, Sparkles, Wind } from "lucide-react";
import { BuildingInfo } from "../components/city/BuildingInfo";
import { CityMap, focusPoint } from "../components/city/CityMap";
import type { CityWalk } from "../components/city/CityWind";
import { DialogSheet } from "../components/DialogSheet";
import { LessonExercise } from "../components/LessonExercise";
import { cityLocations, entrance, readCityLocation, type CityLocation, type CityLocationId } from "../data/city";
import { getLearningSummary, getTopicProgress, topicCount, topics, type LearningProgress, type Lesson } from "../data/lessons";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { useCityCamera } from "../hooks/useCityCamera";
import { useLocalStorage } from "../hooks/useLocalStorage";

type CityScene =
  | { type: "map" }
  | { type: "approach"; location: CityLocation; visitable: boolean; walk?: CityWalk }
  | { type: "building"; location: CityLocation; lesson?: Lesson; earned?: number }
  | { type: "celebrate"; location: CityLocation; earned: number };

export function TasksPage({ progress, preferences, mode, motionReduced, panelOpen, onCompleteLesson }: {
  progress: LearningProgress;
  preferences: WindPreferences;
  mode: ControlMode;
  motionReduced: boolean;
  panelOpen: boolean;
  onCompleteLesson: (lesson: Lesson) => boolean;
}) {
  const [scene, setScene] = useState<CityScene>({ type: "map" });
  const [guideLocation, setGuideLocation] = useLocalStorage<CityLocationId | null>(
    "denc.city.lastLocation", null, readCityLocation,
  );
  const { xp, completedTopics, nextTopic } = getLearningSummary(progress);
  const currentTopic = nextTopic ?? "habits";
  const nextLesson = nextTopic && getTopicProgress(nextTopic, progress).next;
  const guide = !preferences.assistantOff;
  const approach = scene.type === "approach" ? scene : undefined;
  const celebration = scene.type === "celebrate" ? scene : undefined;
  const building = scene.type === "building" ? scene : undefined;
  const spotlight = scene.type === "map" ? undefined : scene.location;
  const camera = useCityCamera(spotlight && focusPoint(spotlight));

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
      setScene({ type: "celebrate", location: building.location, earned: building.earned });
    } else {
      setScene({ type: "map" });
    }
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
          motionReduced={motionReduced} celebration={celebration?.location.id} onChoose={choose} />
        {celebration && (
          <div className="city-celebration">
            <span className="city-celebration-icon"><Flag size={22} aria-hidden="true" /></span>
            <div role="status"><strong>+{celebration.earned} XP</strong><span>Здание улучшено</span></div>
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
      {building && (
        <DialogSheet title={building.lesson?.name ?? building.location.name}
          label={building.lesson ? "Демо-задание" : undefined} className="dialog-sheet--city" onClose={closeBuilding}>
          {building.lesson ? (
            <LessonExercise key={building.lesson.id} lesson={building.lesson}
              complete={progress.completed.includes(building.lesson.id)} earned={building.earned !== undefined}
              onComplete={() => {
                if (building.lesson && onCompleteLesson(building.lesson)) {
                  setScene({ ...building, earned: building.lesson.reward });
                }
              }} onReturn={closeBuilding} />
          ) : <BuildingInfo location={building.location} progress={progress}
            onStart={(lesson) => setScene({ ...building, lesson })} />}
        </DialogSheet>
      )}
    </div>
  );
}
