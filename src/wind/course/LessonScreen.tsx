import { ArrowRight, BookOpen, MessageCircleQuestion } from "lucide-react";
import { exerciseById, scenarioById } from "../../wind-knowledge/catalog";
import { PracticeExercise } from "../../wind-knowledge/components/PracticeExercise";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import { FincultReadings } from "../../wind-knowledge/components/FincultMaterials";
import { Sources } from "../../wind-knowledge/components/Sources";
import { readTaskDraft } from "../../wind-knowledge/taskState.mjs";
import type { Exercise } from "../../wind-knowledge/types";
import { WindCharacter } from "../components/WindCharacter";
import { blockSources } from "../data/adaptiveContent";
import { advance, answer, directions, topicOf, withSession, type Course, type Lesson } from "./model";

function exerciseInCourse(id: string): Exercise {
  const task = exerciseById.get(id)!;
  // This lesson practises a sequence. The existing card grader checks each position.
  if (id === "security-contact-order") return {
    ...task, prompt: "Расставь действия по порядку. Сначала останови риск, потом собери сведения для обращения.",
    activity: { kind: "cards", pairs: [
      { term: "Шаг 1", meaning: "Ограничить доступ через официальный канал" },
      { term: "Шаг 2", meaning: "Сверить операции в своём приложении" },
      { term: "Шаг 3", meaning: "Сохранить результат сверки для обращения" },
    ] },
    mistake: "Проверь, исключена ли новая потеря денег к моменту сверки. Результат можно сохранить после самой сверки.",
  };
  return task;
}

export function LessonScreen({ lesson, course, legacy, xp, reduced, onChange, onClose, onAsk, onFinish }: {
  lesson: Lesson; course: Course; legacy: string[]; xp: number; reduced: boolean;
  onChange: (next: Course) => void; onClose: () => void; onAsk: (text: string) => void;
  onFinish: (earned: number, errors: number) => void;
}) {
  const { id, title, concepts, article, example } = lesson;
  const session = course.sessions[id];
  const { step, checked, earned, errors } = session;
  const exercise = step === -1 ? undefined : exerciseInCourse(lesson.tasks[step]);
  const activity = exercise?.activity;
  const scenario = activity?.kind === "story" ? scenarioById.get(activity.scenario) : undefined;
  const last = step === lesson.tasks.length - 1;
  function next() {
    onChange(advance(course, id));
    if (last) onFinish(earned, errors);
  }
  const ask = () => onAsk("Объясни на примере тему «" + title + "». " + (exercise?.prompt ?? article));

  return (
    <TaskScreen key={id + step} title={title} xp={xp} onBack={onClose}
      label={step < 0 ? directions[topicOf(id)] : "Задание " + (step + 1) + " из 3"}>
      {exercise && activity ? <PracticeExercise exercise={exercise}
        initialDraft={readTaskDraft(activity, session.draft, scenario)}
        restored={checked === undefined ? undefined : { correct: true, earned: checked, improved: false, topicComplete: false }}
        showWind motionReduced={reduced} onDraft={(_, value) => onChange(withSession(course, id, {draft: readTaskDraft(activity, value, scenario)}))}
        onAttempt={(_, correct, draft) => {
          const result = answer(course, lesson, correct, draft, legacy);
          onChange(result.course);
          return { earned: result.earned, improved: result.earned > 0, topicComplete: false };
        }} nextLabel={last ? "Завершить урок" : "Следующее задание"} onNext={next} onChat={ask} />
        : <div className="course-reading knowledge-stack">
          <div className="course-copy">
            <h3><BookOpen size={20} aria-hidden="true" /> Главное</h3>
            <p>{article}</p>
          </div>
          <div className="course-example">
            <WindCharacter emotion="curious" gesture="explain" animated={!reduced} />
            <div><h3>Например</h3><p>{example}</p></div>
          </div>
          <div className="course-actions">
            <button type="button" className="primary-button" onClick={next}>К практике <ArrowRight size={19} aria-hidden="true" /></button>
            <span>3 задания</span>
          </div>
          <Sources ids={blockSources({ concepts })} />
          <FincultReadings concepts={concepts} />
        </div>}
      {checked === undefined && <button className="course-question" type="button" onClick={ask}>
        <MessageCircleQuestion size={19} aria-hidden="true" /> Спросить WIND
      </button>}
    </TaskScreen>
  );
}
