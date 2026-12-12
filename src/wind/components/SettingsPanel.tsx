import { useId } from "react";
import { Bell, BookOpen, Settings2, ShieldCheck, SlidersHorizontal, Wind } from "lucide-react";
import { levels, readDifficulty } from "../../wind-knowledge/catalog";
import type { Difficulty } from "../../wind-knowledge/types";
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
  difficulty: Difficulty;
  onDifficulty: (difficulty: Difficulty) => void;
};

const notificationIds = new Set<WindPreference>(["budgetAlerts", "learningReminders", "initiativeMessages"]);

export function SettingsPanel({ preferences, reduceMotion, mode, onMode, onPreference, onReduceMotion, difficulty, onDifficulty }: SettingsProps) {
  const renderToggle = ({ id, label, description }: (typeof windSettings)[number]) => (
    <SettingsToggle key={id} label={label} description={description} checked={preferences[id]}
      disabled={preferences.assistantOff} onChange={(checked) => onPreference(id, checked)} />
  );
  return (
    <div className="settings-panel">
      <section className="settings-group">
        <h3><Settings2 size={19} aria-hidden="true" /> Анимация</h3>
        <SettingsToggle label="Уменьшить анимацию" description="Сокращать движение и переходы."
          checked={reduceMotion} onChange={onReduceMotion} />
      </section>
      <section className="settings-group">
        <h3><SlidersHorizontal size={20} aria-hidden="true" /> Режим контроля расходов</h3>
        <ControlModeSelector mode={mode} onChoose={onMode} />
      </section>
      <section className="settings-group">
        <h3><BookOpen size={19} aria-hidden="true" /> Обучение</h3>
        <label className="knowledge-field">Сложность обучения
          <select value={difficulty} onChange={(event) => onDifficulty(readDifficulty(Number(event.target.value)))}>
            {Object.entries(levels).map(([id, label]) => <option value={id} key={id}>{id} · {label}</option>)}
          </select>
        </label>
      </section>
      <section className="settings-group">
        <h3><Wind size={20} aria-hidden="true" /> Настройки WIND</h3>
        {windSettings.filter(({ id }) => !notificationIds.has(id)).map(renderToggle)}
        <SettingsToggle label="Полностью отключить помощника" checked={preferences.assistantOff}
          onChange={(checked) => onPreference("assistantOff", checked)} />
      </section>
      <section className="settings-group">
        <h3><Bell size={19} aria-hidden="true" /> Уведомления</h3>
        {windSettings.filter(({ id }) => notificationIds.has(id)).map(renderToggle)}
      </section>
      <section className="settings-group settings-privacy">
        <h3><ShieldCheck size={19} aria-hidden="true" /> Конфиденциальность</h3>
        <p>Личные операции, прогресс и настройки сохраняются в этом браузере. Таблицы для анализа обрабатываются на устройстве.</p>
      </section>
    </div>
  );
}
