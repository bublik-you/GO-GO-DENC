import { useEffect, useRef, useState, type FormEvent } from "react";
import { BookOpen, ChartNoAxesCombined, Search, Wind } from "lucide-react";
import { DialogSheet } from "../../wind/components/DialogSheet";
import { WindCharacter } from "../../wind/components/WindCharacter";
import type { WindChatContext } from "../../wind/behavior/localWind";
import { getLearningSummary, type LearningProgress } from "../../wind/data/lessons";
import { conceptById, exerciseById, exercises, exercisesByTopic, levels, readDifficulty, topicNames } from "../catalog";
import { searchConcepts } from "../search";
import { recommendExercises, topicSkills } from "../training";
import type { Concept, CurriculumTopic, Difficulty, Exercise } from "../types";
import { KnowledgeLibrary } from "./KnowledgeLibrary";
import { FincultReadings } from "./FincultMaterials";
import { ExchangeLab, MarketLab } from "./MarketLabs";
import { PracticeExercise, type AttemptOutcome, type OnAttempt } from "./PracticeExercise";
import { PracticeRecommendation, ProgramList } from "./ProgramList";
import { Sources } from "./Sources";
import { TaskScreen } from "./tasks/TaskScreen";

const formats = [
  ["explain", "Объяснить"], ["learn", "Научить"], ["quiz", "Проверить знания"],
  ["situation", "Разобрать ситуацию"], ["discussion", "Финансовая дискуссия"], ["review", "Повторение"],
  ["catalog", "Все задания"], ["library", "Библиотека WIND"],
] as const;
type Section = (typeof formats)[number][0];
export type StudyEntry = { section?: Section; concept?: string; exercise?: string; topic?: CurriculumTopic; sources?: readonly string[] };
const conceptKinds: Record<Concept["basis"], string> = {
  concept: "Финансовое понятие", behavior: "Модель поведения", conditions: "Условия и правила", author: "Подход автора",
};

function ConceptReading({ concept, onConcept, onPractice, showWind }: {
  concept: Concept; onConcept: (id: string) => void; onPractice?: () => void; showWind: boolean;
}) {
  const investment = concept.id === "stock" || concept.id === "bond";
  return (
    <div className="knowledge-concept">
      <div className="knowledge-caption">
        <span>{conceptKinds[concept.basis]}</span>
        <span>{levels[concept.difficulty]}</span>
      </div>
      <h3>{concept.title}</h3>
      {investment && showWind && <div className="knowledge-market-cue" aria-hidden="true">
        <WindCharacter emotion="curious" /><ChartNoAxesCombined size={27} />
      </div>}
      <p className="knowledge-summary">{concept.summary}</p>
      <p>{concept.detail}</p>
      <div className="knowledge-note"><strong>Пример</strong><p>{concept.example}</p></div>
      <details><summary>Применение и типичная ошибка</summary><p>{concept.use}</p><p>{concept.mistake}</p></details>
      <div className="knowledge-actions">{concept.related.map((id) => (
        <button type="button" key={id} onClick={() => onConcept(id)}>{conceptById.get(id)?.title}</button>
      ))}</div>
      {onPractice && <button type="button" className="primary-button" onClick={onPractice}>Попробовать задание по теме</button>}
      <Sources ids={concept.sources} />
      <FincultReadings concepts={[concept.id]} />
    </div>
  );
}

const discussion = [
  {
    prompt: "Когда разумнее потратить деньги на обучение, а когда сохранить их в резерве?",
    contexts: ["Оплата нужна в ближайшие дни", "Срок гибкий", "Запас уже покрывает обязательное"],
    compare: [
      "Если срок близко, проверь, какие обязательства выпадут на ту же дату. Оплата даст доступ к учебе сразу. Резерв дает гибкость, если доход или расходы изменятся.",
      "При гибком сроке можно сравнить бесплатную пробу, постепенное накопление и более поздний курс. Изменение даты позволяет сохранить запас без отказа от цели.",
      "Если запас покрывает обязательное, сравни ожидаемую пользу обучения с альтернативами по цене и времени. Сохранение нового остатка может дать свободу для другой цели.",
    ],
    ids: ["reserve", "budget"],
  },
  {
    prompt: "Что важнее при покупке для проекта — цена, срок или возможность вернуть?",
    contexts: ["Срок проекта близко", "Товар нужен надолго", "Потребность еще не ясна"],
    compare: [
      "Быстрое получение сохраняет время проекта. Уточни, покрывает ли разница в цене эту пользу, и посмотри ближайшие варианты проката.",
      "Если товар нужен надолго, стоимость использования и замены важнее одной скидки. Возврат имеет ценность, если качество пока неизвестно.",
      "Если потребность непонятна, прокат или проба помогают получить сведения с меньшими издержками. Время на проверку тоже входит в сравнение.",
    ],
    ids: ["opportunity", "planning"],
  },
];

