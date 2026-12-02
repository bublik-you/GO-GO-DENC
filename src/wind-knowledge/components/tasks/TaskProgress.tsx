import type { CSSProperties } from "react";

export function TaskProgress({ value, total, label, text, maxSegments = 10 }: {
  value: number; total: number; label: string; text?: string; maxSegments?: number;
}) {
  const segments = Math.min(total, maxSegments);
  if (segments <= 0) return null;
  const filled = value / total * segments;

  return (
    <div className="task-progress">
      <div className="task-progress-track" role="progressbar" aria-label={label} aria-valuemin={0}
        aria-valuemax={total} aria-valuenow={value} style={{ "--segments": segments } as CSSProperties}>
        {Array.from({ length: segments }, (_, index) => {
          const amount = Math.max(0, Math.min(1, filled - index));
          return <span key={index} aria-hidden="true">
            <i style={{ transform: `scaleX(${amount})` }} data-filled={amount > 0 || undefined} />
          </span>;
        })}
      </div>
      {text && <span className="task-progress-text">{text}</span>}
    </div>
  );
}
