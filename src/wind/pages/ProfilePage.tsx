import { Medal, Trophy, UserRound } from "lucide-react";
import { SettingsPanel, type SettingsProps } from "../components/SettingsPanel";
import { completedLessonCount, habitsExercise, lessonCount } from "../data/lessons";
import { profile } from "../data/profile";

export function ProfilePage({ complete, settings }: { complete: boolean; settings: SettingsProps }) {
  const xp = profile.xp + (complete ? habitsExercise.reward : 0);
  const achievements = profile.achievements.filter(({ id }) => id === "first" || complete);
  const finished = completedLessonCount(complete);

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
          <p>Уровень {profile.level}</p>
        </div>
        <div className="profile-xp">{xp} <span>XP</span></div>
      </section>
      <div className="profile-layout">
        <div className="profile-stats">
          <section className="content-card">
            <h2>Прогресс обучения</h2>
            <div className="profile-progress">
              <span>Пройдено тем <strong>{finished} из {lessonCount}</strong></span>
              <progress value={finished} max={lessonCount} aria-label="Пройдено тем" />
              <span>До уровня {profile.level + 1} <strong>{xp} / {profile.nextLevelXp} XP</strong></span>
              <progress value={xp} max={profile.nextLevelXp} aria-label="Очки до следующего уровня" />
            </div>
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
