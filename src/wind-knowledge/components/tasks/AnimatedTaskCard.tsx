import { useId, type CSSProperties } from "react";
import { Check, LockKeyhole, Play } from "lucide-react";
import { topicDetails } from "../../../wind/data/learningPath";
import { levels } from "../../catalog";
import type { TaskStatus } from "../../taskState.mjs";
import type { CurriculumTopic, Difficulty } from "../../types";
import { TaskProgress } from "./TaskProgress";
import { TaskReward } from "./TaskReward";

const actions = { available: "Начать", "in-progress": "Продолжить", complete: "Повторить", locked: "Недоступно" };

export function AnimatedTaskCard({ title, description, topic, topicLabel, difficulty, status, reward = 0, steps,
  recommended = false, opening = false, inactive = false, enterIndex, actionLabel, accessibleAction, onStart }: {
  title: string; description: string; topic: CurriculumTopic; topicLabel?: string; difficulty?: Difficulty;
  status: TaskStatus; reward?: number; steps?: { done: number; total: number }; recommended?: boolean;
  opening?: boolean; inactive?: boolean; enterIndex?: number; actionLabel?: string; accessibleAction?: string; onStart?: () => void;
}) {
  const heading = useId();
  const action = useId();
  const hint = useId();
  const Icon = status === "locked" ? LockKeyhole : topicDetails[topic].icon;
  const label = actionLabel ?? actions[status];
  const available = status !== "locked" && onStart;

  return (
    <article className="task-card" data-topic={topic} data-task-status={status} data-recommended={recommended || undefined}
      data-opening={opening || undefined} data-enter={enterIndex !== undefined || undefined}
      style={enterIndex === undefined ? undefined : { "--entry-index": enterIndex } as CSSProperties}>
      <span className="task-topic-icon" aria-hidden="true"><Icon size={23} strokeWidth={1.8} /></span>
      <div className="task-card-copy">
        <h4 id={heading}>{title}</h4>
        <p className="task-card-description">{description}</p>
        <p className="task-card-meta">
          {topicLabel && <span>{topicLabel}</span>}
          {difficulty && <span className="task-difficulty" aria-label={`Уровень ${difficulty} — ${levels[difficulty]}`}>Ур. {difficulty}</span>}
        </p>
        {steps && <TaskProgress value={steps.done} total={steps.total} label="Этапы задания"
          text={steps.total > 1 ? `${steps.done} из ${steps.total} этапов` : undefined} />}
      </div>
      <div className="task-card-actions">
        <div className="task-card-incentive" id={hint}>
          {status === "complete" && <span className="task-state"><Check size={16} aria-hidden="true" /> Пройдено</span>}
          {status === "locked" && <span className="task-state">Недоступно</span>}
          {status === "in-progress" && <span className="task-state">В процессе</span>}
          {available && status !== "complete" && reward > 0 && <TaskReward amount={reward} />}
        </div>
        {available && <button className="task-launch" type="button" id={action} aria-label={accessibleAction}
          aria-labelledby={accessibleAction ? undefined : `${action} ${heading}`} aria-describedby={hint}
          aria-disabled={inactive || undefined} onClick={inactive ? undefined : onStart}>
          <span>{label}</span>{status === "available" && <Play size={14} fill="currentColor" aria-hidden="true" />}
        </button>}
      </div>
    </article>
  );
}