function Discussion() {
  const [question, setQuestion] = useState(0);
  const [context, setContext] = useState(0);
  const [compared, setCompared] = useState(false);
  const item = discussion[question];
  return (
    <div className="knowledge-stack">
      <h3>{item.prompt}</h3>
      <label className="knowledge-field">Условия ситуации<select value={context} onChange={(event) => {
        setContext(+event.target.value); setCompared(false);
      }}>{item.contexts.map((label, index) => <option key={label} value={index}>{label}</option>)}</select></label>
      <label className="knowledge-field">Запиши свой аргумент<textarea key={question} rows={2} maxLength={360} /></label>
      <div className="knowledge-actions">
        <button type="button" className="primary-button" onClick={() => setCompared(true)}>Сравнить аргументы</button>
        <button type="button" onClick={() => { setQuestion(1 - question); setContext(0); setCompared(false); }}>Другая ситуация</button>
      </div>
      {compared && <div className="knowledge-note" role="status"><p>{item.compare[context]}</p>
        <p>Какое новое сведение изменило бы твой выбор?</p></div>}
      <Sources ids={[...new Set(item.ids.flatMap((id) => conceptById.get(id)?.sources ?? []))]} />
    </div>
  );
}

function Situation({ onConcept }: { onConcept: (id: string) => void }) {
  const [text, setText] = useState("");
  const [result, setResult] = useState<Concept[]>();
  const first = result?.[0];
  const urgency = /сроч|завтра|срок|сегодня/i.test(text);
  const discount = /скид|акци[яию]|ценник|покупк/i.test(text);
  return (
    <div className="knowledge-stack">
      <form className="knowledge-stack" onSubmit={(event) => { event.preventDefault(); setResult(searchConcepts(text)); }}>
        <label className="knowledge-field">Учебная ситуация
          <textarea rows={3} maxLength={700} value={text} onChange={(event) => { setText(event.target.value); setResult(undefined); }}
            placeholder="Например, покупку обещают со скидкой, а деньги скоро понадобятся на проезд." />
        </label>
        <button className="primary-button" type="submit" disabled={!text.trim()}>Разобрать варианты</button>
      </form>
      {first && (
        <div className="knowledge-note" aria-live="polite">
          <strong>Связанная тема · {first.title}</strong><p>{first.summary}</p>
          <ul>
            <li>{urgency ? "Вариант с быстрым доступом дает возможность покрыть близкий срок. Сравни его цену с вариантом подождать."
              : "Можно отложить решение до проверки. Сравни, что изменится по цене, сроку и доступности."}</li>
            <li>{discount ? "Проверь независимую цену и назначение покупки. Скидка могла повлиять на впечатление, но по одному описанию это не установить."
              : first.use}</li>
            <li>Для сравнения нужны сумма, срок, доступный остаток и условия второго варианта.</li>
          </ul>
          <button className="knowledge-link-button" type="button" onClick={() => onConcept(first.id)}>Посмотреть понятие и пример</button>
          <Sources ids={first.sources} />
        </div>
      )}
      {result && !first && <p role="status" className="knowledge-note">В базе пока нет подтверждения для этой ситуации. Попробуй назвать конкретный расход, срок или понятие.</p>}
    </div>
  );
}

