import { useState } from "react";
import { Check, LockKeyhole, Wind } from "lucide-react";
import { exercisesByTopic, levels } from "../../../wind-knowledge/catalog";
import { FincultReadings } from "../../../wind-knowledge/components/FincultMaterials";
import { ProgramList } from "../../../wind-knowledge/components/ProgramList";
import { Sources } from "../../../wind-knowledge/components/Sources";
import { TaskProgress } from "../../../wind-knowledge/components/tasks/TaskProgress";
import { recommendExercises } from "../../../wind-knowledge/training";
import type { Difficulty, Exercise } from "../../../wind-knowledge/types";
import { topicDetails, unmetPrerequisite } from "../../data/learningPath";
import { getTopicProgress, topics, type LearningProgress, type Lesson, type TopicId } from "../../data/lessons";

export function TopicProgram({ topic, progress, difficulty, motionReduced, guideMessage, onStart, onPractice,
  onExchange, onLibrary, onPrerequisite, onCatalog }: {
  topic: TopicId; progress: LearningProgress; difficulty: Difficulty; motionReduced: boolean; guideMessage?: string;
  onStart: (lesson: Lesson) => void; onPractice: (exercise: Exercise) => void; onExchange: () => void;
  onLibrary: () => void; onPrerequisite: (topic: TopicId) => void; onCatalog: () => void;
}) {
  const [challengesOpen, setChallengesOpen] = useState(false);
  const { icon: Icon, description } = topicDetails[topic];
  const learning = getTopicProgress(topic, progress);
  const program = exercisesByTopic[topic];
  const prerequisite = unmetPrerequisite(topic, progress);
  const lesson = learning.next ?? (topics[topic].lessons as readonly Lesson[]).find((item) => item.exercise);
  const references = [...new Set(program.flatMap((item) => item.sources))];
  const completed = new Set(progress.completed);
  const suggested = recommendExercises(progress.training, difficulty, "learn", Date.now(), topic)
    .find(({ id }) => !completed.has(id) && progress.drafts[id] === undefined && !progress.training.results[id]?.attempts);
  const recommendedId = learning.next?.id ?? suggested?.id;

  return (
    <div className="topic-program">
      <div className="task-module-heading">
        <span className="topic-program-icon"><Icon size={25} aria-hidden="true" /></span>
        <div>
          <p>{description}</p>
          <div className="task-module-progress">
            <div className="task-module-counts"><span>Уровень {difficulty} · {levels[difficulty]}</span><span>{learning.total} заданий</span></div>
            <TaskProgress value={learning.finished} total={learning.total} label="Прогресс программы" text={`${learning.finished} / ${learning.total}`} maxSegments={8} />
          </div>
        </div>
      </div>
      {prerequisite ? <div className="topic-prerequisite">
        <LockKeyhole size={21} aria-hidden="true" />
        <p>Эта точка откроется после первого задания по теме «{topics[prerequisite].name}».</p>
        <button type="button" className="primary-button" onClick={() => onPrerequisite(prerequisite)}>К предыдущей теме</button>
        <button type="button" className="knowledge-link-button" onClick={onCatalog}>Все задания по теме</button>
      </div> : <>
        {guideMessage && <p className="wind-context-note" aria-label="Подсказка WIND"><Wind size={17} aria-hidden="true" />{guideMessage}</p>}
        {learning.mastered && <p className="topic-complete"><Check size={18} aria-hidden="true" /> Программа пройдена</p>}
        {topic === "investing" && <button className="outline-button" type="button" onClick={onExchange}>Открыть учебную биржу</button>}
        <section className="knowledge-stack" aria-label="Программа темы">
          <h3>Задания</h3>
          <ProgramList items={program} progress={progress} preferredLevel={difficulty} recommendedId={recommendedId}
            legacy={lesson ? { lesson, topic, onStart } : undefined} motionReduced={motionReduced} onChoose={onPractice} />
          <div className="knowledge-actions">
            <button type="button" onClick={() => onPractice(program.find(({ id }) => completed.has(id)) ?? program[0])}>Повторить тему</button>
            <button type="button" onClick={onLibrary}>Материалы библиотеки</button>
          </div>
          <details className="knowledge-preview" onToggle={(event) => setChallengesOpen(event.currentTarget.open)}>
            <summary>Сложные испытания</summary>
            {challengesOpen && <ProgramList items={program.filter(({ difficulty }) => difficulty >= 4)} progress={progress}
              preferredLevel={difficulty} motionReduced={motionReduced} onChoose={onPractice} />}
          </details>
        </section>
      </>}
      <FincultReadings topic={topic} />
      <Sources ids={references} />
    </div>
  );
}
