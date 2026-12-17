import { useEffect, useRef, useState } from "react";
import { ArrowRight, RotateCcw, Target, Wallet } from "lucide-react";
import { DialogSheet } from "../components/DialogSheet";
import { WindCharacter } from "../components/WindCharacter";
import { api } from "../mvp/client";
import { available, delta, money, outcome, report, scenario, type Story } from "./engine";
import { salary } from "./salary";
import "./simulator.css";

type Props = {
  id: 0 | 1 | 2;
  premium: boolean;
  reduced: boolean;
  onComplete: (report: string) => void;
  onNext: () => void;
  onClose: () => void;
};

export function Simulator(props: Props) {
  const { id, premium, onClose } = props;
  const [stories, setStories] = useState<Story[]>();
  const [attempt, setAttempt] = useState(0);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!id || !premium) return;
    const controller = new AbortController();
    setFailed(false);
    const signal = AbortSignal.any([controller.signal, AbortSignal.timeout(12_000)]);
    api<Story[]>("premium/simulators", undefined, signal).then((items) => {
      if (!Array.isArray(items) || items.length !== 2 || items[0].id !== "wants" || items[1].id !== "goal"
          || !items[1].goals?.length || !items.every(item => item.steps?.length)) throw new Error();
      if (!controller.signal.aborted) setStories(items);
    }).catch(() => { if (!controller.signal.aborted) setFailed(true); });
    return () => controller.abort();
  }, [id, premium, attempt]);

  const story = !id ? salary : premium && stories?.[id - 1];
  return <DialogSheet title={story ? story.title : "Симулятор"} label="Учебный сценарий" className="sim-sheet" onClose={onClose}>
    {story ? <Play key={id} {...props} story={story} />
      : !premium ? <p>Для этого сценария нужен WIND Premium.</p>
      : failed ? <div className="sim-content">
        <p role="alert">Сценарий недоступен. Проверь подключение и статус подписки.</p>
        <button className="outline-button" onClick={() => setAttempt(n => n + 1)}>Повторить загрузку</button>
      </div>
      : <p role="status">Загружаю сценарий…</p>}
  </DialogSheet>;
}

function Play({ story, reduced, onComplete, onNext }: Props & { story: Story }) {
  const [path, setPath] = useState<number[]>([]);
  const [target, setTarget] = useState<number>();
  const [edition, setEdition] = useState(0);
  const [feedback, setFeedback] = useState(false);
  const content = useRef<HTMLDivElement>(null);
  const choosingGoal = story.goals && target === undefined;
  const run = scenario(story, edition, target);
  const { cash, reserve } = outcome(run, path);
  const step = run.steps[path.length];
  const last = run.steps[path.length - 1]?.choices[path[path.length - 1]];
  const result = !step && !feedback ? report(run, path) : undefined;
  const heading = choosingGoal ? "На что копим?" : result?.title ?? (feedback ? last.label : step.title);
  const emotion = result ? (result.balanced ? "celebrate" : "thinking") : cash < 0 ? "concerned"
    : feedback ? (last.rating > 0 ? "happy" : "doubtful") : "curious";
  const progress = run.goal ? Math.min(100, Math.round(reserve / run.goal.amount * 100)) : 0;

  useEffect(() => {
    const panel = content.current;
    panel?.closest("dialog")?.scrollTo(0, 0);
    panel?.querySelector("h3")?.focus({ preventScroll: true });
  }, [path, target, feedback]);

  function restart() {
    setEdition(n => n + 1);
    setTarget(undefined);
    setPath([]);
    setFeedback(false);
  }

  return <div ref={content} className="sim-content">
    <div className="sim-wallet">
      <div>
        <span>{cash < 0 ? "Не хватает по плану" : "Виртуальный бюджет"}</span>
        <strong data-deficit={cash < 0}>{money(Math.abs(cash))}</strong>
        {run.goal && !choosingGoal && <span className="sim-goal">{run.goal.label} · {progress}%<br/>{money(reserve)} из {money(run.goal.amount)}</span>}
      </div>
      <WindCharacter emotion={emotion} animated={!reduced} gesture={result ? "explain" : !path.length ? "wave" : undefined} />
    </div>
    {!choosingGoal && <div className="sim-progress">
      <span>{result ? "Итоги" : `Шаг ${path.length + Number(!feedback)} из ${run.steps.length}`}</span>
      <div aria-hidden="true">{run.steps.map((item, i) => <i key={item.title}
        data-stage={i < path.length ? "done" : !feedback && i === path.length ? "now" : undefined} />)}</div>
    </div>}
    {!path.length && (choosingGoal || !run.goal) && <p className="sim-caption">{run.description}</p>}
    <section className="sim-panel" key={heading}>
      <h3 tabIndex={-1}>{heading}</h3>
      {choosingGoal ? story.goals?.map(({label, amount}, n) =>
        <button key={label} className="sim-choice" onClick={() => setTarget(n)}><span>{label}</span><b>{money(amount)}</b></button>)
        : result ? <>
          <p><b>Разбор WIND</b> · {result.balance} {result.message}</p>
          {result.other && <aside className="sim-other"><strong>Что, если выбрать иначе?</strong><p>{result.other}</p></aside>}
          <div className="sim-actions">
            <button className="primary-button" onClick={onNext}>Мой путь <ArrowRight size={18} aria-hidden /></button>
            <button className="outline-button" onClick={restart}><RotateCcw size={17} aria-hidden />Сыграть ещё</button>
          </div>
          <details className="sim-detail"><summary>Все решения</summary>
            {path.map((n, i) => {
              const choice = run.steps[i].choices[n];
              return <div key={i}><span>{choice.label}</span><b>{delta(choice.cash)}</b>
                {choice.reserve !== 0 && <span>В копилке {delta(choice.reserve)}</span>}</div>;
            })}
          </details>
        </> : feedback ? <>
          <p className="sim-change">В кошельке {delta(last.cash)}{last.reserve !== 0 && ` · В копилке ${delta(last.reserve)}`}</p>
          <p role="status">{last.effect}</p>
          {cash < 0 && <p className="sim-warning">В этом плане не хватает {money(-cash)}. В жизни пришлось бы пересмотреть расходы или найти дополнительный доход.</p>}
          <button className="primary-button" onClick={() => {
            setFeedback(false);
            if (!step) onComplete(report(run, path).summary);
          }}>{step ? "Дальше" : "Посмотреть разбор"}<ArrowRight size={18} aria-hidden /></button>
        </> : <>
          <p>{step.question}</p>
          {run.goal && <div className="sim-key"><Wallet size={15} aria-hidden /> Кошелёк <Target size={15} aria-hidden /> Копилка</div>}
          {step.choices.map((choice, n) => {
            if (!available(run, path, n)) return null;
            return <button key={choice.label} className="sim-choice" onClick={() => {
              setPath([...path, n]);
              setFeedback(true);
            }}><span>{choice.label}</span>
              {run.goal ? <span className="sim-flow">
                {choice.cash !== 0 && <b><Wallet size={15} aria-label="Кошелёк" /> {delta(choice.cash)}</b>}
                {choice.reserve !== 0 && <b><Target size={15} aria-label="Копилка" /> {delta(choice.reserve)}</b>}
              </span> : <b>{delta(choice.cash)}</b>}
            </button>;
          })}
        </>}
    </section>
  </div>;
}
