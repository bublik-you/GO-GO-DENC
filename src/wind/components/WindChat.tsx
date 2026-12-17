import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChartNoAxesCombined, Check, Send, Trash2, X } from "lucide-react";
import { conceptById } from "../../wind-knowledge/catalog";
import { Sources } from "../../wind-knowledge/components/Sources";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { checkActivity } from "../../wind-knowledge/finance.mjs";
import type { CurriculumTopic, Difficulty } from "../../wind-knowledge/types";
import { contextGreeting, localWindReply, type WindChatContext, type WindChatMemory } from "../behavior/localWind";
import type { WindReply } from "../behavior/windApi";
import { confirmation, explain, explainError, propose, readConversation, shortcut, type ChatLine, type Destination } from "../behavior/mentor";
import { sensitive } from "../behavior/mentorIntent.mjs";
import { useLocalStorage } from "../hooks/useLocalStorage";
import type { Personality } from "../mvp/model";
import "../styles/mentor.css";
import { cleanWindText, localWindLine, windTextLimit, type WindFollowUp, type WindIntent } from "../behavior/windConversation.mjs";
import { pickWindPractice, type WindPractice } from "../behavior/windPractice";
import type { LedgerEntry } from "../data/ledger";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { conversationPose, windReplyEmotion, type WindChatPhase, type WindEmotion } from "../data/windReactions";
import { useWindExpression } from "../hooks/useWindExpression";
import { followWindPointer, resetWindGaze } from "../hooks/windRig";
import { DialogSheet } from "./DialogSheet";
import { WindCharacter } from "./WindCharacter";

const destinations = { budget: "Финансы", tasks: "Обучение", profile: "Профиль" };

