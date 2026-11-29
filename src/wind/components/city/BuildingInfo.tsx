import { Check, LockKeyhole, Trophy } from "lucide-react";
import type { CityLocation } from "../../data/city";
import { getLearningSummary, getTopicProgress, topics, type LearningProgress, type Lesson } from "../../data/lessons";

function ExchangePreview() {
  return (
    <section className="exchange-preview" aria-label="Демонстрационный график биржи">
      <strong>Демо-график цены</strong>
      <svg viewBox="0 0 320 104" role="img" aria-label="Цена вымышленной акции поднимается и опускается">
        <path d="M5 25H315M5 53H315M5 81H315M56 6v90m52-90v90m52-90v90m52-90v90m52-90v90"
          stroke="#647c51" fill="none" />
        <path d="M8 86l40-17 26 7 39-28 37 12 49-39 37 22 30-16 45-14" fill="none"
          stroke="#c8ff00" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
      <p>Акция даёт долю в компании. Её цена может вырасти или упасть. Продажа по более низкой цене означает убыток.</p>
    </section>
  );
}

export function BuildingInfo({ location, progress, onStart }: {
  location: CityLocation;
  progress: LearningProgress;
  onStart: (lesson: Lesson) => void;
}) {
  const topic = location.topic && topics[location.topic];
  const learning = location.topic && getTopicProgress(location.topic, progress);
  const lessons: readonly Lesson[] = topic ? topic.lessons : [];
  const review = lessons.find((lesson) => lesson.exercise && progress.completed.includes(lesson.id));
  const lesson = learning ? learning.next ?? review : undefined;
  const reward = lessons.reduce((sum, item) => sum + item.reward, 0);
  const complete = Boolean(learning && learning.status === "complete");
  const Icon = location.icon;

  return (
    <div className="building-info">
      <div className="building-info-heading">
        <span className="building-info-icon" style={{ background: location.walls }}><Icon size={24} aria-hidden="true" /></span>
        <div>
          {topic && <h3>{topic.name}</h3>}
          <p>{location.description}</p>
        </div>
      </div>
      {learning && (
        <dl className="building-stats">
          <div><dt>Прогресс</dt><dd>{learning.total ? `${learning.finished} из ${learning.total}` : "0 уроков"}</dd></div>
          <div><dt>Задания</dt><dd>{learning.total}</dd></div>
          <div><dt>Награда</dt><dd>{reward ? `${reward} XP` : "—"}</dd></div>
        </dl>
      )}
      {location.id === "investing" && <ExchangePreview />}
      {location.id === "achievement" && (
        <ul className="city-achievements" aria-label="Полученные достижения">
          {getLearningSummary(progress).achievements.map(({ id, title, description }) => (
            <li key={id}><Trophy size={20} aria-hidden="true" /><div><strong>{title}</strong><p>{description}</p></div></li>
          ))}
        </ul>
      )}
      {complete && (
        <p className="building-status building-status--done"><Check size={19} aria-hidden="true" />
          {lesson ? "Тема пройдена" : "Демо-урок отмечен пройденным."}
        </p>
      )}
      {((learning && learning.status === "locked") || location.id === "bonus") && (
        <p className="building-status"><LockKeyhole size={18} aria-hidden="true" /> В разработке</p>
      )}
      {lesson && (
        <button type="button" className="primary-button" onClick={() => onStart(lesson)}>
          {progress.completed.includes(lesson.id) ? "Посмотреть решение" : "Начать урок"}
        </button>
      )}
    </div>
  );
}
