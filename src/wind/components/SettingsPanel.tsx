import { useId } from "react";
import { Settings2, Wind } from "lucide-react";
import { windSettings, type ControlMode, type WindPreference, type WindPreferences } from "../data/wind";
import { ControlModeSelector } from "./ControlModeSelector";

function SettingsToggle({ label, description, checked, disabled, onChange }: {
  label: string;
  description?: string;
  checked: boolean;
  disabled?: boolean;
  onChange: (checked: boolean) => void;
}) {
  const id = useId();
  return (
    <label className="settings-toggle" data-disabled={disabled || undefined}>
      <span className="toggle-copy">
        <strong id={`${id}-label`}>{label}</strong>
        {description && <span id={`${id}-hint`}>{description}</span>}
      </span>
      <input className="visually-hidden toggle-input" type="checkbox" role="switch"
        aria-labelledby={`${id}-label`} aria-describedby={description ? `${id}-hint` : undefined}
        checked={checked} disabled={disabled} onChange={(event) => onChange(event.target.checked)} />
      <span className="toggle-control" aria-hidden="true" />
    </label>
  );
}

export type SettingsProps = {
  preferences: WindPreferences;
  reduceMotion: boolean;
  mode: ControlMode;
  onMode: (mode: ControlMode) => void;
  onPreference: (setting: WindPreference, checked: boolean) => void;
  onReduceMotion: (checked: boolean) => void;
};

export function SettingsPanel({ preferences, reduceMotion, mode, onMode, onPreference, onReduceMotion }: SettingsProps) {
  return (
    <div className="settings-panel">
      <section className="settings-group">
        <h3><Settings2 size={19} aria-hidden="true" /> Приложение</h3>
        <SettingsToggle label="Уменьшить анимацию" description="Сокращать движение и переходы."
          checked={reduceMotion} onChange={onReduceMotion} />
      </section>
      <section className="settings-group">
        <h3><Wind size={20} aria-hidden="true" /> Режим контроля расходов</h3>
        <ControlModeSelector mode={mode} onChoose={onMode} detailed />
      </section>
      <section className="settings-group">
        <h3><Wind size={20} aria-hidden="true" /> Настройки WIND</h3>
        {windSettings.map(({ id, label, description }) => (
          <SettingsToggle key={id} label={label} description={description} checked={preferences[id]}
            disabled={preferences.assistantOff} onChange={(checked) => onPreference(id, checked)} />
        ))}
        <SettingsToggle label="Полностью отключить помощника" checked={preferences.assistantOff}
          onChange={(checked) => onPreference("assistantOff", checked)} />
      </section>
    </div>
  );
}
