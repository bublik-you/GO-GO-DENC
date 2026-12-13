import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChartNoAxesCombined, Check, Send, X } from "lucide-react";
import { conceptById } from "../../wind-knowledge/catalog";
import { Sources } from "../../wind-knowledge/components/Sources";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { checkActivity } from "../../wind-knowledge/finance.mjs";
import type { CurriculumTopic, Difficulty } from "../../wind-knowledge/types";
import { contextGreeting, localWindReply, type WindChatContext, type WindChatMemory } from "../behavior/localWind";
import { callWind, connectWindApi, windErrorMessage, type WindApi, type WindReply } from "../behavior/windApi";
import { cleanWindText, windTextLimit, type WindFollowUp, type WindIntent } from "../behavior/windConversation.mjs";
import { pickWindPractice, type WindPractice } from "../behavior/windPractice";
import type { LedgerEntry } from "../data/ledger";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { conversationPose, windReplyEmotion, type WindChatPhase, type WindEmotion } from "../data/windReactions";
import { useWindExpression } from "../hooks/useWindExpression";
import { followWindPointer, resetWindGaze } from "../hooks/windRig";
import { DialogSheet } from "./DialogSheet";
import { WindCharacter } from "./WindCharacter";

type Message = {
  from: "user" | "wind";
  text: string;
  conceptIds?: string[];
  facet?: WindFollowUp;
  practice?: WindPractice;
  selected?: number;
  practiceTopic?: CurriculumTopic;
};

function readPause(signal: AbortSignal) {
  return new Promise<void>((resolve) => {
    const done = () => {
      window.clearTimeout(timer);
      signal.removeEventListener("abort", done);
      resolve();
    };
    const timer = window.setTimeout(done, 390);
    signal.addEventListener("abort", done, { once: true });
    if (signal.aborted) done();
  });
}

function PracticeChoices({ exercise, selected, active, onAnswer }: {
  exercise: WindPractice; selected?: number; active: boolean; onAnswer: (choice: number) => void;
}) {
  return (
    <div className="wind-practice" role="group" aria-label="Варианты ответа">
      <strong>{exercise.prompt}</strong>
      {exercise.activity.options.map((option, index) => {
        const picked = selected === index;
        const outcome = selected === undefined ? undefined : index === exercise.activity.correct ? "correct" : picked ? "incorrect" : undefined;
        return (
          <button key={option} type="button" aria-pressed={picked} aria-disabled={!active} data-outcome={outcome}
            onClick={() => { if (active) onAnswer(index); }}>
            {option}
            {outcome === "correct" && <Check size={18} aria-label="Верный ответ" />}
            {outcome === "incorrect" && <X size={18} aria-label="Неверный ответ" />}
          </button>
        );
      })}
    </div>
  );
}

