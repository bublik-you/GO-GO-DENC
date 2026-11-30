import { useEffect, useRef, useState, type FormEvent } from "react";
import { Send, Wind } from "lucide-react";
import { getChatReply, windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { searchConcepts } from "../../wind-knowledge/search";
import { Sources } from "../../wind-knowledge/components/Sources";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import type { Concept } from "../../wind-knowledge/types";
import { DialogSheet } from "./DialogSheet";

type Message = { from: "user" | "wind"; text: string; concept?: Concept };

export function WindChat({ preferences, mode, onStudy, onClose }: {
  preferences: WindPreferences; mode: ControlMode; onStudy: (entry?: StudyEntry) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([{ from: "wind", text: windMessages.chatWelcome }]);
  const conversation = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const log = conversation.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [messages]);

  function send(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    const shortcut = /^(что было сегодня|какое задание пройти)|^(сводк|отч[её]т)/i.test(trimmed);
    const concept = shortcut ? undefined : searchConcepts(trimmed, 1)[0];
    const explanation = concept && `${concept.summary} ${mode === "maximum" ? concept.detail + " " + concept.mistake
      : mode === "demanding" ? concept.use : concept.example}`;
    setMessages((previous) => [
      ...previous,
      { from: "user", text: trimmed },
      { from: "wind", concept, text: explanation ?? (shortcut
        ? getChatReply(trimmed, preferences, (previous.length - 1) / 2)
        : "В учебной базе пока нет подтвержденного ответа. Можно задать вопрос о конкретном финансовом понятии.") },
    ]);
    setDraft("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(draft);
  }

  return (
    <DialogSheet title="Чат с WIND" label="Демонстрационный режим" onClose={onClose}>
      <button className="knowledge-link-button" type="button" onClick={() => onStudy()}>Обучение с WIND</button>
      <div ref={conversation} className="chat-log" role="log" aria-label="Сообщения">
        {messages.map(({ from, text, concept }, index) => (
          <div className={`chat-message chat-message--${from}`} key={index}>
            {from === "wind" && <span className="chat-avatar"><Wind size={18} aria-hidden="true" /></span>}
            <div className="chat-message-content">
              <p><span className="visually-hidden">{from === "wind" ? "WIND. " : "Ты. "}</span>{text}</p>
              {concept && <><button className="knowledge-link-button" type="button" onClick={() => onStudy({ concept: concept.id })}>Разобрать тему</button>
                <Sources ids={concept.sources} /></>}
            </div>
          </div>
        ))}
      </div>
      {messages.length === 1 && (preferences.dailyReports || preferences.offerTasks) && (
        <div className="chat-prompts">
          {preferences.dailyReports && (
            <button type="button" onClick={() => send(windMessages.dailyPrompt)}>{windMessages.dailyPrompt}</button>
          )}
          {preferences.offerTasks && (
            <button type="button" onClick={() => send(windMessages.taskPrompt)}>{windMessages.taskPrompt}</button>
          )}
        </div>
      )}
      <form className="chat-form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="wind-message">Сообщение WIND</label>
        <input id="wind-message" value={draft} onChange={(event) => setDraft(event.target.value)}
          autoComplete="off" maxLength={240} placeholder="Напиши сообщение" />
        <button type="submit" className="icon-button chat-send" aria-label="Отправить сообщение" disabled={!draft.trim()}>
          <Send size={19} />
        </button>
      </form>
    </DialogSheet>
  );
}
