import { useId, useRef, useState, type FormEvent } from "react";
import { Check, CircleHelp, Flag, Lightbulb } from "lucide-react";
import { WindCharacter } from "../../wind/components/WindCharacter";
import { lessonPose } from "../../wind/data/windReactions";
import { activityNames, conceptById, levels, scenarioById } from "../catalog";
import { parseNumber, roundMoney, scenarioTotals } from "../finance.mjs";
import { gradeTask, readTaskDraft, taskStages, type StoryDraft, type TaskDraft } from "../taskState.mjs";
import type { Activity, Exercise, Scenario } from "../types";
import { ExchangeLab, MarketLab } from "./MarketLabs";
import { Sources } from "./Sources";
import { FincultReadings } from "./FincultMaterials";
import { TaskProgress } from "./tasks/TaskProgress";
import { TaskRewardFlight } from "./tasks/TaskReward";

export type AttemptOutcome = { earned: number; improved: boolean; topicComplete: boolean };
export type OnAttempt = (exercise: Exercise, correct: boolean, value?: TaskDraft) => AttemptOutcome;
export type PracticeFeedback = AttemptOutcome & { correct: boolean };

function NumericAnswer({ value, onChange, label = "Числовой ответ", unit }: {
  value: string; onChange: (value: string) => void; label?: string; unit?: string;
}) {
  const id = useId();
  return (
    <div className="knowledge-numeric">
      <label htmlFor={id}>{label}</label>
      <div>
        <input id={id} value={value} inputMode="decimal" maxLength={24} onChange={(event) => onChange(event.target.value)} />
        {unit && <span>{unit}</span>}
        <button type="button" aria-label="Сменить знак" onClick={() => onChange(value.startsWith("-") ? value.slice(1) : "-" + value)}>±</button>
      </div>
    </div>
  );
}

function CalculatorWorkbench() {
  const [left, setLeft] = useState("");
  const [right, setRight] = useState("");
  const [operation, setOperation] = useState("+");
  const a = parseNumber(left);
  const b = parseNumber(right);
  const result = a === null || b === null ? null
    : operation === "+" ? a + b : operation === "−" ? a - b : operation === "×" ? a * b : a / b;
  return (
    <details className="calculator-workbench">
      <summary>Черновой расчёт</summary>
      <div>
        <input aria-label="Первое число" value={left} onChange={(event) => setLeft(event.target.value)} inputMode="decimal" />
        <select aria-label="Действие" value={operation} onChange={(event) => setOperation(event.target.value)}>
          {["+", "−", "×", "÷"].map((op) => <option key={op}>{op}</option>)}
        </select>
        <input aria-label="Второе число" value={right} onChange={(event) => setRight(event.target.value)} inputMode="decimal" />
        <output aria-label="Результат расчёта">{result !== null && Number.isFinite(result) ? roundMoney(result) : "—"}</output>
      </div>
    </details>
  );
}

function ScenarioSteps({ scenario, draft, onChange }: { scenario: Scenario; draft?: StoryDraft; onChange: (value: StoryDraft) => void }) {
  const chosen = draft?.choices ?? [];
  const history = chosen.map((choice, index) => scenario.steps[index].choices[choice]);
  const { cash, reserve } = scenarioTotals(scenario, chosen);
  const step = scenario.steps[chosen.length];
  const last = history.at(-1);
  return (
    <section className="knowledge-story">
      <div className="lab-stats">
        <div><span>Начальный остаток</span><strong>{scenario.start}</strong></div>
        <div><span>В отдельном запасе</span><strong>{reserve}</strong></div>
      </div>
      {last && <p className="knowledge-note" role="status">{last.effect}</p>}
      {step ? (
        <div>
          <h3>{step.title}</h3><p>{step.question}</p>
          <div className="story-actions">
            {step.choices.map((option, index) => (
              <button key={option.label} type="button" onClick={() => onChange({ choices: [...chosen, index], balance: "" })} className="answer-button">
                <span>{option.label}</span><strong>{option.cash > 0 && "+"}{option.cash}</strong>
              </button>
            ))}
          </div>
        </div>
      ) : (
        <div>
          <h3>Сверка сценария</h3>
          <ol className="scenario-totals">{history.map((entry, index) => (
            <li key={scenario.steps[index].title}><span>{scenario.steps[index].title}<small>{entry.effect}</small></span>
              <strong>{entry.cash > 0 && "+"}{entry.cash}</strong></li>
          ))}</ol>
          <NumericAnswer label="Итоговый свободный остаток" value={draft?.balance ?? ""}
            onChange={(balance) => onChange({ choices: chosen, balance })} />
          {cash < 0 && <p className="knowledge-note">В этом сценарии денег не хватило. Запиши отрицательный остаток и сравни другой путь.</p>}
        </div>
      )}
      {chosen.length > 0 && (
        <button className="knowledge-link-button" type="button"
          onClick={() => onChange({ choices: chosen.slice(0, -1), balance: "" })}>Вернуться на шаг</button>
      )}
    </section>
  );
}

