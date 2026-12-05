import { useRef, useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import { FincultReadings } from "../../wind-knowledge/components/FincultMaterials";
import { TaskProgress } from "../../wind-knowledge/components/tasks/TaskProgress";
import { TaskRewardFlight } from "../../wind-knowledge/components/tasks/TaskReward";
import type { Lesson } from "../data/lessons";
import { formatRubles } from "../data/transactions";
import { lessonPose } from "../data/windReactions";
import { WindCharacter } from "./WindCharacter";

export function LessonExercise({ lesson, complete, earned, draft, onDraft, showWind, motionReduced, onComplete, onReturn, onChat }: {
  lesson: Lesson;
  complete: boolean;
  earned: boolean;
  draft?: number;
  onDraft: (id: string, value: unknown) => void;
  showWind: boolean;
  motionReduced: boolean;
  onComplete: () => void;
  onReturn: () => void;
  onChat?: () => void;
}) {
  const [wrong, setWrong] = useState(false);
  const [repeated, setRepeated] = useState(false);
  const submitted = useRef(false);
  const exercise = lesson.exercise;
  const finished = earned || repeated;
  if (!exercise) return <p>Демо-урок отмечен пройденным.</p>;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current || draft === undefined) return;
    if (draft === exercise?.correct) {
      submitted.current = true;
      if (complete) {
        setRepeated(true);
        onDraft(lesson.id, undefined);
      } else onComplete();
    } else {
      setWrong(true);
    }
  }

  return (
    <section className="knowledge-practice">
      <div className="task-lesson-brief">
        {showWind && <div className="task-lesson-guide"><WindCharacter {...lessonPose(finished ? true : wrong ? false : undefined)} /></div>}
        <div className="task-lesson-copy">
          <p>{exercise.question}</p>
          <TaskProgress label="Этапы упражнения" value={Number(finished)} total={1} text={finished ? "Готово" : "1 этап"} />
        </div>
      </div>
      {finished ? <div className="exercise-success">
        <div role="status">
          <span className="result-icon"><Check size={27} aria-hidden="true" /></span>
          <strong>Задание пройдено{earned && ` · +${lesson.reward} XP`}</strong>
          <p>{exercise.explanation}</p>
          {earned && <TaskRewardFlight amount={lesson.reward} motionReduced={motionReduced} />}
        </div>
        <button type="button" className="primary-button" onClick={onReturn}>Вернуться на маршрут</button>
        {showWind && onChat && <button type="button" className="knowledge-link-button" onClick={onChat}>Обсудить решение с WIND</button>}
      </div> : <form className="exercise" onSubmit={submit}>
        <fieldset>
          <legend className="visually-hidden">Варианты ответа</legend>
          <div className="answer-options">
            {exercise.answers.map((answer) => (
              <label key={answer} className="answer-button exercise-answer">
                <input type="radio" name="habits-answer" checked={draft === answer}
                  onChange={() => { onDraft(lesson.id, answer); setWrong(false); }} />
                {formatRubles(answer)}
              </label>
            ))}
          </div>
        </fieldset>
        {wrong && <p className="answer-status" role="status">{exercise.retry}</p>}
        <button className="primary-button" type="submit" disabled={draft === undefined}>Проверить ответ</button>
        {complete && <details className="knowledge-preview"><summary>Посмотреть решение</summary><p>{exercise.explanation}</p></details>}
      </form>}
      <FincultReadings topic="habits" />
    </section>
  );
}
