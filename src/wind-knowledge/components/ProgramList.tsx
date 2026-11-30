import { useState } from "react";
import { Check, Layers } from "lucide-react";
import { activityNames, levels } from "../catalog";
import type { Difficulty, Exercise } from "../types";

const pageSize = 6;

export function ProgramList({ items, initialLevel, completed, onChoose }: {
  items: readonly Exercise[]; initialLevel?: Difficulty; completed: readonly string[]; onChoose: (exercise: Exercise) => void;
}) {
  const [level, setLevel] = useState(initialLevel ? String(initialLevel) : "");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(0);
  const text = query.trim().toLowerCase();
  const matched = items.filter((item) => (!level || Number(level) === item.difficulty)
    && (!text || [item.title, item.skill, activityNames[item.activity.kind]].some((field) => field.toLowerCase().includes(text))));
  const visible = matched.slice(page * pageSize, (page + 1) * pageSize);

  return (
    <div className="knowledge-program">
      <div className="knowledge-filters">
        <label className="knowledge-field">Поиск заданий<input type="search" value={query} maxLength={100}
          onChange={(event) => { setQuery(event.target.value); setPage(0); }} /></label>
        <label className="knowledge-field">Уровень в списке
          <select value={level} onChange={(event) => { setLevel(event.target.value); setPage(0); }}>
            <option value="">Все уровни</option>
            {Object.entries(levels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
          </select>
        </label>
      </div>
      <p className="knowledge-meta" aria-live="polite">Найдено {matched.length} из {items.length}</p>
      {visible.length ? (
        <ul className="knowledge-exercise-list" aria-label="Доступные задания">
          {visible.map((exercise) => {
            const done = completed.includes(exercise.id);
            return (
              <li key={exercise.id}>
                <button type="button" className="answer-button" onClick={() => onChoose(exercise)}>
                  {done ? <Check size={19} aria-hidden="true" /> : <Layers size={19} aria-hidden="true" />}
                  <span><strong>{exercise.title}</strong><small>{activityNames[exercise.activity.kind]} · {levels[exercise.difficulty]}</small></span>
                  <span className="knowledge-meta">{done ? "Повторить" : `${exercise.reward} XP`}</span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : <p className="knowledge-note">Для этого фильтра заданий нет. Можно выбрать все уровни или изменить поиск.</p>}
      {matched.length > pageSize && (
        <div className="knowledge-actions knowledge-pagination">
          <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Назад по списку</button>
          <span>{page + 1} / {Math.ceil(matched.length / pageSize)}</span>
          <button type="button" disabled={(page + 1) * pageSize >= matched.length} onClick={() => setPage(page + 1)}>Дальше по списку</button>
        </div>
      )}
    </div>
  );
}