function ActivityInput({ activity, value, onChange, interaction }: { activity: Activity; value?: TaskDraft; onChange: (value: unknown) => void;
  interaction?: "sort"|"sequence" }) {
  const name = useId();
  switch (activity.kind) {
    case "calculator":
      return <>
        <dl className="knowledge-figures">{activity.inputs.map(({ label, value }) => (
          <div key={label}><dt>{label}</dt><dd>{value}</dd></div>
        ))}</dl>
        <CalculatorWorkbench />
        <NumericAnswer value={typeof value === "string" ? value : ""} unit={activity.unit} onChange={onChange} />
      </>;
    case "allocation":
    case "plan": {
      const values = activity.buckets.map((_, index) => Array.isArray(value) ? String(value[index] ?? "") : "");
      const sum = values.reduce((sum, number) => sum + (parseNumber(number) ?? 0), 0);
      return (
        <div className={`knowledge-allocation knowledge-allocation--${activity.kind}`}>
          <p className="knowledge-note">Доступно {activity.budget} ₽ · К распределению {activity.budget - sum} ₽</p>
          {activity.buckets.map(({ label, min, max }, index) => (
            <label key={label}><span><strong>{label}</strong><small>{min === max ? `${min} ₽` : `${min}–${max} ₽`}</small></span>
              <input inputMode="numeric" maxLength={24} value={values[index]} aria-label={label} onChange={(event) => {
                const next = [...values]; next[index] = event.target.value; onChange(next);
              }} />
            </label>
          ))}
        </div>
      );
    }
    case "cards": {
      const values = activity.pairs.map((_, index) => Array.isArray(value) ? String(value[index] ?? "") : "");
      const meanings = [...new Set(activity.pairs.map(({ meaning }) => meaning))].sort((a, b) => a.localeCompare(b, "ru"));
      return (
        <div className="knowledge-matches" data-interaction={interaction}>{activity.pairs.map(({ term }, index) => (
          <label className="knowledge-field" key={term}>{term}
            <select value={values[index]} onChange={(event) => {
              const next = [...values]; next[index] = event.target.value; onChange(next);
            }}><option value="">{interaction === "sort" ? "Выбрать категорию" : interaction === "sequence" ? "Выбрать действие" : "Выбрать соответствие"}</option>{meanings.map((meaning) => <option key={meaning}>{meaning}</option>)}</select>
          </label>
        ))}</div>
      );
    }
    case "story":
      return <ScenarioSteps scenario={scenarioById.get(activity.scenario)!}
        draft={value && typeof value === "object" && "choices" in value ? value : undefined} onChange={onChange} />;
    case "dialogue": {
      const [choice, reason] = Array.isArray(value) ? value : [null, null];
      return (
        <div className="knowledge-dialogue">
          <ChoiceOptions name={name} kind={activity.kind} options={activity.options} value={choice}
            onChange={(index) => onChange([index, null])} />
          {Number.isInteger(choice) && <div className="knowledge-reply">
            <p className="knowledge-question">{activity.followUp.question}</p>
            <ChoiceOptions name={`${name}-why`} kind={activity.kind} options={activity.followUp.options} value={reason}
              onChange={(index) => onChange([choice, index])} />
          </div>}
        </div>
      );
    }
    case "multiple": {
      const selected = Array.isArray(value) ? value.filter((item): item is number => typeof item === "number") : [];
      return <fieldset className="knowledge-options"><legend>Можно выбрать несколько ответов</legend>
        {activity.options.map((option, index) => <label key={option} className="answer-button">
          <input type="checkbox" checked={selected.includes(index)} onChange={(event) =>
            onChange(event.target.checked ? [...selected, index] : selected.filter((item) => item !== index))} />
          <span>{option}</span>
        </label>)}
      </fieldset>;
    }
    case "open": {
      const response = value && typeof value === "object" && "text" in value ? value : { text: "", reviewed: false, criteria: [] };
      return <div className="knowledge-reflection">
        <label className="knowledge-field">Твой ответ
          <textarea rows={3} maxLength={600} value={response.text} onChange={(event) =>
            onChange({ text: event.target.value, reviewed: false, criteria: [] })} />
        </label>
        {response.reviewed ? <fieldset className="knowledge-options">
          <legend>Отметь пункты, которые есть в твоём ответе</legend>
          <p className="knowledge-note">{activity.example}</p>
          {activity.criteria.map((criterion, index) => <label key={criterion} className="answer-button">
            <input type="checkbox" checked={response.criteria.includes(index)} onChange={(event) => onChange({
              ...response, criteria: event.target.checked
                ? [...response.criteria, index] : response.criteria.filter((item) => item !== index),
            })} /><span>{criterion}</span>
          </label>)}
        </fieldset> : <button className="outline-button" type="button" disabled={response.text.trim().length < 8}
          onClick={() => onChange({ ...response, reviewed: true })}>Сверить с примером</button>}
      </div>;
    }
    default:
      return (
        <>
          {activity.kind === "market" && <details className="knowledge-preview" open><summary>Проверить в виртуальном рынке</summary><MarketLab /></details>}
          {activity.kind === "exchange" && <details className="knowledge-preview"><summary>Открыть модель биржи</summary><ExchangeLab /></details>}
          <ChoiceOptions name={name} kind={activity.kind} options={activity.options} value={value} onChange={onChange} />
        </>
      );
  }
}

