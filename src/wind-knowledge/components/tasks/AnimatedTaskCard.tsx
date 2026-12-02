import { useId, type CSSProperties } from "react";
import { ArrowRight, Check, LockKeyhole, Play } from "lucide-react";
import { WindCharacter } from "../../../wind/components/WindCharacter";
import { cityLocations, type CityLocationId } from "../../../wind/data/city";
import { levels } from "../../catalog";
import type { TaskStatus } from "../../taskState.mjs";
import type { Difficulty } from "../../types";
import { TaskProgress } from "./TaskProgress";
import { TaskReward } from "./TaskReward";

let taskVisibility: IntersectionObserver | undefined;

function observeCard(node: HTMLElement | null) {
  if (!node) return;
  if (!("IntersectionObserver" in window)) {
    node.dataset.inView = "true";
    return;
  }
  taskVisibility ??= new IntersectionObserver((entries) => {
    for (const { isIntersecting, target } of entries) (target as HTMLElement).dataset.inView = String(isIntersecting);
  });
  const observer = taskVisibility;
  observer.observe(node);
  return () => observer.unobserve(node);
}

const statuses = {
  available: { action: "Начать", emotion: "happy" },
  "in-progress": { action: "Продолжить", emotion: "curious" },
  complete: { action: "Повторить", emotion: "celebrate" },
  locked: { action: "Недоступно", emotion: "calm" },
} as const;

function TaskWindMascot({ topic, status, difficulty, showWind, opening }: {
  topic: CityLocationId; status: TaskStatus; difficulty?: Difficulty; showWind: boolean; opening: boolean;
}) {
  const Icon = status === "locked" ? LockKeyhole : cityLocations[topic].icon;
  const emotion = opening ? "celebrate" : status === "available" && (difficulty ?? 1) >= 4 ? "thinking" : statuses[status].emotion;

  return (
    <div className="task-art" data-guide={showWind} aria-hidden="true">
      <span className="task-halo" />
      {showWind && (
        <>
          <svg className="task-air" viewBox="0 0 130 90" fill="none" aria-hidden="true">
            <path d="M4 47c15-13 27 3 43-6m48-13c10-6 17-4 27-9" />
          </svg>
          <div className="task-mascot"><WindCharacter emotion={emotion} effect={status === "complete" ? "sun" : undefined} /></div>
        </>
      )}
      <span className="task-topic-icon"><Icon size={22} strokeWidth={1.7} /></span>
    </div>
  );
}

export function AnimatedTaskCard({ title, description, topic, topicLabel, difficulty, status, reward = 0, steps,
  recommended = false, showWind = true, opening = false, inactive = false, enterIndex, actionLabel, accessibleAction, onStart }: {
  title: string; description: string; topic: CityLocationId; topicLabel?: string; difficulty?: Difficulty;
  status: TaskStatus; reward?: number; steps?: { done: number; total: number }; recommended?: boolean;
  showWind?: boolean; opening?: boolean; inactive?: boolean; enterIndex?: number;
  actionLabel?: string; accessibleAction?: string; onStart?: () => void;
}) {
  const heading = useId();
  const action = useId();
  const statusText = useId();
  const label = actionLabel ?? statuses[status].action;
  const available = status !== "locked" && onStart;

  return (
    <article ref={observeCard} className="task-card" data-task-status={status} data-opening={opening || undefined}
      data-enter={enterIndex !== undefined || undefined} style={enterIndex === undefined ? undefined : { "--entry-index": enterIndex } as CSSProperties}>
      <svg className="task-card-wake" aria-hidden="true" viewBox="0 0 430 48" preserveAspectRatio="none" fill="none">
        <path d="M-17 18c49 7 74 40 131 35 56-5 101-25 143-13 42 12 64 6 94-12 32-19 61-21 95-7" />
        <path d="M-24 25c53 9 78 37 135 34 52-4 98-22 141-13 40 9 65 8 99-10 40-21 63-19 99-5" />
      </svg>
      <TaskWindMascot topic={topic} status={status} difficulty={difficulty} showWind={showWind} opening={opening} />
      <div className="task-card-copy">
        <h4 id={heading}>{title}</h4>
        <p className="task-card-description">{description}</p>
        {(topicLabel || difficulty) && (
          <p className="task-card-meta">
            {topicLabel && <span>{topicLabel}</span>}
            {difficulty && <span className="task-difficulty" aria-label={`Уровень ${difficulty} — ${levels[difficulty]}`}>
              Ур. {difficulty} <span aria-hidden="true"><i /><i /><i /></span>
            </span>}
          </p>
        )}
        {steps && steps.total > 1 && <TaskProgress value={steps.done} total={steps.total} label="Этапы задания" text={`${steps.done} из ${steps.total} этапов`} />}
      </div>
      <div className="task-card-actions">
        {status === "complete" ? <span className="task-state" id={statusText}><Check size={15} /> Пройдено</span>
          : status === "locked" ? <span className="task-state" id={statusText}><LockKeyhole size={15} /> Недоступно</span>
            : <div className="task-card-incentive" id={statusText}>
              {recommended && <span className="task-state">Рекомендуем</span>}
              {status === "in-progress" && (!steps || steps.total === 1) && <span className="task-state">В процессе</span>}
              {reward > 0 && <TaskReward amount={reward} />}
            </div>}
        {available && <button className="task-launch" type="button" id={action} aria-label={accessibleAction}
          aria-labelledby={accessibleAction ? undefined : `${action} ${heading}`} aria-describedby={statusText}
          aria-disabled={inactive || undefined} onClick={inactive ? undefined : onStart}>
          <span className="task-launch-face">
            <span>{label}</span>{status === "available" ? <Play size={15} fill="currentColor" aria-hidden="true" /> : <ArrowRight size={16} aria-hidden="true" />}
          </span>
        </button>}
      </div>
    </article>
  );
}
