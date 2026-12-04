import { useState } from "react";
import { Check, Trophy, Wind } from "lucide-react";
import { exercisesByTopic, levels } from "../../../wind-knowledge/catalog";
import { ProgramList } from "../../../wind-knowledge/components/ProgramList";
import { Sources } from "../../../wind-knowledge/components/Sources";
import { AnimatedTaskCard } from "../../../wind-knowledge/components/tasks/AnimatedTaskCard";
import { TaskProgress } from "../../../wind-knowledge/components/tasks/TaskProgress";
import { recommendExercises } from "../../../wind-knowledge/training";
import type { Difficulty, Exercise } from "../../../wind-knowledge/types";
import type { CityLocation } from "../../data/city";
import { getLearningSummary, getTopicProgress, topics, type LearningProgress, type Lesson } from "../../data/lessons";

function ExchangePreview() {
  return (
    <section className="exchange-preview" aria-label="Демонстрационный график биржи">
      <strong>Демо-график цены</strong>
      <svg viewBox="0 0 320 104" role="img" aria-label="Цена вымышленной акции поднимается и опускается">
        <path d="M5 25H315M5 53H315M5 81H315M56 6v90m52-90v90m52-90v90m52-90v90m52-90v90"
          stroke="#647c51" fill="none" />
        <path d="M8 86l40-17 26 7 39-28 37 12 49-39 37 22 30-16 45-14" fill="none"
          stroke="#c8ff00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p>Акция даёт долю в компании. Её цена может вырасти или упасть. Продажа по более низкой цене означает убыток.</p>
    </section>
  );
}

export function BuildingInfo({ location, progress, difficulty, showWind, motionReduced, guideMessage, onStart, onPractice, onExchange, onLibrary }: {
  location: CityLocation;
  progress: LearningProgress;
  difficulty: Difficulty;
  showWind: boolean;
  motionReduced: boolean;
  guideMessage?: string;
  onStart: (lesson: Lesson) => void;
  onPractice: (exercise: Exercise) => void;
  onExchange: () => void;
  onLibrary: (sources: readonly string[]) => void;
}) {
  const [challengesOpen, setChallengesOpen] = useState(false);
  const topic = location.topic && topics[location.topic];
  const learning = location.topic && getTopicProgress(location.topic, progress);
  const lessons: readonly Lesson[] = topic ? topic.lessons : [];
  const review = lessons.find((lesson) => lesson.exercise && progress.completed.includes(lesson.id));
  const lesson = learning ? learning.next ?? review : undefined;
  const program = location.topic ? exercisesByTopic[location.topic] : [];
  const references = [...new Set(program.flatMap((item) => item.sources))];
  const completed = new Set(progress.completed);
  const available = program.filter(({ id }) => !completed.has(id) && progress.drafts[id] === undefined
    && !progress.training.results[id]?.attempts).length + Number(Boolean(learning?.next && progress.drafts[learning.next.id] === undefined));
  const suggested = location.topic && recommendExercises(progress.training, difficulty, "learn", Date.now(), location.topic)
    .find(({ id }) => !completed.has(id) && progress.drafts[id] === undefined && !progress.training.results[id]?.attempts);
  const recommendedId = learning?.next?.id ?? suggested?.id;
  const complete = Boolean(learning && learning.status === "complete");
  const Icon = location.icon;

  return (
    <div className="building-info">
      <div className={`building-info-heading${learning ? " task-module-heading" : ""}`}>
        <span className="building-info-icon" style={learning ? undefined : { background: location.walls }}><Icon size={24} aria-hidden="true" /></span>
        <div>
          {topic && <h3>{topic.name}</h3>}
          <p>{location.description}</p>
          {learning && <div className="task-module-progress">
            <div className="task-module-counts"><span>Уровень {difficulty} · {levels[difficulty]}</span><span>Доступно {available}</span></div>
            <TaskProgress value={learning.finished} total={learning.total} label="Прогресс программы" text={`${learning.finished} / ${learning.total}`} maxSegments={8} />
          </div>}
        </div>
      </div>
      {guideMessage && <p className="wind-context-note"><Wind size={17} aria-hidden="true" />{guideMessage}</p>}
      {location.id === "investing" && <ExchangePreview />}
      {location.id === "investing" && <button className="primary-button" type="button" onClick={onExchange}>Открыть учебную биржу</button>}
      {location.id === "achievement" && (
        <ul className="city-achievements" aria-label="Полученные достижения">
          {getLearningSummary(progress).achievements.map(({ id, title, description }) => (
            <li key={id}><Trophy size={20} aria-hidden="true" /><div><strong>{title}</strong><p>{description}</p></div></li>
          ))}
        </ul>
      )}
      {complete && (
        <p className="building-status building-status--done"><Check size={19} aria-hidden="true" />
          {learning?.mastered ? "Программа пройдена" : location.id === "budget" ? "Демо-урок отмечен пройденным." : "Первый урок пройден"}
        </p>
      )}
      {location.id === "bonus" && <AnimatedTaskCard topic="bonus" title="Бонусное задание" description="В разработке"
        status="locked" showWind={showWind} enterIndex={0} />}
      {program.length > 0 && (
        <section className="knowledge-stack" aria-label="Программа здания">
          <h3>Программа</h3>
          <ProgramList items={program} progress={progress} preferredLevel={difficulty} recommendedId={recommendedId}
            legacy={lesson && location.topic ? { lesson, topic: location.topic, onStart } : undefined}
            motionReduced={motionReduced} showWind={showWind} onChoose={onPractice} />
          <div className="knowledge-actions">
            <button type="button" onClick={() => {
              const next = program.find(({ id }) => progress.completed.includes(id)) ?? program[0];
              onPractice(next);
            }}>Повторить тему</button>
            <button type="button" onClick={() => onLibrary(references)}>Материалы библиотеки</button>
          </div>
          <details className="knowledge-preview" onToggle={(event) => setChallengesOpen(event.currentTarget.open)}>
            <summary>Сложные испытания</summary>
            {challengesOpen && <ProgramList items={program.filter(({ difficulty }) => difficulty >= 4)} progress={progress}
              preferredLevel={difficulty} motionReduced={motionReduced} showWind={showWind} onChoose={onPractice} />}
          </details>
          <Sources ids={references} />
        </section>
      )}
    </div>
  );
}
