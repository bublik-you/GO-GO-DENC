import { useId, useState, type FormEvent } from "react";
import { Check, CircleHelp, Flag, Lightbulb } from "lucide-react";
import { WindCharacter } from "../../wind/components/WindCharacter";
import { activityNames, levels, scenarioById } from "../catalog";
import { checkActivity, parseNumber, roundMoney, scenarioTotals } from "../finance.mjs";
import type { Activity, Exercise, Scenario } from "../types";
import { ExchangeLab, MarketLab } from "./MarketLabs";
import { Sources } from "./Sources";

export type AttemptOutcome = { earned: number; improved: boolean; topicComplete: boolean };
export type OnAttempt = (exercise: Exercise, correct: boolean) => AttemptOutcome;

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

function ScenarioSteps({ scenario, onAnswer }: { scenario: Scenario; onAnswer: (value: unknown) => void }) {
  const [chosen, setChosen] = useState<number[]>([]);
  const [answer, setAnswer] = useState("");
  const history = chosen.map((choice, index) => scenario.steps[index].choices[choice]);
  const { cash, reserve } = scenarioTotals(scenario, chosen);
  const step = scenario.steps[chosen.length];
  const last = history.at(-1);
  return (
    <section className="knowledge-story">
      <div className="lab-stats">
        <div><span>Начальный остаток</span><strong>{scenario.start}</strong></div>
        <div><span>В отдельном запасе</span><strong>{reserve}</strong></div>
        <div><span>Решения</span><strong>{chosen.length} из {scenario.steps.length}</strong></div>
      </div>
      {last && <p className="knowledge-note" role="status">{last.effect}</p>}
      {step ? (
        <div>
          <h3>{step.title}</h3><p>{step.question}</p>
          <div className="story-actions">
            {step.choices.map((option, index) => (
              <button key={option.label} type="button" onClick={() => setChosen([...chosen, index])} className="answer-button">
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
          <NumericAnswer label="Итоговый свободный остаток" value={answer} onChange={(value) => {
            setAnswer(value);
            const result = parseNumber(value);
            onAnswer(result === null ? null : result === cash);
          }} />
          {cash < 0 && <p className="knowledge-note">В этом сценарии денег не хватило. Запиши отрицательный остаток и сравни другой путь.</p>}
        </div>
      )}
      {chosen.length > 0 && (
        <button className="knowledge-link-button" type="button" onClick={() => {
          setChosen(chosen.slice(0, -1));
          setAnswer("");
          onAnswer(null);
        }}>Вернуться на шаг</button>
      )}
    </section>
  );
}

function ActivityInput({ activity, value, onChange }: { activity: Activity; value: unknown; onChange: (value: unknown) => void }) {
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
      const values: string[] = Array.isArray(value) ? value : Array(activity.buckets.length).fill("");
      const sum = values.reduce((sum, number) => sum + (parseNumber(number) ?? 0), 0);
      return (
        <div className={`knowledge-allocation knowledge-allocation--${activity.kind}`}>
          <p className="knowledge-note">Доступно {activity.budget} ₽ · К распределению {activity.budget - sum} ₽</p>
          {activity.buckets.map(({ label, min, max }, index) => (
            <label key={label}><span><strong>{label}</strong><small>{min === max ? `${min} ₽` : `${min}–${max} ₽`}</small></span>
              <input inputMode="numeric" value={values[index]} aria-label={label} onChange={(event) => {
                const next = [...values]; next[index] = event.target.value; onChange(next);
              }} />
            </label>
          ))}
        </div>
      );
    }
    case "cards": {
      const values: string[] = Array.isArray(value) ? value : Array(activity.pairs.length).fill("");
      const meanings = activity.pairs.map(({ meaning }) => meaning).sort((a, b) => a.localeCompare(b, "ru"));
      return (
        <div className="knowledge-matches">{activity.pairs.map(({ term }, index) => (
          <label className="knowledge-field" key={term}>{term}
            <select value={values[index]} onChange={(event) => {
              const next = [...values]; next[index] = event.target.value; onChange(next);
            }}><option value="">Выбрать соответствие</option>{meanings.map((meaning) => <option key={meaning}>{meaning}</option>)}</select>
          </label>
        ))}</div>
      );
    }
    case "story":
      return <ScenarioSteps scenario={scenarioById.get(activity.scenario)!} onAnswer={onChange} />;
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

export function PracticeExercise({ exercise, onAttempt, onNext, nextLabel, showWind, showTitle = true }: {
  exercise: Exercise; onAttempt: OnAttempt; onNext?: (outcome: AttemptOutcome) => void;
  nextLabel?: string; showWind: boolean; showTitle?: boolean;
}) {
  const [value, setValue] = useState<unknown>();
  const [feedback, setFeedback] = useState<AttemptOutcome & { correct: boolean }>();
  const result = checkActivity(exercise.activity, value);
  const activity = exercise.activity;
  const longScenario = activity.kind === "story" && (scenarioById.get(activity.scenario)?.steps.length ?? 0) > 5;
  const celebration = exercise.difficulty >= 4 || longScenario;
  const missedReason = activity.kind === "dialogue" && Array.isArray(value) && value[0] === activity.correct;

  function check(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (feedback || result === null) return;
    setFeedback({ correct: result, ...onAttempt(exercise, result) });
  }

  return (
    <section className="knowledge-practice" data-format={exercise.activity.kind}>
      <div className="knowledge-caption"><span>{activityNames[exercise.activity.kind]}</span><span>{levels[exercise.difficulty]}</span></div>
      {showTitle && <h3>{exercise.title}</h3>}
      <p>{exercise.situation}</p>
      <form onSubmit={check}>
        <p className="knowledge-question">{exercise.prompt}</p>
        <fieldset className="knowledge-answer" disabled={feedback?.correct}>
          <ActivityInput activity={exercise.activity} value={value} onChange={(answer) => {
            setValue(answer);
            setFeedback(undefined);
          }} />
        </fieldset>
        {!feedback?.correct && <button type="submit" className="primary-button" disabled={result === null || Boolean(feedback)}>Проверить ответ</button>}
      </form>
      {feedback && (
        <div className="knowledge-feedback" data-correct={feedback.correct} role="status">
          {showWind
            ? <WindCharacter emotion={feedback.correct ? celebration ? "celebrate" : "happy" : "thinking"}
              effect={feedback.correct ? "sun" : "question"} />
            : feedback.correct ? <Check size={22} aria-hidden="true" /> : <CircleHelp size={22} aria-hidden="true" />}
          <div>
            <strong>{feedback.correct ? feedback.earned ? `Верно · +${feedback.earned} XP` : "Верно. Повторение записано" : "Попробуй другой подход"}</strong>
            <p>{feedback.correct ? exercise.explanation : missedReason ? `Первый выбор верен. Проверь, что он меняет в новой ситуации. ${exercise.hint}` : exercise.mistake}</p>
          </div>
        </div>
      )}
      {!feedback?.correct && <details className="knowledge-hint"><summary><Lightbulb size={17} aria-hidden="true" /> Подсказка</summary><p>{exercise.hint}</p></details>}
      {feedback?.correct && onNext && <button type="button" className="primary-button" onClick={() => onNext(feedback)}>
        {feedback.topicComplete ? "Вернуться к зданию" : nextLabel ?? "Дальше"}
      </button>}
      <Sources ids={exercise.sources} />
    </section>
  );
}