type Message = ChatLine & {
  ephemeral?: boolean;
  proposal?: LedgerEntry;
  destination?: Destination;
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

export function WindChat({ preferences, mode, context, initialMessage, difficulty, personalEntries, motionReduced,
  pageVisible, onStudy, onClose, onAnalysis, covered, aiAvailable, name, premium, personality, onConfirm,
  onMessage, onNavigate, goal, lastReport, allowHabits }: {
  preferences: WindPreferences; mode: ControlMode; context?: WindChatContext; initialMessage?: string; difficulty: Difficulty;
  personalEntries?: readonly LedgerEntry[];
  motionReduced: boolean; pageVisible: boolean; onStudy: (entry?: StudyEntry) => void; onClose: () => void;
  onAnalysis: () => void; covered: boolean;
  onConfirm?: (entry: LedgerEntry) => boolean;
  onNavigate?: (page: Destination | "home") => void;
  onMessage?: () => void;
  aiAvailable?: boolean;
  premium?: boolean;
  personality?: Personality;
  name?: string;
  goal?: string;
  lastReport?: string;
  allowHabits?: boolean;
}) {
  const [draft, setDraft] = useState("");
  const [history, remember] = useLocalStorage<ChatLine[]>("denc.mentor.history", [], readConversation);
  const historyLimit = premium ? 120 : 30;
  const greeting: Message = { from: "wind", ephemeral: true, text: context || !name
    ? contextGreeting(context) : "Привет, " + name + "! Какой вопрос разберём сегодня?" };
  const [messages, setMessages] = useState<Message[]>(() => [
    ...history.slice(-historyLimit), ...(!history.length || context ? [greeting] : []),
  ]);
  const [deleting, setDeleting] = useState(false);
  const [useAi, setUseAi] = useState(false);
  const [partial, setPartial] = useState("");
  const [proposalId, setProposalId] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [replyEmotion, setReplyEmotion] = useState<WindEmotion>("happy");
  const conversation = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const avatar = useRef<SVGSVGElement>(null);
  const request = useRef<AbortController | undefined>(undefined);
  const memory = useRef<WindChatMemory>({ conceptId: context?.type === "lesson"
    ? context.conceptId : [...history].reverse().find(item => item.conceptIds?.length)?.conceptIds?.[0] });
  const seenPractice = useRef(new Set<string>());
  const pendingPractice = useRef<WindPractice | undefined>(undefined);
  const turns = useRef(0);

  const providerAccess = aiAvailable && useAi;
  const phase: WindChatPhase = loading ? "thinking" : draft.trim() ? "attentive" : messages.length === 1 ? "welcome" : "reply";
  const pose = conversationPose(phase, replyEmotion);
  useWindExpression(avatar, { phase, emotion: pose.emotion, revision: messages.length, reduced: motionReduced, visible: pageVisible });

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    // Store only plain, completed lines. A proposed write can never become
    // actionable after closing the chat or reloading a previous conversation.
    remember(readConversation(messages.filter(item => !item.ephemeral)).slice(-historyLimit));
  }, [messages, historyLimit, remember]);

  function clearConversation() {
    memory.current = {};
    seenPractice.current.clear();
    pendingPractice.current = undefined;
    turns.current = 0;
    setMessages([greeting]);
    remember([]);
    setError("");
    setProposalId("");
    setDraft("");
    setDeleting(false);
    setUseAi(false);
    input.current?.focus();
  }

  useEffect(() => {
    const log = conversation.current;
    const newest = log?.lastElementChild;
    if (log && newest) {
      const start = newest.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
      log.scrollTop = Math.min(start, log.scrollHeight - log.clientHeight);
    }
  }, [messages, loading, partial]);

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

  function appendReply(reply: WindReply, intent: WindIntent, facet?: WindFollowUp, ephemeral = false) {
    const concepts = [...new Set(reply.conceptIds.filter((id) => conceptById.has(id)))];
    const conceptId = concepts[0] ?? (intent === "finance" || intent === "redirect" ? undefined : memory.current.conceptId);
    const previousExamples = conceptId === memory.current.conceptId ? memory.current.examples ?? 0 : 0;
    memory.current = { conceptId, examples: previousExamples + Number(facet === "example"), previousIntent: intent };
    setReplyEmotion(windReplyEmotion(intent));
    setMessages((previous) => [...previous, { from: "wind", text: reply.text, conceptIds: concepts, facet, source: reply.source, ephemeral }]);
  }

  function showPractice(conceptId?: string, topic = context?.type === "lesson" ? context.topic : undefined) {
    if (request.current) return;
    const exercise = pickWindPractice({ conceptId, topic, difficulty, used: seenPractice.current });
    if (!exercise) return;
    setProposalId("");
    seenPractice.current.add(exercise.id);
    pendingPractice.current = exercise;
    setError("");
    setReplyEmotion("curious");
    setMessages((previous) => [...previous, { from: "wind", text: exercise.situation, practice: exercise, ephemeral: true }]);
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
      { from: "wind", text, conceptIds: exercise.concepts, practiceTopic: exercise.topic, source: "library" }]);
  }

  function confirm(entry: LedgerEntry, save: boolean) {
    if (proposalId !== entry.id) return;
    if (save && !onConfirm?.(entry)) {
      setError("Не удалось записать операцию. Проверь доступ к хранилищу и повтори попытку.");
      return;
    }
    setProposalId("");
    setReplyEmotion(save ? "celebrate" : "calm");
    setError("");
    setMessages(previous => [...previous, { from: "wind", ephemeral: true,
      destination: save ? "budget" : undefined, text: save ? "Записал. Проверь операцию в «Финансах»." : "Хорошо, ничего не добавляю." }]);
  }

  async function send(question: string) {
    const text = cleanWindText(question);
    if (!text || request.current) return;
    const turn = turns.current++;
    const answer = localWindReply(text, mode, preferences, turn, context, memory.current, personalEntries ?? []);
    const hidden = answer.protected || sensitive(text);
    const proposal = !hidden && onConfirm ? propose(text) : undefined;
    const action = !hidden && !proposal && shortcut(text, goal, lastReport);
    const privateTurn = Boolean(hidden || proposal || /[0-9₽]/.test(text) || context?.type === "goal"
      || (answer.reply.source === "local" && answer.intent === "finance"));
    const startOfTurn = memory.current.conceptId;
    pendingPractice.current = undefined;
    setProposalId("");
    setDeleting(false);
    setMessages(previous => [...previous, { from: "user", text: hidden ? "Текст скрыт" : text, ephemeral: privateTurn }]);
    setDraft("");
    setError("");
    onMessage?.();
    if (hidden) {
      appendReply(answer.protected ? answer.reply : { text: localWindLine("private"), conceptIds: [] }, answer.protected ? answer.intent : "private", undefined, true);
      return;
    }
    if (proposal) {
      setProposalId(proposal.id);
      setReplyEmotion("curious");
      setMessages(previous => [...previous, { from: "wind", text: confirmation(proposal).message, proposal, ephemeral: true }]);
      return;
    }
    if (action) {
      setReplyEmotion("happy");
      setMessages(previous => [...previous, { from: "wind", text: action.text, destination: action.page, source: "local", ephemeral: privateTurn }]);
      return;
    }
    if (answer.intent === "practice") { showPractice(startOfTurn); return; }

    const current = new AbortController();
    request.current = current;
    setLoading(true);
    const pause = motionReduced || !pageVisible ? Promise.resolve() : readPause(current.signal);
    let response = answer.reply;
    let serviceError: string | undefined;
    const concept = response.conceptIds[0];
    if (providerAccess && concept && (answer.remote || (answer.facet && answer.facet !== "source"))) {
      try {
        response = await explain({ text, concept, facet: answer.facet, mode, personality: premium ? personality : undefined,
          signal: AbortSignal.any([current.signal, AbortSignal.timeout(22_000)]), onProgress: setPartial });
      } catch (reason) { serviceError = explainError(reason); }
    }

    await pause;
    if (current.signal.aborted) return;
    request.current = undefined;
    setLoading(false);
    setPartial("");
    if (serviceError) setError(serviceError);
    appendReply(response, answer.intent, answer.facet, privateTurn);
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  const latest = messages.at(-1);
  const topic = latest?.conceptIds?.[0];
  const serviceLabel = providerAccess ? "ИИ для учебных тем" : "Локальный режим";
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
      {aiAvailable && <details className="wind-chat-connection">
        <summary>Подключение ИИ</summary>
        <p>Модель получит только выбранные учебные темы, тип вопроса и настройки общения. Текст переписки и операции останутся вне запроса. Ответ ИИ стоит сверить с источниками.</p>
        <label><input type="checkbox" checked={useAi} disabled={loading} onChange={(event) => setUseAi(event.target.checked)} />
          Разрешить ИИ объяснять темы в этом чате</label>
      </details>}
      {deleting && <div className="mentor-delete">
        <p>Очистить сообщения и память чата? Цели, настройки и операции сохранятся.</p>
        <button type="button" className="outline-button" onClick={clearConversation}>Удалить переписку</button>
        <button type="button" className="outline-button" onClick={() => setDeleting(false)}>Оставить</button>
      </div>}
      {error && <p className="wind-chat-error" role="status">{error}</p>}
      <div ref={conversation} className="chat-log" role="log" tabIndex={0} aria-label="Сообщения">
        {messages.map(({ from, text, conceptIds, facet, practice, selected, proposal, destination, source }, index) => {
          const firstConcept = conceptIds?.[0];
          const sources = [...new Set(conceptIds?.flatMap((id) => conceptById.get(id)?.sources ?? []) ?? [])];
          return (
            <div className={`chat-message chat-message--${from}`} key={index}>
              <div className="chat-message-content">
                <p><span className="visually-hidden">{from === "wind" ? "WIND. " : "Ты. "}</span>{text}</p>
                {from === "wind" && source && (source !== "local" || providerAccess) &&
                  <small className="mentor-source">{source === "ai" ? "Ответ ИИ" : source === "library" ? "Учебная база" : "Локальный ответ"}</small>}
                {proposal && proposalId === proposal.id && <div className="mentor-proposal">
                  <small>{confirmation(proposal).detail}</small>
                  <button type="button" className="primary-button" onClick={() => confirm(proposal, true)}>Подтвердить</button>
                  <button type="button" className="outline-button" onClick={() => confirm(proposal, false)}>Отмена</button>
                </div>}
                {destination && onNavigate && <button className="knowledge-link-button" type="button"
                  onClick={() => onNavigate(destination)}>Открыть «{destinations[destination]}»</button>}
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
        {loading && partial && <div className="wind-chat-pending" aria-label="Ответ ИИ">{partial}</div>}
        {loading && !partial && <div className="wind-chat-pending">
          <span className="wind-typing-dots" aria-hidden="true"><i /><i /><i /></span>
          WIND готовит ответ
        </div>}
      </div>
      {messages.length === 1 && messages[0].ephemeral && !loading && (
        <div className="chat-prompts">
          {context?.type === "transaction" && <button type="button" onClick={() => void send("Разобрать операцию")}>Разобрать операцию</button>}
          {context?.type === "goal" && <button type="button" onClick={() => void send("Сколько осталось до цели?")}>Сколько осталось?</button>}
          {preferences.dailyReports && allowHabits && <button type="button" onClick={() => void send(windMessages.dailyPrompt)}>{windMessages.dailyPrompt}</button>}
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
      <div className="mentor-tools">
        <button className="knowledge-link-button" type="button" onClick={() => onStudy(context?.type === "lesson" ? { topic: context.topic } : undefined)}>Обучение с WIND</button>
        {messages.length > 1 || history.length > 0 ? <button className="knowledge-link-button" type="button"
          disabled={loading} onClick={() => setDeleting(true)} aria-label="Очистить историю"><Trash2 size={16} aria-hidden="true" /> Очистить</button> : null}
      </div>
    </DialogSheet>
  );
}
