import { BookOpen, Medal, Trophy, UserRound } from "lucide-react";
import { exerciseById, topicNames } from "../../wind-knowledge/catalog";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { topicSkills } from "../../wind-knowledge/training";
import { SettingsPanel, type SettingsProps } from "../components/SettingsPanel";
import { getLearningSummary, topicCount, type LearningProgress } from "../data/lessons";
import { profile } from "../data/profile";

const formatDate = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" });

export function ProfilePage({ progress, settings, onStudy }: {
  progress: LearningProgress; settings: SettingsProps; onStudy: (entry?: StudyEntry) => void;
}) {
  const { xp, completedTopics, achievements } = getLearningSummary(progress);
  const levelsEarned = xp < profile.nextLevelXp ? 0 : 1 + Math.floor((xp - profile.nextLevelXp) / 200);
  const level = profile.level + levelsEarned;
  const nextLevelXp = profile.nextLevelXp + levelsEarned * 200;
  const skills = [...topicSkills(progress.training)];
  const attempts = progress.training.history.slice(-6).reverse();

  return (
    <div className="app-page profile-page">
      <div className="page-heading">
        <h1>Профиль</h1>
        <span className="demo-label">Демо-профиль</span>
      </div>
      <section className="profile-banner" aria-label="Демонстрационный пользователь">
        <span className="profile-avatar"><UserRound size={42} strokeWidth={2.2} aria-hidden="true" /></span>
        <div className="profile-identity">
          <h2>{profile.name}</h2>
          <p>Уровень {level}</p>
        </div>
        <div className="profile-xp">{xp} <span>XP</span></div>
      </section>
      <div className="profile-layout">
        <div className="profile-stats">
          <section className="content-card">
            <h2>Прогресс обучения</h2>
            <div className="profile-progress">
              <span>Пройдено тем <strong>{completedTopics} из {topicCount}</strong></span>
              <progress value={completedTopics} max={topicCount} aria-label="Пройдено тем" />
              <span>До уровня {level + 1} <strong>{xp} / {nextLevelXp} XP</strong></span>
              <progress value={xp} max={nextLevelXp} aria-label="Очки до следующего уровня" />
            </div>
          </section>
          <section className="content-card profile-training">
            <h2>Учебная практика</h2>
            <button className="primary-button" type="button" onClick={() => onStudy()}>
              <BookOpen size={18} aria-hidden="true" /> Обучение с WIND
            </button>
            {skills.length > 0 && <ul className="practice-history" aria-label="Навыки по темам">
              {skills.map(([topic, skill]) => (
                <li key={topic}><strong>{topicNames[topic]}</strong>
                  <span>Решено {skill.mastered} из {skill.practiced} начатых · Попыток {skill.attempts}</span>
                  <span>Последняя практика {formatDate.format(skill.lastAt)}</span></li>
              ))}
            </ul>}
            {attempts.length > 0 && <details className="knowledge-preview"><summary>Последние попытки</summary>
              <ol className="practice-history">{attempts.map(({ id, correct, at }, index) => (
                <li key={`${id}:${at}:${index}`}><strong>{exerciseById.get(id)?.title}</strong>
                  <span>{correct ? "Верный ответ" : "Ответ на доработку"} · {formatDate.format(at)}</span></li>
              ))}</ol>
            </details>}
          </section>
          <section className="content-card">
            <h2>Достижения</h2>
            <ul className="achievement-list">
              {achievements.map(({ id, title, description }) => {
                const Icon = id === "first" ? Trophy : Medal;
                return <li key={id}><span><Icon size={23} aria-hidden="true" /></span><div><strong>{title}</strong><p>{description}</p></div></li>;
              })}
            </ul>
          </section>
        </div>
        <section className="content-card profile-settings">
          <h2>Настройки</h2>
          <SettingsPanel {...settings} />
        </section>
      </div>
      <p className="profile-tagline">Хватит спускать. Начни управлять.</p>
    </div>
  );
}
