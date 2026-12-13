import { useId } from "react";
import { Bell, BookOpen, Settings2, ShieldCheck, SlidersHorizontal, Wind } from "lucide-react";
import { levels, readDifficulty } from "../../wind-knowledge/catalog";
import type { CurriculumTopic, Difficulty } from "../../wind-knowledge/types";
import type { ChristmasMode } from "../../seasonal/Christmas";
import { directionIds } from "../data/adaptiveContent";
import { readPathTopic } from "../data/adaptivePath";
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
  christmasMode: ChristmasMode;
  onChristmasMode: (mode: ChristmasMode) => void;
  learningGoal?: CurriculumTopic;
  onLearningGoal: (topic: CurriculumTopic | undefined) => void;
  useBudgetForLearning: boolean;
  onUseBudgetForLearning: (checked: boolean) => void;
  lessonAI: boolean;
  onLessonAI: (enabled: boolean) => void;
  lessonCode: string;
  onLessonCode: (code: string) => void;
};

const notificationIds = new Set<WindPreference>(["budgetAlerts", "learningReminders", "initiativeMessages"]);
const financialGoals: Record<CurriculumTopic, string> = {
  budget: "Планировать обязательные расходы", habits: "Реже покупать спонтанно",
  savings: "Накопить на цель или создать резерв", security: "Защитить деньги и данные",
  banking: "Сравнивать условия банков", credit: "Разобраться с платежами по долгу",
  investing: "Понять риски инвестиций", taxes: "Разобраться с налогами на доходы",
};

export function SettingsPanel({ preferences, reduceMotion, mode, onMode, onPreference, onReduceMotion, difficulty, onDifficulty,
  christmasMode, onChristmasMode, learningGoal, onLearningGoal, useBudgetForLearning, onUseBudgetForLearning,
  lessonAI, onLessonAI, lessonCode, onLessonCode }: SettingsProps) {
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
        <label className="knowledge-field">Новогоднее оформление
          <select value={christmasMode} onChange={(event) => onChristmasMode(event.target.value as ChristmasMode)}>
            <option value="auto">По сезону</option>
            <option value="on">Включено</option>
            <option value="off">Выключено</option>
          </select>
        </label>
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
        <label className="knowledge-field">Финансовая цель
          <select value={learningGoal ?? ""} onChange={(event) => onLearningGoal(readPathTopic(event.target.value))}>
            <option value="">Общий маршрут</option>
            {directionIds.map((id) => <option key={id} value={id}>{financialGoals[id]}</option>)}
          </select>
        </label>
        <SettingsToggle label="Учитывать мои расходы в обучении"
          description="WIND использует категории текущего месяца в этом браузере."
          checked={useBudgetForLearning} disabled={preferences.assistantOff} onChange={onUseBudgetForLearning} />
        <details className="knowledge-preview">
          <summary>ИИ для новых заданий</summary>
          <SettingsToggle label="Разрешить ИИ подбирать варианты упражнений"
            description="Подключённый сервис получит только названия учебных понятий и уровень сложности."
            checked={lessonAI} disabled={preferences.assistantOff} onChange={onLessonAI} />
          {lessonAI && !preferences.assistantOff && <label className="knowledge-field">Код доступа к сервису WIND
            <input type="password" autoComplete="off" maxLength={128} value={lessonCode} onChange={(event) => onLessonCode(event.target.value)} />
          </label>}
        </details>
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
