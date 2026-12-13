import { ArrowRight, BookOpen, Check, CircleHelp } from "lucide-react";
import { scenarioById } from "../../../wind-knowledge/catalog";
import { scenarioTotals } from "../../../wind-knowledge/finance.mjs";
import { FincultReadings } from "../../../wind-knowledge/components/FincultMaterials";
import { PracticeExercise, type OnAttempt } from "../../../wind-knowledge/components/PracticeExercise";
import { Sources } from "../../../wind-knowledge/components/Sources";
import { TaskScreen } from "../../../wind-knowledge/components/tasks/TaskScreen";
import type { TaskDraft } from "../../../wind-knowledge/taskState.mjs";
import type { Exercise } from "../../../wind-knowledge/types";
import { blockArticle, blockSources, type PathBlock } from "../../data/adaptiveContent";
import type { PathSession, Recommendation } from "../../data/adaptivePath";
import { WindCharacter } from "../WindCharacter";

function answerKey(exercise: Exercise, value?: TaskDraft) {
  const activity = exercise.activity;
  switch (activity.kind) {
    case "calculator": return activity.expected.toLocaleString("ru-RU") + " " + activity.unit;
    case "multiple": return activity.correct.map((index) => activity.options[index]).join(" · ");
    case "cards": return activity.pairs.map(({ term, meaning }) => term + " — " + meaning).join(" ");
    case "open": return activity.example;
    case "story": {
      const story = scenarioById.get(activity.scenario);
      return story && value && typeof value === "object" && "choices" in value
        ? scenarioTotals(story, value.choices).cash.toLocaleString("ru-RU") + " ₽" : undefined;
    }
    case "allocation":
    case "plan": return "Итог " + activity.budget.toLocaleString("ru-RU") + " ₽. Сумма каждой категории должна быть в указанных пределах.";
    case "dialogue": return activity.options[activity.correct] + " · " + activity.followUp.options[activity.followUp.correct];
    default: return activity.options[activity.correct];
  }
}

export function AdaptiveLesson({ block, session, next, xp, showWind, motionReduced, covered, loadingNext,
  onClose, onAdvance, onContinue, onDraft, onAttempt, onChat }: {
  block: PathBlock; session: PathSession; next: Recommendation; xp: number;
  showWind: boolean; motionReduced: boolean; covered?: boolean; loadingNext?: boolean;
  onClose: () => void; onAdvance: () => void; onContinue: () => void;
  onDraft: (id: string, value: unknown) => void; onAttempt: OnAttempt; onChat: (exercise?: Exercise) => void;
}) {
  const exercise = block.practice[session.index];
  const answer = session.answers[session.index];
  const earned = session.answers.reduce((sum, item) => sum + item.earned, session.bonus ?? 0);
  const correct = session.answers.filter((item) => item.correct).length;
  const label = session.step === "practice" ? "Практика " + (session.index + 1) + " из " + block.practice.length
    : session.step === "article" ? "Короткая статья" : "Результат блока";
  return (
    <TaskScreen key={session.step + ":" + session.index} title={block.title} label={label} xp={xp} onBack={onClose} covered={covered}>
      {session.step === "article" && <div className="adaptive-article">
        <div className="content-card adaptive-copy">
          {blockArticle(block).map((text) => <p key={text}>{text}</p>)}
        </div>
        <Sources ids={blockSources(block)} />
        <FincultReadings topic={block.topic} concepts={block.concepts} />
        <button type="button" className="primary-button" onClick={onAdvance}>
          <BookOpen size={18} aria-hidden="true" /> К практике
        </button>
      </div>}
      {session.step === "practice" && exercise && <PracticeExercise key={exercise.id} exercise={exercise}
        initialDraft={answer?.value ?? session.drafts[exercise.id]} showWind={showWind} motionReduced={motionReduced}
        restored={answer && { correct: answer.correct, earned: answer.earned, improved: false, topicComplete: false }}
        guided onDraft={onDraft} onAttempt={onAttempt} onNext={onAdvance}
        nextLabel={session.index + 1 === block.practice.length ? "Посмотреть результат" : "Следующее задание"} onChat={() => onChat(exercise)} />}
      {session.step === "result" && <div className="adaptive-result">
        <section className="content-card adaptive-result-summary" aria-label="Итог блока">
          <div><h3>{correct} из {block.practice.length} верно</h3><span>{earned ? "+" + earned : "0"} XP</span></div>
          {showWind && <WindCharacter emotion={correct === block.practice.length ? "happy" : "thinking"} animated={!motionReduced} />}
          <p>{correct === block.practice.length ? "Ты применил материал на практике. Дальше будет новая ситуация."
            : "Посмотри, какие шаги дали другой результат. Эти навыки встретятся в следующих блоках."}</p>
        </section>
        <ol className="adaptive-answers" aria-label="Ответы и объяснения">
          {block.practice.map((item, index) => {
            const result = session.answers[index];
            const Icon = result?.correct ? Check : CircleHelp;
            const expected = answerKey(item, result?.value);
            return <li key={item.id} className="content-card">
              <strong><Icon size={18} aria-hidden="true" /> {item.title}</strong>
              <p>{item.activity.kind === "open" ? "Самопроверка" : result?.correct ? "Верно" : "Есть ошибка"}</p>
              {expected && <p className="adaptive-expected">{expected}</p>}
              <p>{result?.correct ? item.explanation : item.mistake}</p>
              {item.activity.kind !== "open" && !result?.correct && <p>{item.explanation}</p>}
            </li>;
          })}
        </ol>
        <div className="content-card adaptive-next-step">
          <p>{showWind ? "Следующий шаг от WIND" : "Следующий шаг"}</p>
          <h3>{next.block.title}</h3>
          <p>{next.reason}</p>
          <button type="button" className="primary-button" onClick={onContinue} disabled={loadingNext}>
            {loadingNext ? "Подбираю практику…" : "Продолжить"} <ArrowRight size={17} aria-hidden="true" />
          </button>
        </div>
      </div>}
    </TaskScreen>
  );
}
