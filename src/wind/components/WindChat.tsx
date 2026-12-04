import { useEffect, useRef, useState, type FormEvent } from "react";
import { MessageCircle, Mic, Send } from "lucide-react";
import { conceptById } from "../../wind-knowledge/catalog";
import { Sources } from "../../wind-knowledge/components/Sources";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { contextGreeting, localWindReply, type WindChatContext } from "../behavior/localWind";
import { classifyWindMessage, cleanWindText, windTextLimit, type WindIntent } from "../behavior/windConversation.mjs";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { conversationPose } from "../data/windReactions";
import { VoiceSession, type VoiceState } from "../voice/VoiceSession";
import { callWind, connectWindApi, windErrorMessage, type VoiceReply, type WindApi, type WindReply } from "../voice/windApi";
import { DialogSheet } from "./DialogSheet";
import { VoiceControls } from "./VoiceControls";
import { WindCharacter } from "./WindCharacter";

type Message = { from: "user" | "wind"; text: string; conceptIds?: string[] };

export function WindChat({ preferences, mode, context, openVoice, onStudy, onClose }: {
  preferences: WindPreferences; mode: ControlMode; context?: WindChatContext; openVoice?: boolean;
  onStudy: (entry?: StudyEntry) => void; onClose: () => void;
}) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([{ from: "wind", text: contextGreeting(context) }]);
  const [tab, setTab] = useState<"text" | "voice">(openVoice && preferences.voiceEnabled ? "voice" : "text");
  const [api, setApi] = useState<WindApi>();
  const [apiReady, setApiReady] = useState(false);
  const [access, setAccess] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [shareTopic, setShareTopic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [voiceState, setVoiceState] = useState<VoiceState>();
  const [spokenIntent, setSpokenIntent] = useState<WindIntent>();
  const [muted, setMuted] = useState(false);
  const [silent, setSilent] = useState(false);
  const [volume, setVolume] = useState(.72);
  const conversation = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const avatar = useRef<SVGSVGElement>(null);
  const voice = useRef<VoiceSession | undefined>(undefined);
  const textRequest = useRef<AbortController | undefined>(undefined);
  const topic = useRef<string | undefined>(undefined);
  const turns = useRef(0);

  useEffect(() => {
    const abort = new AbortController();
    void connectWindApi(abort.signal).then((result) => {
      if (!abort.signal.aborted) setApi(result);
    }).catch(() => undefined).finally(() => { if (!abort.signal.aborted) setApiReady(true); });
    return () => {
      abort.abort();
      textRequest.current?.abort();
      voice.current?.stop();
      voice.current = undefined;
    };
  }, []);

  useEffect(() => {
    const log = conversation.current;
    const newest = log?.lastElementChild;
    if (log && newest) {
      const start = newest.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
      log.scrollTop = Math.min(start, log.scrollHeight - log.clientHeight);
    }
  }, [messages, loading]);

  useEffect(() => { if (tab === "text") input.current?.focus(); }, [tab]);

  function appendReply(reply: WindReply, transcript?: string) {
    topic.current = reply.conceptIds.find((id) => conceptById.has(id)) ?? topic.current;
    setMessages((previous) => [
      ...previous,
      ...(transcript ? [{ from: "user" as const, text: transcript }] : []),
      { from: "wind", text: reply.text, conceptIds: reply.conceptIds },
    ]);
  }

  async function send(question: string) {
    const text = cleanWindText(question);
    if (!text || textRequest.current) return;
    const turn = turns.current++;
    const answer = localWindReply(text, mode, preferences, turn, context, topic.current);
    const protectedMessage = answer.protected ? "Текст скрыт" : text;
    setMessages((previous) => [...previous, { from: "user", text: protectedMessage }]);
    setDraft("");
    setError("");
    if (!api?.text || !useAi || access.trim().length < 24 || !answer.remote) {
      appendReply(answer.reply);
      return;
    }
    const request = new AbortController();
    textRequest.current = request;
    setLoading(true);
    try {
      appendReply(await callWind<WindReply>(api, "/chat", access.trim(), {
        text, mode, turn, contextAllowed: shareTopic, context: shareTopic ? topic.current : undefined,
      }, AbortSignal.any([request.signal, AbortSignal.timeout(22_000)])));
    } catch (reason) {
      if (!request.signal.aborted) {
        setError(windErrorMessage(reason));
        appendReply(answer.reply);
      }
    } finally {
      textRequest.current = undefined;
      if (!request.signal.aborted) setLoading(false);
    }
  }

  function stopVoice(reason?: string) {
    voice.current?.stop();
    voice.current = undefined;
    setVoiceState(undefined);
    setMuted(false);
    if (reason) setError(reason);
  }

  function startVoice() {
    if (!api?.voice || voice.current || !preferences.voiceEnabled || access.trim().length < 24) return;
    setError("");
    const session = new VoiceSession({
      api, access: access.trim(), mode, volume, silent, contextAllowed: shareTopic,
      onState: (state) => setVoiceState(state),
      onReply: (reply: VoiceReply) => {
        setSpokenIntent(classifyWindMessage(reply.transcript, Boolean(topic.current)));
        appendReply(reply, reply.transcript);
        if (reply.speakFailed) setError("Звуковой ответ недоступен. Ответ остался в расшифровке.");
      },
      onLevel: (amplitude) => avatar.current?.style.setProperty("--wind-voice", amplitude.toFixed(3)),
      onFailure: (reason) => stopVoice(reason ? windErrorMessage(reason) : "Время голосовой сессии истекло. Можно начать новую."),
    });
    voice.current = session;
    void session.start().catch((reason) => {
      if (voice.current === session) stopVoice(windErrorMessage(reason));
    });
  }

  useEffect(() => {
    function hide() {
      if (!document.hidden || !voice.current) return;
      voice.current.stop();
      voice.current = undefined;
      setVoiceState(undefined);
      setMuted(false);
      setError("Разговор завершён, пока вкладка была неактивна.");
    }
    document.addEventListener("visibilitychange", hide);
    return () => document.removeEventListener("visibilitychange", hide);
  }, []);

  function changeTab(next: "text" | "voice") {
    if (next === "text") stopVoice();
    setError("");
    setTab(next);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  const pose = conversationPose(voiceState === "speaking" || voiceState === "thinking" || voiceState === "listening"
    ? voiceState : loading ? "thinking" : "idle", spokenIntent);

  return (
    <DialogSheet title="Чат с WIND" label={api?.text ? "Финансовый помощник" : "Демонстрационный режим"}
      className="dialog-sheet--wind-chat" onClose={onClose}>
      <div className="wind-chat-top">
        <div className="wind-chat-figure" aria-hidden="true"><WindCharacter {...pose} artRef={avatar} activity="engaged" /></div>
        <div className="wind-chat-modes" role="group" aria-label="Способ общения">
          <button type="button" aria-pressed={tab === "text"} onClick={() => changeTab("text")}><MessageCircle size={17} /> Текст</button>
          {preferences.voiceEnabled && <button type="button" aria-pressed={tab === "voice"} onClick={() => changeTab("voice")}><Mic size={17} /> Голос</button>}
        </div>
      </div>
      {api?.text && <details className="wind-chat-connection" open={tab === "voice"}>
        <summary>Подключение ИИ</summary>
        <label className="knowledge-field">Код доступа к сервису
          <input type="password" autoComplete="off" maxLength={128} value={access} disabled={Boolean(voiceState)}
            onChange={(event) => setAccess(event.target.value)} />
        </label>
        <label><input type="checkbox" checked={useAi} onChange={(event) => setUseAi(event.target.checked)} /> Отправлять новые финансовые вопросы в OpenAI</label>
        <label><input type="checkbox" checked={shareTopic} disabled={Boolean(voiceState)} onChange={(event) => setShareTopic(event.target.checked)} /> Передавать связанную учебную тему</label>
        <p>Операции, суммы бюджета и история профиля обрабатываются в браузере.</p>
      </details>}
      {tab === "voice" && <VoiceControls configured={Boolean(api?.voice)} accessReady={access.trim().length >= 24}
        checking={!apiReady} state={voiceState} muted={muted} silent={silent} volume={volume} error={error}
        onStart={startVoice} onStop={() => stopVoice()} onMute={() => {
          voice.current?.setMicMuted(!muted); setMuted(!muted);
        }} onSilent={() => { voice.current?.setSilent(!silent); setSilent(!silent); }}
        onVolume={(value) => { voice.current?.setVolume(value); setVolume(value); }} />}
      {tab === "text" && error && <p className="wind-chat-error" role="status">{error}</p>}
      <div ref={conversation} className="chat-log" role="log" tabIndex={0} aria-label={tab === "voice" ? "Расшифровка разговора" : "Сообщения"}>
        {messages.map(({ from, text, conceptIds }, index) => {
          const concepts = conceptIds?.flatMap((id) => { const concept = conceptById.get(id); return concept ? [concept] : []; }) ?? [];
          const ids = [...new Set(concepts.flatMap((concept) => concept.sources))];
          return (
            <div className={`chat-message chat-message--${from}`} key={index}>
              <div className="chat-message-content">
                <p><span className="visually-hidden">{from === "wind" ? "WIND. " : "Ты. "}</span>{text}</p>
                {concepts.length > 0 && <>
                  <button className="knowledge-link-button" type="button" onClick={() => onStudy({ concept: concepts[0].id })}>Разобрать тему</button>
                  <Sources ids={ids} />
                </>}
              </div>
            </div>
          );
        })}
        {loading && <p className="wind-chat-pending">WIND подбирает объяснение…</p>}
      </div>
      {messages.length === 1 && tab === "text" && (
        <div className="chat-prompts">
          {context?.type === "transaction" && <button type="button" onClick={() => void send("Разобрать операцию")}>Разобрать операцию</button>}
          {preferences.dailyReports && <button type="button" onClick={() => void send(windMessages.dailyPrompt)}>{windMessages.dailyPrompt}</button>}
          {preferences.offerTasks && <button type="button" onClick={() => void send(windMessages.taskPrompt)}>{windMessages.taskPrompt}</button>}
        </div>
      )}
      <form className="chat-form" onSubmit={submit}>
        <label className="visually-hidden" htmlFor="wind-message">Сообщение WIND</label>
        <input ref={input} id="wind-message" value={draft} onChange={(event) => setDraft(event.target.value)}
          autoComplete="off" maxLength={windTextLimit} placeholder="Напиши сообщение" />
        <button type="submit" className="icon-button chat-send" aria-label="Отправить сообщение" disabled={!draft.trim() || loading}>
          <Send size={19} />
        </button>
      </form>
      <button className="knowledge-link-button" type="button" onClick={() => onStudy(context?.type === "lesson" ? { topic: context.topic } : undefined)}>Обучение с WIND</button>
    </DialogSheet>
  );
}
