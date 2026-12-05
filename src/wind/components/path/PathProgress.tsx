import { Sparkles } from "lucide-react";
import { getLearningLevel } from "../../data/profile";

export function PathProgress({ xp, completedTopics, totalTopics }: { xp: number; completedTopics: number; totalTopics: number }) {
  const { level, value, range, next } = getLearningLevel(xp);
  return (
    <section className="path-progress" aria-label="Прогресс обучения">
      <div className="path-xp">
        <span className="path-xp-icon"><Sparkles size={21} aria-hidden="true" /></span>
        <div><span>Общий опыт</span><strong>{xp} XP</strong></div>
      </div>
      <div className="path-level">
        <div><span>Уровень</span><strong>{level}</strong></div>
        <div className="path-level-track">
          <progress value={value} max={range} aria-label="Опыт до следующего уровня" aria-valuetext={`${xp} из ${next} XP`} />
          <small>{completedTopics} из {totalTopics} тем</small>
        </div>
      </div>
    </section>
  );
}
