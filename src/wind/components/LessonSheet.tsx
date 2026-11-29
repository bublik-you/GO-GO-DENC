import { useState, type FormEvent } from "react";
import { Check, LockKeyhole, Trophy } from "lucide-react";
import { getLessonState, habitsExercise, type Lesson } from "../data/lessons";
import { formatRubles } from "../data/transactions";
import { DialogSheet } from "./DialogSheet";

function HabitsExercise({ complete, onComplete }: { complete: boolean; onComplete: () => void }) {
  const [selected, setSelected] = useState<number>();
  const [wrong, setWrong] = useState(false);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (selected === habitsExercise.correct) {
      onComplete();
    } else {
      setWrong(true);
    }
  }

  if (complete) {
    return (
      <div className="exercise-success" role="status">
        <span className="result-icon"><Check size={27} aria-hidden="true" /></span>
        <strong>Задание пройдено · +{habitsExercise.reward} XP</strong>
        <p>{habitsExercise.explanation}</p>
      </div>
    );
  }

  return (
    <form className="exercise" onSubmit={submit}>
      <fieldset>
        <legend>{habitsExercise.question}</legend>
        <div className="answer-options">
          {habitsExercise.answers.map((answer) => (
            <label key={answer} className="answer-button exercise-answer">
              <input type="radio" name="habits-answer" checked={selected === answer}
                onChange={() => { setSelected(answer); setWrong(false); }} />
              {formatRubles(answer)}
            </label>
          ))}
        </div>
      </fieldset>
      {wrong && <p className="answer-status" role="status">{habitsExercise.retry}</p>}
      <button className="primary-button" type="submit" disabled={selected === undefined}>Проверить ответ</button>
    </form>
  );
}

export function LessonSheet({ lesson, complete, onComplete, onClose }: {
  lesson: Lesson;
  complete: boolean;
  onComplete: () => void;
  onClose: () => void;
}) {
  const state = getLessonState(lesson, complete);
  const isExercise = lesson.id === "habits";

  return (
    <DialogSheet title={lesson.name} label={isExercise ? "Демо-задание" : undefined} onClose={onClose}>
      {isExercise ? <HabitsExercise complete={complete} onComplete={onComplete} /> : (
        <div className="lesson-result">
          {state === "complete" && <><Check size={24} aria-hidden="true" /><p>Демо-урок отмечен пройденным.</p></>}
          {state === "achievement" && <><Trophy size={24} aria-hidden="true" /><p>Достижение за первый пройденный урок.</p></>}
          {(state === "locked" || state === "bonus") && <><LockKeyhole size={24} aria-hidden="true" /><p>В разработке</p></>}
        </div>
      )}
    </DialogSheet>
  );
}
