import { Mic, MicOff, Volume2, VolumeX } from "lucide-react";
import type { VoiceState } from "../voice/VoiceSession";

const labels: Record<VoiceState, string> = {
  connecting: "Подключаюсь", listening: "Слушаю", thinking: "Думаю", speaking: "Говорю",
};

export function VoiceControls({ configured, accessReady, checking, state, muted, silent, volume, error, onStart, onStop, onMute, onSilent, onVolume }: {
  configured: boolean; accessReady: boolean; checking: boolean; state?: VoiceState; muted: boolean; silent: boolean; volume: number; error: string;
  onStart: () => void; onStop: () => void; onMute: () => void; onSilent: () => void; onVolume: (volume: number) => void;
}) {
  return (
    <section className="wind-voice" aria-label="Голосовой разговор">
      {configured && <p className="wind-voice-note">Голос синтезирует ИИ. Во время разговора реплики отправляются для расшифровки. Приложение не сохраняет аудиозаписи. Не называй пароли, номера карт и коды.</p>}
      <p className="wind-voice-status" role="status" data-active={Boolean(state && !muted && state !== "connecting")}>
        {error || (checking ? "Проверяю подключение к голосовому сервису…" : !configured ? "Голосовой помощник будет доступен после подключения ИИ-сервиса."
          : state ? muted && state === "listening" ? "Микрофон выключен" : labels[state] : "Можно начать голосовой разговор.")}
        {state && state !== "connecting" && <small>{muted ? "Микрофон выключен" : "Микрофон активен"}</small>}
      </p>
      <div className="wind-voice-actions">
        {state ? (
          <>
            <button type="button" className="wind-voice-stop" onClick={onStop}>Завершить разговор</button>
            <button type="button" className="icon-button" aria-label="Отключить микрофон" aria-pressed={muted} onClick={onMute}>
              {muted ? <MicOff size={18} /> : <Mic size={18} />}
            </button>
          </>
        ) : <button type="button" className="primary-button" disabled={!configured || !accessReady} onClick={onStart}>
          <Mic size={17} /> Начать разговор
        </button>}
        {configured && <>
          <button type="button" className="icon-button" aria-label="Отключить звуковой ответ" aria-pressed={silent} onClick={onSilent}>
            {silent ? <VolumeX size={19} /> : <Volume2 size={19} />}
          </button>
          <label className="wind-volume">Громкость
            <input type="range" min={0} max={1} step={.05} value={volume} onChange={(event) => onVolume(Number(event.target.value))} />
          </label>
        </>}
      </div>
    </section>
  );
}
