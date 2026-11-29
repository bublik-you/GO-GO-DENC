import { moods, type Mood } from "../data/wind";

export function EmotionSelector({ mood, onChoose }: { mood: Mood; onChoose: (mood: Mood) => void }) {
  return (
    <div className="emotion-selector" role="group" aria-label="Характер WIND">
      {moods.map(({ id, emoji, label }) => (
        <button key={id} type="button" aria-label={label} aria-pressed={mood === id} title={label}
          onClick={() => onChoose(id)}>
          <span aria-hidden="true">{emoji}</span>
        </button>
      ))}
    </div>
  );
}