export function WindChat({ preferences, mode, context, initialMessage, difficulty, personalEntries, motionReduced, pageVisible, onStudy, onClose, onAnalysis, covered }: {
  preferences: WindPreferences; mode: ControlMode; context?: WindChatContext; initialMessage?: string; difficulty: Difficulty;
  personalEntries?: readonly LedgerEntry[];
  motionReduced: boolean; pageVisible: boolean; onStudy: (entry?: StudyEntry) => void; onClose: () => void;
  onAnalysis: () => void; covered: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [messages, setMessages] = useState<Message[]>([{ from: "wind", text: contextGreeting(context) }]);
  const [api, setApi] = useState<WindApi>();
  const [access, setAccess] = useState("");
  const [useAi, setUseAi] = useState(false);
  const [shareTopic, setShareTopic] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [replyEmotion, setReplyEmotion] = useState<WindEmotion>("happy");
  const conversation = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const avatar = useRef<SVGSVGElement>(null);
  const request = useRef<AbortController | undefined>(undefined);
  const memory = useRef<WindChatMemory>({ conceptId: context?.type === "lesson" ? context.conceptId : undefined });
  const seenPractice = useRef(new Set<string>());
  const pendingPractice = useRef<WindPractice | undefined>(undefined);
  const turns = useRef(0);

  const providerAccess = useAi && access.trim().length >= 24 ? access.trim() : "";
  const phase: WindChatPhase = loading ? "thinking" : draft.trim() ? "attentive" : messages.length === 1 ? "welcome" : "reply";
  const pose = conversationPose(phase, replyEmotion);
  useWindExpression(avatar, { phase, emotion: pose.emotion, revision: messages.length, reduced: motionReduced, visible: pageVisible });

  useEffect(() => {
    const connection = new AbortController();
    void connectWindApi(connection.signal).then((result) => {
      if (!connection.signal.aborted) setApi(result);
    }).catch(() => undefined);
    return () => { connection.abort(); request.current?.abort(); };
  }, []);

  useEffect(() => {
    const log = conversation.current;
    const newest = log?.lastElementChild;
    if (log && newest) {
      const start = newest.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
      log.scrollTop = Math.min(start, log.scrollHeight - log.clientHeight);
    }
  }, [messages, loading]);

  useEffect(() => { input.current?.focus(); }, []);

  useEffect(() => {
    const viewport = window.visualViewport;
    const dialog = conversation.current?.closest("dialog");
    if (!viewport || !dialog) return;
    const update = () => {
      dialog.style.setProperty("--chat-viewport", `${viewport.height}px`);
      dialog.style.setProperty("--chat-keyboard-inset", `${Math.max(0, innerHeight - viewport.height - viewport.offsetTop)}px`);
      dialog.toggleAttribute("data-compact", viewport.height < 500);
    };
    update();
    viewport.addEventListener("resize", update);
    viewport.addEventListener("scroll", update);
    return () => { viewport.removeEventListener("resize", update); viewport.removeEventListener("scroll", update); };
  }, []);

  useEffect(() => {
    if (!initialMessage) return;
    const timer = window.setTimeout(() => { void send(initialMessage); }, 0);
    return () => window.clearTimeout(timer);
  }, [initialMessage]);

  function appendReply(reply: WindReply, intent: WindIntent, facet?: WindFollowUp) {
    const concepts = [...new Set(reply.conceptIds.filter((id) => conceptById.has(id)))];
    const conceptId = concepts[0] ?? (intent === "finance" || intent === "redirect" ? undefined : memory.current.conceptId);
    const previousExamples = conceptId === memory.current.conceptId ? memory.current.examples ?? 0 : 0;
    memory.current = { conceptId, examples: previousExamples + Number(facet === "example"), previousIntent: intent };
    setReplyEmotion(windReplyEmotion(intent));
    setMessages((previous) => [...previous, { from: "wind", text: reply.text, conceptIds: concepts, facet }]);
  }

  function showPractice(conceptId?: string, topic = context?.type === "lesson" ? context.topic : undefined) {
    if (request.current) return;
    const exercise = pickWindPractice({ conceptId, topic, difficulty, used: seenPractice.current });
    if (!exercise) return;
    seenPractice.current.add(exercise.id);
    pendingPractice.current = exercise;
    setError("");
    setReplyEmotion("curious");
    setMessages((previous) => [...previous, { from: "wind", text: exercise.situation, practice: exercise }]);
  }

  function answerPractice(exercise: WindPractice, line: number, selected: number) {
    if (pendingPractice.current !== exercise || request.current) return;
    pendingPractice.current = undefined;
    const correct = checkActivity(exercise.activity, selected);
    const text = correct ? `Верно! ${exercise.explanation}`
      : `Здесь подходит «${exercise.activity.options[exercise.activity.correct]}». ${exercise.explanation}`;
    memory.current = { conceptId: exercise.concepts[0], previousIntent: "practice" };
    setReplyEmotion(correct ? "happy" : "thinking");
    setMessages((previous) => [...previous.map((message, index) => index === line ? { ...message, selected } : message),
      { from: "wind", text, conceptIds: exercise.concepts, practiceTopic: exercise.topic }]);
  }

  async function send(question: string) {
    const text = cleanWindText(question);
    if (!text || request.current) return;
    const turn = turns.current++;
    const answer = localWindReply(text, mode, preferences, turn, context, memory.current, personalEntries);
    const startOfTurn = memory.current.conceptId;
    pendingPractice.current = undefined;
    setMessages((previous) => [...previous, { from: "user", text: answer.protected ? "Текст скрыт" : text }]);
    setDraft("");
    setError("");
    if (answer.intent === "practice") { showPractice(startOfTurn); return; }

    const current = new AbortController();
    request.current = current;
    setLoading(true);
    const pause = motionReduced || !pageVisible || answer.protected ? Promise.resolve() : readPause(current.signal);
    let response = answer.reply;
    let serviceError: string | undefined;
    if (api && providerAccess && answer.remote) {
      try {
        response = await callWind(api, providerAccess, { text, mode, turn,
          contextAllowed: shareTopic, context: shareTopic ? startOfTurn : undefined,
        }, AbortSignal.any([current.signal, AbortSignal.timeout(22_000)]));
      } catch (reason) { serviceError = windErrorMessage(reason); }
    }

    await pause;
    if (current.signal.aborted) return;
    request.current = undefined;
    setLoading(false);
    if (serviceError) setError(serviceError);
    appendReply(response, answer.intent, answer.facet);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  const latest = messages.at(-1);
  const topic = latest?.conceptIds?.[0];
  const serviceLabel = api && providerAccess ? "Финансовый помощник с ИИ"
    : personalEntries ? "Локальный режим" : "Демонстрационный режим";
  return (
    <DialogSheet title="Чат с WIND" label={serviceLabel}
      className="dialog-sheet--wind-chat" onClose={onClose} covered={covered}
      headerAside={<button type="button" className="icon-button chat-analysis" aria-label="Анализ WIND" title="Анализ WIND"
        aria-haspopup="dialog" onClick={onAnalysis}><ChartNoAxesCombined size={20} aria-hidden="true" /></button>}>
      <div className="wind-chat-top" aria-hidden="true" data-phase={phase}
        onPointerMove={(event) => {
          if (!motionReduced && phase !== "thinking") followWindPointer(avatar.current, event);
        }} onPointerLeave={() => resetWindGaze(avatar.current)}>
        <div className="wind-chat-figure"><WindCharacter {...pose} artRef={avatar} activity="engaged" expression={phase} animated={!motionReduced} /></div>
      </div>
      {api && <details className="wind-chat-connection">
        <summary>Подключение ИИ</summary>
        <label className="knowledge-field">Код доступа к сервису
          <input type="password" autoComplete="off" maxLength={128} value={access} disabled={loading}
            onChange={(event) => setAccess(event.target.value)} />
        </label>
        <label><input type="checkbox" checked={useAi} disabled={loading} onChange={(event) => setUseAi(event.target.checked)} /> Отправлять новые финансовые вопросы в OpenAI</label>
        <label><input type="checkbox" checked={shareTopic} disabled={!useAi || loading} onChange={(event) => setShareTopic(event.target.checked)} /> Передавать связанную учебную тему</label>
        <p>Операции, суммы бюджета и история профиля обрабатываются в браузере.</p>
      </details>}
      {error && <p className="wind-chat-error" role="status">{error}</p>}
      <div ref={conversation} className="chat-log" role="log" tabIndex={0} aria-label="Сообщения">
        {messages.map(({ from, text, conceptIds, facet, practice, selected }, index) => {
          const firstConcept = conceptIds?.[0];
          const sources = [...new Set(conceptIds?.flatMap((id) => conceptById.get(id)?.sources ?? []) ?? [])];
          return (
            <div className={`chat-message chat-message--${from}`} key={index}>
              <div className="chat-message-content">
                <p><span className="visually-hidden">{from === "wind" ? "WIND. " : "Ты. "}</span>{text}</p>
                {practice && <PracticeChoices exercise={practice} selected={selected}
                  active={index === messages.length - 1 && selected === undefined && !loading} onAnswer={(choice) => answerPractice(practice, index, choice)} />}
                {firstConcept && <>
                  <button className="knowledge-link-button" type="button" onClick={() => onStudy({ concept: firstConcept })}>Разобрать тему</button>
                  <Sources ids={sources} initialOpen={facet === "source" || undefined} />
                </>}
              </div>
            </div>
          );
        })}
        {loading && <div className="wind-chat-pending">
          <span className="wind-typing-dots" aria-hidden="true"><i /><i /><i /></span>
          WIND готовит ответ
        </div>}
      </div>
      {messages.length === 1 && (
        <div className="chat-prompts">
          {context?.type === "transaction" && <button type="button" onClick={() => void send("Разобрать операцию")}>Разобрать операцию</button>}
          {context?.type === "goal" && <button type="button" onClick={() => void send("Сколько осталось до цели?")}>Сколько осталось?</button>}
          {preferences.dailyReports && <button type="button" onClick={() => void send(windMessages.dailyPrompt)}>{windMessages.dailyPrompt}</button>}
          {preferences.offerTasks && <>
            <button type="button" onClick={() => showPractice(memory.current.conceptId)}>Быстрая разминка</button>
            <button type="button" onClick={() => void send(windMessages.taskPrompt)}>{windMessages.taskPrompt}</button>
          </>}
        </div>
      )}
      {!loading && topic && (
        <div className="chat-prompts chat-follow-ups" aria-label="Продолжить разговор">
          {(memory.current.examples ?? 0) < 2 && <button type="button" onClick={() => void send(latest?.facet === "example" ? "Другой пример" : "Можно пример?")}>
            {latest?.facet === "example" ? "Другой пример" : "На примере"}
          </button>}
          {latest?.facet !== "short" && <button type="button" onClick={() => void send("Покороче")}>Покороче</button>}
          {preferences.offerTasks && <button type="button" onClick={() => showPractice(topic, latest?.practiceTopic)}>
            {latest?.practiceTopic ? "Ещё вопрос" : "Проверить себя"}
          </button>}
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
