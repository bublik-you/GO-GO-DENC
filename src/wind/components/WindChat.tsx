import { useEffect, useRef, useState, type FormEvent } from "react";
import { Send, Wind } from "lucide-react";
import { getChatReply, windMessages, type WindPreferences } from "../data/wind";
import { DialogSheet } from "./DialogSheet";

type Message = { from: "user" | "wind"; text: string };

export function WindChat({ preferences, onClose }: { preferences: WindPreferences; onClose: () => void }) {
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
    setMessages((previous) => [
      ...previous,
      { from: "user", text: trimmed },
      { from: "wind", text: getChatReply(trimmed, preferences, (previous.length - 1) / 2) },
    ]);
    setDraft("");
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    send(draft);
  }

  return (
    <DialogSheet title="Чат с WIND" label="Демонстрационный режим" onClose={onClose}>
      <div ref={conversation} className="chat-log" role="log" aria-label="Сообщения">
        {messages.map(({ from, text }, index) => (
          <div className={`chat-message chat-message--${from}`} key={index}>
            {from === "wind" && <span className="chat-avatar"><Wind size={18} aria-hidden="true" /></span>}
            <p><span className="visually-hidden">{from === "wind" ? "WIND. " : "Ты. "}</span>{text}</p>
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
