import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import { Check, Flag, LockKeyhole } from "lucide-react";
import { getTrailStatus, topicDetails, trailHighlights, trailPoints, trailSegments, trailSize, type TrailId } from "../../data/learningPath";
import type { LearningProgress, TopicId } from "../../data/lessons";

const statusNames = { available: "Доступно", complete: "Пройдено", current: "Текущая тема", locked: "Есть условие" };
const highlights = { start: trailHighlights[0], summit: trailHighlights[1] };
const scrollKey = "denc.path.position";

export function MountainRoute({ progress, current, selected, position, reduced, onChoose, scrollRef }: {
  progress: LearningProgress; current?: TopicId; selected?: TrailId; position: RefObject<number | null>; reduced: boolean;
  onChoose: (id: TrailId) => void; scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const first = useRef(current);
  useLayoutEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    if (position.current === null) {
      try {
        const saved = localStorage.getItem(scrollKey);
        if (saved !== null && Number.isFinite(Number(saved)) && Number(saved) >= 0) position.current = Number(saved);
      } catch { /* Positions still persist across in-app navigation. */ }
    }
    if (position.current !== null) viewport.scrollTop = position.current;
    else centerTrail(viewport, first.current ?? "summit", "instant");
    const save = () => {
      if (viewport.isConnected) position.current = viewport.scrollTop;
      if (position.current === null) return;
      try { localStorage.setItem(scrollKey, String(position.current)); }
      catch { /* Storage is optional for the learning route. */ }
    };
    viewport.addEventListener("scrollend", save);
    window.addEventListener("pagehide", save);
    return () => {
      save();
      viewport.removeEventListener("scrollend", save);
      window.removeEventListener("pagehide", save);
    };
  }, [position, scrollRef]);

  return (
    <div className="trail-scroll" ref={scrollRef}
      role="region" aria-label="Горный маршрут" tabIndex={0} onScroll={(event) => { position.current = event.currentTarget.scrollTop; }}>
      <div className="trail-world" data-static={reduced || undefined}>
        <div className="trail-clouds" aria-hidden="true" />
        <svg className="trail-lines" viewBox={`0 0 ${trailSize.width} ${trailSize.height}`} preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="trail-light" x1="0" x2="0" y1="0" y2="1">
              <stop stopColor="#fbe6a2" /><stop offset="1" stopColor="#d7ff50" />
            </linearGradient>
          </defs>
          {trailSegments.map(({ to, line, branch }) => (
            <g key={to} data-branch={branch || undefined} data-step={getTrailStatus(to, progress, current)} data-selected={to === selected || undefined}>
              <path className="trail-line-halo" d={line} vectorEffect="non-scaling-stroke" />
              <path className="trail-line" d={line} vectorEffect="non-scaling-stroke" />
            </g>
          ))}
        </svg>
        <span className="trail-flag" aria-hidden="true"><Flag size={30} fill="currentColor" /></span>
        {trailPoints.map(({ id, x, y, side, tier }) => {
          const info = id === "start" || id === "summit" ? highlights[id] : topicDetails[id];
          const label = "label" in info ? info.label : info.short;
          const state = getTrailStatus(id, progress, current);
          const Icon = state === "locked" ? LockKeyhole : info.icon;
          const horizontal = x / trailSize.width * 100;
          const coordinates = { "--trail-x": `${horizontal}%`, "--trail-y": `${y / trailSize.height * 100}%`,
            "--trail-label-room": side === "left" ? horizontal : 100 - horizontal } as CSSProperties;
          return (
            <button type="button" className="trail-marker" key={id} style={coordinates} data-trail-id={id} data-side={side}
              data-step={state} data-selected={id === selected || undefined} aria-current={state === "current" ? "step" : undefined}
              aria-label={label} aria-describedby={`trail-${id}-detail`} aria-haspopup="dialog" onClick={() => onChoose(id)}>
              <span className="trail-marker-dot" aria-hidden="true">{state === "complete" && <Check size={12} strokeWidth={3} />}</span>
              <span className="trail-marker-label">
                <span className="trail-marker-icon"><Icon size={20} aria-hidden="true" /></span>
                <span><strong>{label}</strong><small id={`trail-${id}-detail`}>{tier ? `Ур. ${tier} · ` : ""}{statusNames[state]}</small></span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function centerTrail(viewport: HTMLDivElement, id: TrailId, behavior: ScrollBehavior) {
  const marker = viewport.querySelector<HTMLButtonElement>(`[data-trail-id="${id}"]`);
  if (!marker) return;
  viewport.scrollTo({ top: marker.offsetTop - viewport.clientHeight / 2, behavior });
  return marker;
}
