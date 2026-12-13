import { BookOpen, Medal, Trophy, UserRound } from "lucide-react";
import { exerciseById, topicNames } from "../../wind-knowledge/catalog";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { topicSkills } from "../../wind-knowledge/training";
import { SettingsPanel, type SettingsProps } from "../components/SettingsPanel";
import { SkillTree } from "../components/path/SkillTree";
import { getLearningSummary, type LearningProgress } from "../data/lessons";
import { blocksFor, pathOf } from "../data/adaptivePath";
import { goals } from "../data/budget";
import { getLearningLevel } from "../data/profile";
import { formatRubles } from "../data/transactions";

const formatDate = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium" });

export function ProfilePage({ progress, settings, demoBudget, onStudy, onBudget }: {
  progress: LearningProgress; settings: SettingsProps; demoBudget: boolean;
  onStudy: (entry?: StudyEntry) => void; onBudget: () => void;
}) {
  const { xp, achievements } = getLearningSummary(progress);
  const { level, next, value, range } = getLearningLevel(xp);
  const skills = [...topicSkills(progress.training)];
  const attempts = progress.training.history.slice(-6).reverse();
  const path = pathOf(progress);
  const pathTitles = new Map(blocksFor(path).map(({ id, title }) => [id, title]));
  const blocks = path.history.slice(-8).reverse();

  return (
    <div className="app-page profile-page">
      <div className="page-heading">
        <h1>Профиль</h1>
      </div>
      <section className="profile-banner" aria-labelledby="profile-name">
        <span className="profile-avatar"><UserRound size={42} strokeWidth={2.2} aria-hidden="true" /></span>
        <div className="profile-identity">
          <h2 id="profile-name">Мой профиль</h2>
          <p>Уровень {level}</p>
        </div>
        <div className="profile-xp">{xp} <span>XP</span></div>
      </section>
      <div className="profile-layout">
        <div className="profile-stats">
          <section className="content-card">
            <h2>Прогресс обучения</h2>
            <div className="profile-progress">
              <span>До уровня {level + 1} <strong>{next - xp} XP</strong></span>
              <progress value={value} max={range} aria-label="Очки до следующего уровня" />
            </div>
          </section>
          <SkillTree progress={progress} onChoose={(topic) => onStudy({ section: "catalog", topic })} />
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
            {blocks.length > 0 && <details className="knowledge-preview"><summary>История финансового пути</summary>
              <ol className="practice-history">{blocks.map((run, index) => (
                <li key={run.id + ":" + run.at + ":" + index}><strong>{pathTitles.get(run.id)}</strong>
                  <span>{run.answers.filter(Boolean).length} из {run.answers.length} верно · {run.earned} XP</span>
                  <span>Повторение {formatDate.format(run.reviewAt)}</span></li>
              ))}</ol>
            </details>}
          </section>
          <section className="content-card">
            <h2>Достижения</h2>
            {achievements.length ? <ul className="achievement-list">
              {achievements.map(({ id, title, description }) => {
                const Icon = id === "first" ? Trophy : Medal;
                return <li key={id}><span><Icon size={23} aria-hidden="true" /></span><div><strong>{title}</strong><p>{description}</p></div></li>;
              })}
            </ul> : <p className="finance-muted">Здесь появятся награды за пройденные задания.</p>}
          </section>
          {demoBudget && <section className="content-card">
            <h2>Учебные цели</h2>
            <ul className="goal-list">{goals.map(({ id, name, saved, target }) => (
              <li key={id}><strong>{name}</strong><progress value={saved} max={target} aria-label={name} /><span>{formatRubles(saved)} из {formatRubles(target)}</span></li>
            ))}</ul>
            <button type="button" className="knowledge-link-button" onClick={onBudget}>Открыть бюджет</button>
          </section>}
        </div>
        <section className="content-card profile-settings">
          <h2>Настройки</h2>
          <SettingsPanel {...settings} />
        </section>
      </div>
    </div>
  );
}
