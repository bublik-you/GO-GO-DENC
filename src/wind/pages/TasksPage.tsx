import { Flag, Wind } from "lucide-react";
import { LearningPath } from "../components/LearningPath";
import { completedLessonCount, lessonCount, type Lesson } from "../data/lessons";
import { windMessages, type Mood, type WindPreferences } from "../data/wind";

export function TasksPage({ complete, mood, preferences, onLesson }: {
  complete: boolean;
  mood: Mood;
  preferences: WindPreferences;
  onLesson: (lesson: Lesson) => void;
}) {
  const finished = completedLessonCount(complete);
  const showWind = !preferences.assistantOff && preferences.learningReminders;

  return (
    <div className="app-page tasks-page">
      <div className="page-heading"><h1>Задания</h1></div>
      <div className="tasks-layout">
        <aside className="tasks-sidebar">
          <section className="content-card tasks-progress">
            <span className="tasks-flag"><Flag size={24} aria-hidden="true" /></span>
            <div>
              <h2>Твой маршрут</h2>
              <p>Пройдено {finished} из {lessonCount} тем</p>
            </div>
            <progress value={finished} max={lessonCount} aria-label="Прогресс обучения" />
          </section>
          {showWind && (
            <div className="learning-tip" aria-label="Подсказка WIND">
              <Wind size={22} aria-hidden="true" />
              <p>{complete ? windMessages.learningComplete : windMessages.learningFirst}</p>
            </div>
          )}
        </aside>
        <LearningPath demoComplete={complete} showWind={showWind} mood={mood} onLesson={onLesson} />
      </div>
    </div>
  );
}