function ChoiceOptions({ name, kind, options, value, onChange }: {
  name: string; kind: Activity["kind"]; options: string[]; value: unknown; onChange: (index: number) => void;
}) {
  return (
    <fieldset className={`knowledge-options knowledge-options--${kind}`}>
      <legend className="visually-hidden">Учебные варианты</legend>
      {options.map((option, index) => (
        <label key={option} className="answer-button">
          <input type="radio" name={name} checked={value === index} onChange={() => onChange(index)} />
          {kind === "compare" && <Flag size={16} aria-hidden="true" />}
          {kind === "error" && <CircleHelp size={16} aria-hidden="true" />}
          <span>{option}</span>
        </label>
      ))}
    </fieldset>
  );
}

export function PracticeExercise({ exercise, initialDraft, onDraft, onAttempt, onNext, nextLabel, showWind, motionReduced, onChat, guided = false, restored, focus = false, mistakes = 0, onHint, interaction }: {
  exercise: Exercise; onAttempt: OnAttempt; onNext?: (outcome: AttemptOutcome) => void;
  nextLabel?: string; showWind: boolean; motionReduced: boolean;
  initialDraft?: TaskDraft; onDraft: (id: string, value: unknown) => void;
  onChat?: () => void;
  guided?: boolean;
  restored?: PracticeFeedback;
  focus?: boolean;
  mistakes?: number;
  onHint?: () => void;
  interaction?: "sort"|"sequence";
}) {
  const [value, setValue] = useState(initialDraft);
  const [feedback, setFeedback] = useState<PracticeFeedback | undefined>(restored);
  const submitted = useRef(Boolean(restored));
  const [tries,setTries]=useState(mistakes);
  const corrected=focus&&feedback?.correct&&tries>0;
  const finished = Boolean(feedback?.correct || (guided && feedback));
  const activity = exercise.activity;
  const scenario = activity.kind === "story" ? scenarioById.get(activity.scenario) : undefined;
  const result = gradeTask(activity, value, scenario);
  const { done, total } = taskStages(activity, value, feedback?.correct ?? false, scenario);
  const longScenario = (scenario?.steps.length ?? 0) > 5;
  const celebration = exercise.difficulty >= 4 || longScenario;
  const coachExample = exercise.concepts.map(id=>conceptById.get(id)).find(concept=>concept?.example);
  const missedReason = activity.kind === "dialogue" && Array.isArray(value) && value[0] === activity.correct;

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitted.current || result === null) return;
    submitted.current = true;
    if (!result) setTries(value=>value+1);
    setFeedback({ correct: result, ...onAttempt(exercise, result, value) });
  }

  return (
    <section className="knowledge-practice" data-format={exercise.activity.kind} data-exercise-id={exercise.id}>
      <div className="task-lesson-brief">
        {showWind && !focus && <div className="task-lesson-guide"><WindCharacter {...lessonPose(feedback?.correct, celebration)} /></div>}
        <div className="task-lesson-copy">
          <div className="knowledge-caption"><span>{activityNames[exercise.activity.kind]}</span><span>Уровень {exercise.difficulty} · {levels[exercise.difficulty]}</span></div>
          {exercise.situation&&<p>{exercise.situation}</p>}
          <TaskProgress value={done} total={total} label="Этапы упражнения" text={total === 1 ? done ? "Готово" : "1 этап" : `${done} из ${total} этапов`} />
        </div>
      </div>
      <form onSubmit={check}>
        <p className="knowledge-question">{exercise.prompt}</p>
        <fieldset className="knowledge-answer" disabled={finished}>
          <ActivityInput activity={exercise.activity} value={value} interaction={interaction} onChange={(answer) => {
            submitted.current = false;
            setValue(readTaskDraft(activity, answer, scenario));
            onDraft(exercise.id, answer);
            setFeedback(undefined);
          }} />
        </fieldset>
        {!finished && <button type="submit" className="primary-button" disabled={result === null || Boolean(feedback)}>
          {activity.kind === "open" ? "Записать самопроверку" : "Проверить ответ"}
        </button>}
      </form>
      {feedback && (
        <div className="knowledge-feedback" data-correct={feedback.correct} role="status">
          {focus && showWind ? <div className="focus-response-wind" key={feedback.correct ? "correct" : tries}>
            <WindCharacter {...lessonPose(feedback.correct, celebration || !!corrected)}
              emotion={feedback.correct ? corrected ? "celebrate" : "happy" : tries>1?"curious":"thinking"}
              gesture={feedback.correct ? "wave" : tries>1?"explain":undefined} animated={!motionReduced}/>
          </div> : feedback.correct ? <Check size={22} aria-hidden="true" /> : <CircleHelp size={22} aria-hidden="true" />}
          <div>
            <strong>{activity.kind === "open" ? "Самопроверка записана" : feedback.correct
              ? feedback.earned ? `${corrected?"Получилось":"Верно"} · +${feedback.earned} XP` : "Верно. Повторение записано"
              : guided ? "Есть ошибка" : "Попробуй другой подход"}</strong>
            <p>{feedback.correct ? exercise.explanation : focus ? tries <= 1 ? exercise.hint : "Давай по шагам. " + exercise.hint : missedReason ? `Первый выбор верен. Проверь, что он меняет в новой ситуации. ${exercise.hint}` : exercise.mistake}</p>
            {feedback.earned > 0 && <TaskRewardFlight amount={feedback.earned} motionReduced={motionReduced} />}
          </div>
        </div>
      )}
      {focus && feedback && !feedback.correct && tries >= 2 && <details className="knowledge-hint" onToggle={event=>{if(event.currentTarget.open)onHint?.();}}>
        <summary>Разобрать похожий шаг</summary><p>{coachExample?.example ?? exercise.hint}</p>
      </details>}
      {!feedback?.correct && <details className="knowledge-hint" onToggle={event=>{if(event.currentTarget.open)onHint?.();}}><summary><Lightbulb size={17} aria-hidden="true" /> Подсказка</summary><p>{exercise.hint}</p></details>}
      {finished && feedback && onNext && <button type="button" className="primary-button" onClick={() => onNext(feedback)}>
        {feedback.topicComplete ? "Вернуться на маршрут" : nextLabel ?? "Дальше"}
      </button>}
      {feedback?.correct && showWind && onChat && <button type="button" className="knowledge-link-button" onClick={onChat}>Обсудить решение с WIND</button>}
      <Sources ids={exercise.sources} />
      <FincultReadings topic={exercise.topic} concepts={exercise.concepts} exerciseId={exercise.id} />
    </section>
  );
}
