import { controlModes, getControlMode, type ControlMode } from "../data/wind";
import { WindCharacter } from "./WindCharacter";

export function ControlModeSelector({ mode, onChoose, detailed = false }: {
  mode: ControlMode;
  onChoose: (mode: ControlMode) => void;
  detailed?: boolean;
}) {
  const current = getControlMode(mode);
  return (
    <div className={detailed ? "control-mode-details" : "control-mode-quick"}>
      <div className={detailed ? "control-mode-options" : "emotion-selector"}
        role="group" aria-label="Режим контроля расходов">
        {controlModes.map(({ id, emoji, label, face, description, color }) => (
          <button key={id} type="button" aria-label={label} aria-pressed={mode === id} title={detailed ? undefined : label}
            onClick={() => onChoose(id)}>
            {detailed ? (
              <>
                <WindCharacter emotion={face} animated={false} />
                <strong><span className="control-mode-dot" style={{ backgroundColor: color }} />{label}</strong>
                <span>{description}</span>
              </>
            ) : <span aria-hidden="true">{emoji}</span>}
          </button>
        ))}
      </div>
      {detailed && (
        <div className="control-mode-example" aria-live="polite" aria-atomic="true">
          <span>Пример реакции</span>
          <p key={mode}>{current.preview}</p>
        </div>
      )}
    </div>
  );
}