export function StudyDialog({ entry, difficulty, onDifficulty, progress, onAttempt, onDraft, showWind, motionReduced, onClose, onReturnToPath, onChat, chatOpen, readingsOnly = false }: {
  entry: StudyEntry; difficulty: Difficulty; onDifficulty: (difficulty: Difficulty) => void; progress: LearningProgress;
  onAttempt: OnAttempt; onDraft: (id: string, value: unknown) => void; showWind: boolean; motionReduced: boolean; onClose: () => void;
  onReturnToPath: (topic: CurriculumTopic, earned: number) => void;
  onChat: (context: WindChatContext) => void;
  chatOpen: boolean;
  readingsOnly?: boolean;
}) {
  const { training, completed } = progress;
  const initial = entry.exercise ? exerciseById.get(entry.exercise) : undefined;
  const [section, setSection] = useState<Section>(entry.section ?? "explain");
  const [query, setQuery] = useState(entry.concept ? conceptById.get(entry.concept)?.title ?? "" : "");
  const [found, setFound] = useState<Concept[]>(entry.concept && conceptById.has(entry.concept) ? [conceptById.get(entry.concept)!] : []);
  const [searched, setSearched] = useState(Boolean(entry.concept));
  const [topic, setTopic] = useState<CurriculumTopic | "">(entry.topic ?? "");
  const [queue, setQueue] = useState<Exercise[]>(initial ? [initial] : []);
  const [index, setIndex] = useState(0);
  const [finished, setFinished] = useState(0);
  const content = useRef<HTMLDivElement>(null);
  const item = queue[index];
  const concept = found[0];
  const additional = found.slice(1).filter(({ id }) => !concept?.related.includes(id));
  const showSession = section === "learn" || section === "quiz" || section === "review";
  const sessionMode = section === "quiz" ? "quiz" : section === "review" ? "review" : "learn";
  const suggestions = showSession ? recommendExercises(training, difficulty, sessionMode, Date.now(), topic || undefined) : [];
  const recommendation = section === "catalog" ? recommendExercises(training, difficulty, "learn", Date.now(), topic || undefined)
    .find(({ id }) => !completed.includes(id) && progress.drafts[id] === undefined && !training.results[id]?.attempts)?.id : undefined;
  const intro = item && section !== "quiz" && section !== "review" ? conceptById.get(item.concepts[0]) : undefined;
  const conceptPractice = concept && (recommendExercises(training, difficulty, "learn", Date.now(), undefined, concept.id)[0]
    ?? exercises.find(({ concepts }) => concepts.includes(concept.id)));
  const skills = topicSkills(training);
  const hardest = [...skills].filter(([, counts]) => counts.attempts >= 2 && counts.correct < counts.attempts)
    .sort(([, a], [, b]) => (b.attempts - b.correct) - (a.attempts - a.correct))[0]?.[0];

  useEffect(() => { content.current?.closest("dialog")?.scrollTo(0, 0); }, [section]);

  function openConcept(id: string) {
    const next = conceptById.get(id);
    if (!next) return;
    setSection("explain");
    setQuery(next.title);
    setFound([next]);
    setSearched(true);
  }

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setSearched(true);
    setFound(searchConcepts(query));
  }

  function start(session: Exercise[]) {
    setQueue(session);
    setIndex(0);
    setFinished(0);
  }

  function openExercise(exercise: Exercise) {
    setQueue((active) => active.length ? active : [exercise]);
    setIndex(0);
    setFinished(0);
  }

  function next(outcome: AttemptOutcome) {
    if (outcome.topicComplete && item) onReturnToPath(item.topic, outcome.earned);
    else if (index + 1 < queue.length) setIndex(index + 1);
    else { setFinished(queue.length); setQueue([]); setIndex(0); }
  }

  const tutor = (
    <DialogSheet title={section === "library" ? "Библиотека WIND" : "Обучение с WIND"}
      label="Локальный учебный режим" onClose={onClose} covered={Boolean(item) || chatOpen}
      className={`dialog-sheet--knowledge${section === "catalog" ? " dialog-sheet--task-module" : ""}`}>
      <div className="knowledge-stack" ref={content}>
        <nav className="knowledge-modes" aria-label="Форматы обучения">
          {formats.filter(([id]) => !readingsOnly || id === "explain" || id === "library").map(([id, label]) => (
            <button type="button" key={id} aria-pressed={section === id} onClick={() => {
              if (id === section) return;
              setSection(id); start([]);
            }}>{label}</button>
          ))}
        </nav>
        {!readingsOnly && <label className="knowledge-field knowledge-level">Сложность обучения
          <select value={difficulty} onChange={(event) => onDifficulty(readDifficulty(Number(event.target.value)))}>
            {Object.entries(levels).map(([value, label]) => <option key={value} value={value}>{value} · {label}</option>)}
          </select>
        </label>}
        {section === "explain" && (
          <div className="knowledge-stack">
            <form className="knowledge-search" onSubmit={search}>
              <label className="knowledge-field">Вопрос о финансах<input value={query} onChange={(event) => setQuery(event.target.value)}
                placeholder="Например, как инфляция влияет на накопления?" maxLength={260} /></label>
              <button className="icon-button" type="submit" aria-label="Найти объяснение" disabled={!query.trim()}><Search size={20} /></button>
            </form>
            {concept && conceptPractice && <ConceptReading concept={concept} onConcept={openConcept}
              onPractice={readingsOnly ? undefined : () => openExercise(conceptPractice)} showWind={showWind} />}
            {additional.length > 0 && <div className="knowledge-actions">{additional.map(({ id, title }) => (
              <button type="button" key={id} onClick={() => openConcept(id)}>{title}</button>
            ))}</div>}
            {!concept && searched && <p role="status" className="knowledge-note">В базе нет подтвержденного ответа. Попробуй назвать понятие или выбрать раздел.</p>}
            {!concept && !searched && <div className="knowledge-actions">{["budget", "inflation", "anchor", "stock", "phishing"].map((id) => (
              <button type="button" key={id} onClick={() => openConcept(id)}>{conceptById.get(id)?.title}</button>
            ))}</div>}
          </div>
        )}
        {section === "situation" && <Situation onConcept={openConcept} />}
        {section === "discussion" && <Discussion />}
        {section === "library" && <KnowledgeLibrary showWind={showWind} sourceFilter={entry.sources} initialTopic={topic || undefined}
          onConcept={openConcept} onTopic={readingsOnly ? undefined : (value) => { setTopic(value); setSection("catalog"); }} />}
        {section === "catalog" && (
          <div className="knowledge-stack">
            <label className="knowledge-field">Направление<select value={topic} onChange={(event) => setTopic(event.target.value as CurriculumTopic | "")}>
              <option value="">Все темы</option>
              {Object.entries(topicNames).map(([id, title]) => <option key={id} value={id}>{title}</option>)}
            </select></label>
            <ProgramList key={topic} items={topic ? exercisesByTopic[topic] : exercises} progress={progress}
              preferredLevel={difficulty} recommendedId={recommendation} motionReduced={motionReduced} onChoose={openExercise} />
          </div>
        )}
        {showSession && (
          <div className="knowledge-stack">
            {finished > 0 && <p role="status" className="knowledge-note">Тренировка завершена. Пройдено заданий {finished}.</p>}
            {hardest && section === "learn" && <div className="knowledge-note"><Wind size={18} aria-hidden="true" />
              Можно закрепить тему «{topicNames[hardest]}» на новом примере.
              {topic !== hardest && <button className="knowledge-link-button" type="button" onClick={() => setTopic(hardest)}>Открыть тренировку по теме</button>}
            </div>}
            {topic && <div className="knowledge-actions"><span>{topicNames[topic]}</span>
              <button type="button" onClick={() => setTopic("")}>Все темы</button>
            </div>}
            {suggestions.length ? (
              section === "quiz" ? (
                <div className="knowledge-recommendation">
                  <h3>Короткая проверка</h3>
                  <p>Заданий {Math.min(3, suggestions.length)}</p>
                  <button className="primary-button" type="button" onClick={() => start(suggestions.slice(0, 3))}>Начать проверку</button>
                </div>
              ) : (
                <PracticeRecommendation exercise={suggestions[0]} progress={progress} motionReduced={motionReduced}
                  actionLabel={section === "review" ? "Начать повторение" : "Начать урок"}
                  onChoose={() => start(suggestions.slice(0, section === "learn" ? 1 : 3))} />
              )
            ) : <p className="knowledge-note">{section === "review" ? "Пока нет заданий, для которых наступил срок повторения."
              : "На выбранном уровне новые задания закончились. Можно изменить сложность или открыть весь каталог."}</p>}
          </div>
        )}
        {section === "catalog" && !item && (!topic || topic === "investing") && (
          <>
            <details className="knowledge-preview"><summary>Виртуальный рынок</summary><MarketLab /></details>
            <details className="knowledge-preview"><summary>Учебная биржа</summary><ExchangeLab /></details>
          </>
        )}
      </div>
    </DialogSheet>
  );

  return (
    <>
      {tutor}
      {item && (
        <TaskScreen title={item.title} label={queue.length > 1 ? `Задание ${index + 1} из ${queue.length}` : "Учебное задание"}
          xp={getLearningSummary(progress).xp} onBack={() => start([])} covered={chatOpen}>
          {intro && <div className="knowledge-note task-session-intro"><BookOpen size={18} aria-hidden="true" />
            <div><p>{intro.summary}</p><p>{intro.example}</p></div>
          </div>}
          <PracticeExercise key={item.id} exercise={item} initialDraft={progress.drafts[item.id]} onDraft={onDraft} onAttempt={onAttempt}
            showWind={showWind} motionReduced={motionReduced} onNext={next}
            onChat={() => onChat({ type: "lesson", title: item.title, topic: item.topic, conceptId: item.concepts[0] })}
            nextLabel={index + 1 < queue.length ? "Следующее задание" : section === "catalog" ? "К списку заданий" : "Завершить тренировку"} />
        </TaskScreen>
      )}
    </>
  );
}
