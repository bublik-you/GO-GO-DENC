import { useState, type FormEvent } from "react";
import { Check } from "lucide-react";
import type { Lesson } from "../data/lessons";
import { formatRubles } from "../data/transactions";

export function LessonExercise({ lesson, complete, earned, onComplete, onReturn }: {
  lesson: Lesson;
  complete: boolean;
  earned: boolean;
  onComplete: () => void;
  onReturn: () => void;
}) {
  const [selected, setSelected] = useState<number>();
  const [wrong, setWrong] = useState(false);
  const exercise = lesson.exercise;
  if (!exercise) return <p>Демо-урок отмечен пройденным.</p>;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected === lesson.exercise?.correct && selected !== undefined) {
      onComplete();
    } else {
      setWrong(true);
    }
  }

  if (complete) {
    return (
      <div className="exercise-success">
        <div role="status">
          <span className="result-icon"><Check size={27} aria-hidden="true" /></span>
          <strong>Задание пройдено{earned && ` · +${lesson.reward} XP`}</strong>
          <p>{exercise.explanation}</p>
        </div>
        <button type="button" className="primary-button" onClick={onReturn}>Вернуться в город</button>
      </div>
    );
  }

  return (
    <form className="exercise" onSubmit={submit}>
      <fieldset>
        <legend>{exercise.question}</legend>
        <div className="answer-options">
          {exercise.answers.map((answer) => (
            <label key={answer} className="answer-button exercise-answer">
              <input type="radio" name="habits-answer" checked={selected === answer}
                onChange={() => { setSelected(answer); setWrong(false); }} />
              {formatRubles(answer)}
            </label>
          ))}
        </div>
      </fieldset>
      {wrong && <p className="answer-status" role="status">{exercise.retry}</p>}
      <button className="primary-button" type="submit" disabled={selected === undefined}>Проверить ответ</button>
    </form>
  );
}
