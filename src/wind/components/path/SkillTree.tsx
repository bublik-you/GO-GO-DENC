import { Check } from "lucide-react";
import { topicDetails } from "../../data/learningPath";
import { getTopicProgress, type LearningProgress, type TopicId } from "../../data/lessons";
import { blocksFor, pathOf } from "../../data/adaptivePath";

const branches: TopicId[] = ["investing", "taxes", "credit", "security", "budget", "savings", "banking", "habits"];

export function SkillTree({ progress, onChoose }: { progress: LearningProgress; onChoose: (topic: TopicId) => void }) {
  const path = pathOf(progress);
  const completed = new Set(path.history.map(({ id }) => id));
  const blocks = blocksFor(path).filter((block) => completed.has(block.id));
  return (
    <section className="skill-tree" aria-labelledby="skill-title">
      <div className="skill-tree-header"><h2 id="skill-title">Мой путь</h2><p>Дерево финансовых навыков</p></div>
      <div className="skill-tree-canopy">
        <svg viewBox="0 0 540 325" preserveAspectRatio="none" aria-hidden="true">
          <defs>
            <linearGradient id="tree-bark" x2="1" y2="0"><stop stopColor="#375b39" /><stop offset=".54" stopColor="#759453" /><stop offset="1" stopColor="#284835" /></linearGradient>
          </defs>
          <path fill="url(#tree-bark)" d="M253 320c24-35 8-63 7-92-6-27-15-50-47-67L89 76l20-13 104 70c30 17 42 21 53 21-1-56-20-94-16-142l15-3 15 98c5 20 9 31 16 37l27-64 71-55 13 12-65 62-30 70c61-6 97-25 178-54l7 16-113 70c-31 16-55 32-74 55-4 23-10 48 10 69z" />
          <g className="skill-branches" fill="none" strokeLinecap="round">
            <path d="M277 320q21-70 3-143T270 35M281 203Q216 192 188 140T80 52M287 202q52-62 87-87t97-43M288 229q-98 9-163-33t-55-41M292 216q108-12 169-53M279 271q-81-13-98-28t-69-7m178 22q72-10 117-37" />
          </g>
          <g fill="#a2c062" opacity=".58">
            <path d="M70 52Q37 55 38 24q32-4 32 28Zm72 55q-52-2-42-34 34 4 42 34Zm77 7q-24-11-18-39 25 15 18 39ZM267 49q-30-13-24-39 32 11 24 39Zm42 39q6-38 35-39-5 34-35 39Zm96 4q8-30 32-36 3 35-32 36Zm62-16q0-36 31-37 1 32-31 37ZM46 171q-33-4-37-29 34-12 37 29Zm462-12q12-23 32-22-3 28-32 22ZM97 207q-27 4-41-22 26-11 41 22Zm342 31q31-31 55-13-9 24-55 13Z" />
          </g>
        </svg>
        <div className="skill-tree-grid">
          {branches.map((topic) => {
            const { icon: Icon, short } = topicDetails[topic];
            const { finished, status } = getTopicProgress(topic, progress);
            const passed = blocks.filter((block) => block.topic === topic && block.id !== "start").length;
            const earned = completed.has(topic) || status === "complete";
            const label = passed ? "Блоков " + passed : "Заданий " + finished;
            return (
              <button type="button" className="skill-point" key={topic} data-earned={earned || undefined} onClick={() => onChoose(topic)}
                aria-label={short + ", " + label.toLocaleLowerCase("ru")}>
                <Icon size={20} aria-hidden="true" />
                <span>{short}<small>{label}</small></span>
                {earned && <Check size={14} aria-hidden="true" />}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
