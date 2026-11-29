import type { CSSProperties } from "react";
import { Check, Gift, LockKeyhole, Play, Trophy } from "lucide-react";
import { getLessonState, lessons, type Lesson, type LessonState } from "../data/lessons";
import type { Mood } from "../data/wind";
import { WindCharacter } from "./WindCharacter";

const lessonRows = {
  complete: { label: "Пройдено", Icon: Check },
  current: { label: "Доступно", Icon: Play },
  locked: { label: "В разработке", Icon: LockKeyhole },
  bonus: { label: "Бонус · В разработке", Icon: Gift },
  achievement: { label: "Достижение", Icon: Trophy },
} satisfies Record<LessonState, { label: string; Icon: typeof Check }>;

const mapWidth = 360;
const rowHeight = 128;
const nodeCenter = 40;
const points = lessons.map(({ x }, index) => ({ x: x * mapWidth / 100, y: index * rowHeight + nodeCenter }));

function makePath(length: number) {
  const [first, ...stops] = points.slice(0, length);
  return stops.reduce((path, stop, index) => {
    const previous = points[index];
    const middle = (previous.y + stop.y) / 2;
    return `${path} C ${previous.x} ${middle}, ${stop.x} ${middle}, ${stop.x} ${stop.y}`;
  }, `M ${first.x} ${first.y}`);
}

const fullPath = makePath(lessons.length);
const firstPath = makePath(2);

export function LearningPath({ demoComplete, showWind, mood, onLesson }: {
  demoComplete: boolean;
  showWind: boolean;
  mood: Mood;
  onLesson: (lesson: Lesson) => void;
}) {
  return (
    <section className="learning-map content-card" aria-label="Образовательный маршрут">
      <div className="learning-track" style={{ "--lesson-row": `${rowHeight}px` } as CSSProperties}>
        <svg className="learning-line" viewBox={`0 0 ${mapWidth} ${rowHeight * lessons.length}`}
          preserveAspectRatio="none" aria-hidden="true">
          <path d={fullPath} className="learning-line-all" />
          <path d={firstPath} className="learning-line-done" />
        </svg>
        <ol className="lesson-list">
          {lessons.map((lesson, index) => {
            const state = getLessonState(lesson, demoComplete);
            const { label, Icon } = lessonRows[state];
            const hasMascot = showWind && (index === 2 || index === 6);
            return (
              <li key={lesson.id} className="lesson-stop" data-state={state}
                style={{ "--stop-x": `${lesson.x}%` } as CSSProperties}>
                <button type="button" className="lesson-button" aria-haspopup="dialog" onClick={() => onLesson(lesson)}>
                  <span className="lesson-disc"><Icon size={28} strokeWidth={2.5} aria-hidden="true" /></span>
                  <span className="lesson-label"><strong>{lesson.name}</strong><span>{label}</span></span>
                </button>
                {hasMascot && (
                  <span className={`learning-mascot learning-mascot--${index === 2 ? "left" : "right"}`} aria-hidden="true">
                    <WindCharacter mood={mood} miniature />
                  </span>
                )}
              </li>
            );
          })}
        </ol>
      </div>
    </section>
  );
}
