import { useState } from "react";
import { BookOpen, ChartNoAxesCombined } from "lucide-react";
import { WindCharacter } from "../../wind/components/WindCharacter";
import { conceptById, sources } from "../catalog";
import type { CurriculumTopic } from "../types";
import { FincultCatalog } from "./FincultMaterials";
import { SourceList } from "./Sources";

const expectedMaterials = [
  { title: "Психология денег", author: "Морган Хаузел", file: "Психология_денег_67649466.fb2.zip",
    tags: ["risk", "saving", "reserve"], focus: "Финансовое поведение, накопления и неопределенность", materials: ["housel"] },
  { title: "Думай медленно… Решай быстро", author: "Даниэль Канеман", file: "4.pdf",
    tags: ["anchor", "availability", "framing", "loss"], focus: "Ошибки оценки и поведенческая экономика", materials: ["heuristics", "frames", "endowment"] },
  { title: "Голая экономика", author: "Чарльз Уилан", file: "Golaja_Ekonomika_read_stamped.pdf",
    tags: ["demand", "supply", "opportunity"], focus: "Рынки, стимулы и ограниченные ресурсы", bibliography: "https://www.charleswheelan.com/books.html" },
  { title: "Как устроена экономика", author: "Ха-Джун Чанг", file: "Ha-Dzhun-CHang-Kak-ustroena-ekonomika.pdf",
    tags: ["approaches", "cost", "revenue", "shocks"], focus: "Экономические системы, технологии и производительность", materials: ["chang"] },
];

const bookIdeas = [
  { name: "Покупатели меняют рынок", kind: "Мысль из книги", icon: "market", sources: ["market"], topic: "demand",
    text: "Если больше покупателей готовы брать товары по прежней цене, сдвигается сам спрос. Сравни это с тем, что меняется после повышения одной цены." },
  { name: "Равные суммы ощущаются по-разному", kind: "Мысль из книги", icon: "book", sources: ["behavior", "endowment"], topic: "loss",
    text: "Денежный результат и ощущения от него могут расходиться. На решение влияет то, с какой точки человек воспринимает возможную потерю или выгоду." },
  { name: "Продажи и прибыль отвечают на разные вопросы", kind: "Мысль из книги", icon: "market", sources: ["cost"], topic: "cost",
    text: "Большая выручка не говорит, сколько осталось после расходов. В учебной мастерской сравни стоимость материалов, помещение и число продаж." },
  { name: "Один результат оставляет вопросы", kind: "Мысль из эссе", icon: "book", sources: ["housel"], topic: "risk",
    text: "Хаузел обращает внимание на удачу и риск. Представь две учебные ярмарки с одинаковым планом. Погода в день продажи может изменить результат. Чтобы оценить план, сравни, как он выдерживает оба сценария." },
  { name: "Одну ситуацию можно исследовать по-разному", kind: "Мысль из лекции", icon: "market", sources: ["chang"], topic: "approaches",
    text: "Чанг предлагает использовать сильные стороны разных подходов. Спад продаж можно изучить через расходы мастерской, спрос учеников и правила ярмарки. Для каждого объяснения понадобятся свои данные." },
];

export function KnowledgeLibrary({ showWind, sourceFilter, initialTopic, onConcept, onTopic }: {
  showWind: boolean; sourceFilter?: readonly string[]; initialTopic?: CurriculumTopic;
  onConcept: (id: string) => void; onTopic?: (topic: CurriculumTopic) => void;
}) {
  const [selected, setSelected] = useState(0);
  const [view, setView] = useState<"articles" | "books">(sourceFilter?.length && !initialTopic ? "books" : "articles");
  const idea = bookIdeas[selected];
  const visible = sourceFilter?.length ? sources.filter(({ id }) => sourceFilter.includes(id)) : sources;
  return (
    <div className="knowledge-stack">
      <div className="task-filters" role="group" aria-label="Раздел библиотеки">
        <button type="button" aria-pressed={view === "articles"} onClick={() => setView("articles")}>Статьи и подборки</button>
        <button type="button" aria-pressed={view === "books"} onClick={() => setView("books")}>Книги и источники</button>
      </div>
      <div hidden={view !== "articles"}><FincultCatalog initialTopic={initialTopic} onTopic={onTopic} /></div>
      {view === "books" && <>
      <section className="library-idea" key={idea.name}>
        {showWind && <div className="library-mascot" aria-hidden="true">
          <WindCharacter emotion="curious" />
          <span className="library-animated-icon"><BookOpen size={25} /></span>
        </div>}
        <div className="knowledge-caption"><span>{idea.kind}</span><span>Пересказ</span></div>
        <h3>{idea.icon === "market" && <ChartNoAxesCombined size={20} aria-hidden="true" />}{idea.name}</h3>
        <p>{idea.text}</p>
        <div className="knowledge-actions">
          <button className="primary-button" type="button" onClick={() => onConcept(idea.topic)}>Разобрать на примере</button>
          <button type="button" onClick={() => setSelected((previous) => (previous + 1) % bookIdeas.length)}>Следующая мысль</button>
        </div>
        <details><summary>Произведение и раздел</summary><SourceList ids={idea.sources} /></details>
      </section>
      <details className="knowledge-preview" open={Boolean(sourceFilter?.length) || undefined}>
        <summary>Проверенные материалы · {visible.length}</summary>
        <SourceList ids={visible.map(({ id }) => id)} />
      </details>
      <details className="knowledge-preview">
        <summary>Книги из задания</summary>
        <ul className="knowledge-source-list">
          {expectedMaterials.map(({ title, author, file, focus, tags, materials, bibliography }) => (
            <li key={file}>
              <strong>{title}</strong><span>{author} · Файл не приложен</span><span>{focus}</span>
              <div className="knowledge-actions">{tags.map((id) => <button key={id} type="button" onClick={() => onConcept(id)}>
                {conceptById.get(id)?.title}
              </button>)}</div>
              {bibliography && <a href={bibliography} target="_blank" rel="noreferrer">Описание книги на сайте автора</a>}
              {materials && <details><summary>Доступные материалы автора</summary><SourceList ids={materials} /></details>}
            </li>
          ))}
        </ul>
      </details>
      </>}
    </div>
  );
}
