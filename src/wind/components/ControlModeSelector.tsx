import { controlModes, getControlMode, type ControlMode } from "../data/wind";
import { WindCharacter } from "./WindCharacter";

export function ControlModeSelector({ mode, onChoose }: {
  mode: ControlMode;
  onChoose: (mode: ControlMode) => void;
}) {
  const current = getControlMode(mode);
  return (
    <div className="control-mode-details">
      <div className="control-mode-options" role="group" aria-label="Режим контроля расходов">
        {controlModes.map(({ id, label, face, description, color }) => (
          <button key={id} type="button" aria-label={label} aria-pressed={mode === id}
            onClick={() => onChoose(id)}>
            <WindCharacter emotion={face} animated={false} />
            <strong><span className="control-mode-dot" style={{ backgroundColor: color }} />{label}</strong>
            <span>{description}</span>
          </button>
        ))}
      </div>
      <div className="control-mode-example" aria-live="polite" aria-atomic="true">
        <span>Пример реакции</span>
        <p key={mode}>{current.preview}</p>
      </div>
    </div>
  );
}
