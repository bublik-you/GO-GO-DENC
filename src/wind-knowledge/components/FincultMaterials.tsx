import { useState } from "react";
import { BookOpen, ExternalLink, LibraryBig } from "lucide-react";
import { topicNames } from "../catalog";
import { fincultArticles, fincultReadings, fincultSections, type FincultMaterial } from "../fincult";
import type { CurriculumTopic } from "../types";

const normalize = (value: string) => value.toLocaleLowerCase("ru").replaceAll("ё", "е").trim();
const pageSize = 9;

function ArticleLink({ item }: { item: FincultMaterial }) {
  return <a href={item.url} target="_blank" rel="noreferrer">{item.title}<ExternalLink size={16} aria-hidden="true" /></a>;
}

export function FincultReadings({ topic, concepts, exerciseId }: { topic?: CurriculumTopic; concepts?: readonly string[]; exerciseId?: string }) {
  const links = fincultReadings(topic, concepts, exerciseId);
  if (!links.length) return null;
  return (
    <details className="knowledge-preview fincult-readings">
      <summary><BookOpen size={18} aria-hidden="true" /> По теме на «Финкульте»</summary>
      <ul>{links.map((item) => <li key={item.slug}><ArticleLink item={item} /></li>)}</ul>
    </details>
  );
}

export function FincultCatalog({ initialTopic, onTopic }: { initialTopic?: CurriculumTopic; onTopic?: (topic: CurriculumTopic) => void }) {
  const [kind, setKind] = useState<"articles" | "sections">("articles");
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState<CurriculumTopic | "">(initialTopic ?? "");
  const [page, setPage] = useState(0);
  const dataset = kind === "articles" ? fincultArticles : fincultSections;
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  const results = dataset.filter((entry) => (!topic || entry.topics.includes(topic))
    && terms.every((term) => normalize(entry.title).includes(term)));
  const pages = Math.ceil(results.length / pageSize);

  return (
    <section className="fincult-catalog knowledge-stack" aria-labelledby="fincult-title">
      <div className="fincult-intro">
        <span className="fincult-icon"><LibraryBig size={23} aria-hidden="true" /></span>
        <div><h3 id="fincult-title">Финкульт</h3><p>{fincultArticles.length} статьи и {fincultSections.length} подборок Банка России</p></div>
      </div>
      <div className="task-filters" role="group" aria-label="Вид материалов Финкульта">
        <button type="button" aria-pressed={kind === "articles"} onClick={() => { setKind("articles"); setPage(0); }}>Статьи</button>
        <button type="button" aria-pressed={kind === "sections"} onClick={() => { setKind("sections"); setPage(0); }}>Подборки</button>
      </div>
      <div className="knowledge-filters">
        <label className="knowledge-field">Поиск материалов
          <input type="search" maxLength={110} value={query} onChange={(event) => { setQuery(event.target.value); setPage(0); }} />
        </label>
        <label className="knowledge-field">Тема материалов
          <select value={topic} onChange={(event) => { setTopic(event.target.value as CurriculumTopic | ""); setPage(0); }}>
            <option value="">Все темы</option>
            {Object.entries(topicNames).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
          </select>
        </label>
      </div>
      <p className="knowledge-meta" role="status">Найдено {results.length} из {dataset.length}</p>
      {results.length ? (
        <ul className="fincult-list" aria-label={kind === "articles" ? "Статьи Финкульта" : "Подборки Финкульта"}>
          {results.slice(page * pageSize, (page + 1) * pageSize).map((item) => (
            <li key={item.slug}><ArticleLink item={item} />
              {onTopic && <button type="button" className="knowledge-link-button" onClick={() => onTopic(topic || item.topics[0])}>
                Задания · {topicNames[topic || item.topics[0]]}
              </button>}
            </li>
          ))}
        </ul>
      ) : <p className="knowledge-note">Ничего не нашлось. Проверь запрос или выбери все темы.</p>}
      {pages > 1 && <div className="knowledge-actions knowledge-pagination">
        <button type="button" disabled={page === 0} onClick={() => setPage(page - 1)}>Назад</button>
        <span>{page + 1} / {pages}</span>
        <button type="button" disabled={page + 1 >= pages} onClick={() => setPage(page + 1)}>Дальше</button>
      </div>}
    </section>
  );
}
