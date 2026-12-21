import { BookOpen } from "lucide-react";
import { sourceById } from "../catalog";
import type { Source } from "../types";

const sourceKinds: Record<Source["kind"], string> = {
  official: "Официальный материал", research: "Исследование", textbook: "Учебник", author: "Материал автора",
};

export function SourceList({ ids }: { ids: readonly string[] }) {
  return (
    <ul className="knowledge-source-list">
      {ids.map((id) => {
        const source = sourceById.get(id);
        if (!source) return null;
        return (
          <li key={id}>
            <strong>{source.author}</strong>
            <span>{source.section} · {sourceKinds[source.kind]}</span>
            <span>{source.status==="reviewed_reference"?"Справочный материал · сверка ":"Проверено "}{source.checkedOn.split("-").reverse().join(".")}</span>
            <a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>
          </li>
        );
      })}
    </ul>
  );
}

export function Sources({ ids, initialOpen }: { ids: readonly string[]; initialOpen?: boolean }) {
  return (
    <details className="knowledge-sources" open={initialOpen}>
      <summary><BookOpen size={17} aria-hidden="true" /> Откуда эта информация?</summary>
      <p>Пояснения написаны своими словами. Числа и ситуации в заданиях учебные.</p>
      <SourceList ids={ids} />
    </details>
  );
}
