import { useEffect, useRef, useState, type ComponentProps } from "react";
import { SlidersHorizontal } from "lucide-react";
import { levels } from "../../catalog";
import { sortTaskCards, type TaskStatus } from "../../taskState.mjs";
import type { Difficulty } from "../../types";
import { AnimatedTaskCard } from "./AnimatedTaskCard";

export type TaskListItem = Pick<ComponentProps<typeof AnimatedTaskCard>, "title" | "description" | "topic" | "topicLabel" | "difficulty"
  | "status" | "reward" | "steps" | "accessibleAction"> & { id: string; search: string; onStart?: () => void };

const filters = {
  all: "Все", available: "Доступные", "in-progress": "В процессе", complete: "Пройденные",
};
type Filter = keyof typeof filters;
const pageSize = 6;
const normalized = (value: string) => value.toLowerCase().replaceAll("ё", "е");

export function useTaskLaunch(motionReduced: boolean) {
  const [opening, setOpening] = useState<string>();
  const pending = useRef<number | undefined>(undefined);

  useEffect(() => () => window.clearTimeout(pending.current), []);

  function launch(id: string, open: () => void) {
    if (pending.current !== undefined) return;
    if (motionReduced) {
      open();
      return;
    }
    setOpening(id);
    pending.current = window.setTimeout(() => {
      pending.current = undefined;
      open();
      setOpening(undefined);
    }, 220);
  }

  return { opening, launch };
}

function TaskFilters({ value, onChange }: { value: Filter; onChange: (value: Filter) => void }) {
  return (
    <div className="task-filters" role="group" aria-label="Статус заданий">
      {(Object.entries(filters) as [Filter, string][]).map(([key, label]) => (
        <button type="button" key={key} aria-pressed={value === key} onClick={() => onChange(key)}>{label}</button>
      ))}
    </div>
  );
}

function matchesFilter(status: TaskStatus, filter: Filter) {
  return filter === "all" || filter === status;
}

export function TaskList({ cards, preferredLevel, recommendedId, motionReduced, compactFilters }: {
  cards: readonly TaskListItem[]; preferredLevel: Difficulty; recommendedId?: string; motionReduced: boolean; compactFilters?: boolean;
}) {
  const [level, setLevel] = useState("");
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<Filter>("all");
  const [page, setPage] = useState(0);
  const [entering, setEntering] = useState(true);
  const { opening, launch } = useTaskLaunch(motionReduced);
  const text = normalized(query.trim());
  const filtered = cards.filter((card) => matchesFilter(card.status, filter) && (!level || Number(level) === card.difficulty)
    && (!text || normalized(card.search).includes(text)));
  const available = filtered.filter(({ status }) => status === "available");
  const recommended = available.find(({ id }) => id === recommendedId)
    ?? available.find(({ difficulty }) => difficulty === preferredLevel) ?? available[0];
  const matched = sortTaskCards(filtered.map((card) => ({ ...card, recommended: !text && card.id === recommended?.id })));
  const pages = Math.ceil(matched.length / pageSize);
  const current = Math.max(0, Math.min(page, pages - 1));
  const visible = matched.slice(current * pageSize, (current + 1) * pageSize);

  function changePage(next: number) {
    setEntering(false);
    setPage(next);
  }

  const controls = <>
      <TaskFilters value={filter} onChange={(value) => { setFilter(value); changePage(0); }} />
      <div className="knowledge-filters">
        <label className="knowledge-field">Поиск заданий<input type="search" value={query} maxLength={100}
          onChange={(event) => { setQuery(event.target.value); changePage(0); }} /></label>
        <label className="knowledge-field">Уровень в списке
          <select value={level} onChange={(event) => { setLevel(event.target.value); changePage(0); }}>
            <option value="">Все уровни</option>
            {Object.entries(levels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
  </>;

  return (
    <div className="knowledge-program task-list">
      {compactFilters ? <details className="catalog-filters"><summary><SlidersHorizontal size={17} aria-hidden="true" /> Поиск и фильтры</summary>
        {controls}
      </details> : controls}
      <p className="knowledge-meta" aria-live="polite">Найдено {matched.length} из {cards.length}</p>
      {visible.length ? (
        <ul className="task-card-list" aria-label="Доступные задания">
          {visible.map(({ id, search: _, onStart, ...card }, index) => (
            <li key={id} data-task-id={id}>
              <AnimatedTaskCard {...card} opening={id === opening} inactive={opening !== undefined}
                enterIndex={entering ? index : undefined} onStart={onStart && (() => {
                  setEntering(false);
                  launch(id, onStart);
                })} />
            </li>
          ))}
        </ul>
      ) : <p className="knowledge-note task-empty">По этому фильтру заданий нет.</p>}
      {pages > 1 && (
        <div className="knowledge-actions knowledge-pagination">
          <button type="button" disabled={current === 0} onClick={() => changePage(current - 1)}>Назад по списку</button>
          <span>{current + 1} / {pages}</span>
          <button type="button" disabled={current + 1 >= pages} onClick={() => changePage(current + 1)}>Дальше по списку</button>
        </div>
      )}
    </div>
  );
}
