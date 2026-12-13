import { useLayoutEffect, useRef, type CSSProperties, type RefObject } from "react";
import { BookOpen, Check } from "lucide-react";
import type { PathBlock } from "../../data/adaptiveContent";
import type { AdaptivePath } from "../../data/adaptivePath";
import { topicDetails } from "../../data/learningPath";

const scrollKey = "denc.path.position.adaptive";
const width = 480;
const lanes = [238, 290, 190, 264, 212];

export function MountainRoute({ blocks, path, current, position, reduced, onChoose, scrollRef }: {
  blocks: PathBlock[]; path: AdaptivePath; current: string; position: RefObject<number | null>; reduced: boolean;
  onChoose: (block: PathBlock) => void; scrollRef: RefObject<HTMLDivElement | null>;
}) {
  const previous = useRef<string | undefined>(undefined);
  const height = Math.max(1060, 235 + blocks.length * 104);
  const points = blocks.map((block, index) => {
    const x = lanes[index % lanes.length];
    return { block, x, y: height - 122 - index * 104, side: x >= width / 2 ? "left" : "right" };
  });
  const byId = new Map(points.map((point) => [point.block.id, point]));
  const visited = new Set(path.history.map(({ id }) => id));
  const recommended = new Set<string>();
  const pending = [current];
  while (pending.length) {
    const id = pending.pop()!;
    if (recommended.has(id)) continue;
    recommended.add(id);
    pending.push(...(byId.get(id)?.block.parents ?? []));
  }

  useLayoutEffect(() => {
    const viewport = scrollRef.current;
    if (!viewport) return;
    let restored = position.current;
    if (previous.current === undefined && restored === null) {
      try {
        const saved = JSON.parse(localStorage.getItem(scrollKey) ?? "null");
        if (saved?.id === current && Number.isFinite(saved.top) && saved.top >= 0) restored = saved.top;
      } catch { /* The route still opens at the current block. */ }
    }
    const changed = Boolean(previous.current && previous.current !== current);
    if (!changed && restored !== null) viewport.scrollTop = restored;
    else centerTrail(viewport, current, changed && !reduced ? "smooth" : "instant");
    previous.current = current;
    const save = () => {
      if (viewport.isConnected) position.current = viewport.scrollTop;
      try { localStorage.setItem(scrollKey, JSON.stringify({ id: current, top: position.current })); }
      catch { /* In-app navigation can still restore the position. */ }
    };
    viewport.addEventListener("scrollend", save);
    window.addEventListener("pagehide", save);
    return () => {
      save();
      viewport.removeEventListener("scrollend", save);
      window.removeEventListener("pagehide", save);
    };
  }, [current, position, reduced, scrollRef]);

  return (
    <div className="trail-scroll" ref={scrollRef}
      role="region" aria-label="Горный маршрут" tabIndex={0} onScroll={(event) => { position.current = event.currentTarget.scrollTop; }}>
      <div className="trail-world trail-world--adaptive" style={{ blockSize: height / 16 + "rem" }} data-static={reduced || undefined}>
        <div className="trail-clouds" aria-hidden="true" />
        <svg className="trail-lines" viewBox={"0 0 " + width + " " + height} preserveAspectRatio="none" aria-hidden="true">
          <defs><linearGradient id="trail-light" x1="0" x2="0" y1="0" y2="1">
            <stop stopColor="#fbe6a2" /><stop offset="1" stopColor="#d7ff50" />
          </linearGradient></defs>
          {points.flatMap(({ block, x, y }) => block.parents.map((id) => {
            const from = byId.get(id);
            if (!from) return null;
            const mid = (from.y + y) / 2;
            const line = "M" + from.x + " " + from.y + "C" + from.x + " " + mid + " " + x + " " + mid + " " + x + " " + y;
            const lit = recommended.has(id) && recommended.has(block.id);
            return <g key={id + ":" + block.id} data-branch={!lit || undefined} data-selected={lit || undefined}>
              <path className="trail-line-halo" d={line} vectorEffect="non-scaling-stroke" />
              <path className="trail-line" d={line} vectorEffect="non-scaling-stroke" />
            </g>;
          }))}
        </svg>
        {points.map(({ block, x, y, side }) => {
          const complete = visited.has(block.id);
          const next = block.id === current;
          const Icon = block.id === "start" ? BookOpen : topicDetails[block.topic].icon;
          const horizontal = x / width * 100;
          const coordinates = { "--trail-x": horizontal + "%", "--trail-y": y / height * 100 + "%",
            "--trail-label-room": side === "left" ? horizontal : 100 - horizontal } as CSSProperties;
          return (
            <button type="button" className="trail-marker" key={block.id} style={coordinates} data-trail-id={block.id}
              data-side={side} data-step={next ? "current" : complete ? "complete" : "available"}
              aria-current={next ? "step" : undefined} aria-label={block.title} aria-describedby={"trail-" + block.id + "-detail"}
              aria-haspopup="dialog" onClick={() => onChoose(block)}>
              <span className="trail-marker-dot" aria-hidden="true">{complete && <Check size={12} strokeWidth={3} />}</span>
              <span className="trail-marker-label">
                <span className="trail-marker-icon"><Icon size={20} aria-hidden="true" /></span>
                <span><strong>{block.title}</strong><small id={"trail-" + block.id + "-detail"}>
                  {next ? complete ? "К повторению" : "Следующий шаг" : complete ? "Пройдено" : "Доступно"}
                </small></span>
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function centerTrail(viewport: HTMLDivElement, id: string, behavior: ScrollBehavior) {
  const marker = viewport.querySelector<HTMLButtonElement>('[data-trail-id="' + id + '"]');
  if (!marker) return;
  viewport.scrollTo({ top: marker.offsetTop - viewport.clientHeight / 2, behavior });
  return marker;
}
