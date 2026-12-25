import { hasServiceWorkerController } from "../pwa/PwaStatus";
import { DialogueSettings, useDialogue } from "./DialogueSettings";
import { budgetStep, type Plan } from "../../../server/dialogue-shared.mjs";
import type { WindGesture } from "../data/windReactions";
import { useEffect, useRef, useState, type FormEvent } from "react";
import { ChartNoAxesCombined, Check, Send, Trash2, X } from "lucide-react";
import { conceptById } from "../../wind-knowledge/catalog";
import { Sources } from "../../wind-knowledge/components/Sources";
import type { StudyEntry } from "../../wind-knowledge/components/StudyDialog";
import { checkActivity } from "../../wind-knowledge/finance.mjs";
import type { CurriculumTopic, Difficulty } from "../../wind-knowledge/types";
import { contextGreeting, localWindReply, type WindChatContext, type WindChatMemory } from "../behavior/localWind";
import type { WindReply } from "../behavior/windApi";
import { confirmation, explainError, propose, readConversation, shortcut, type ChatLine, type Destination } from "../behavior/mentor";
import { sensitive } from "../behavior/mentorIntent.mjs";
import { getSessionStatus, flush } from "../mvp/client";
import { useLocalStorage } from "../hooks/useLocalStorage";
import type { Personality } from "../mvp/model";
import "../styles/mentor.css";
import { cleanWindText, localWindLine, windTextLimit, type WindFollowUp, type WindIntent } from "../behavior/windConversation.mjs";
import { pickWindPractice, type WindPractice } from "../behavior/windPractice";
import type { LedgerEntry } from "../data/ledger";
import { windMessages, type ControlMode, type WindPreferences } from "../data/wind";
import { conversationPose, localMilestone, windReplyEmotion, type WindChatPhase, type WindEmotion } from "../data/windReactions";
import { useWindExpression } from "../hooks/useWindExpression";
import { followWindPointer, resetWindGaze } from "../hooks/windRig";
import { DialogSheet } from "./DialogSheet";
import { WindCharacter } from "./WindCharacter";

const destinations = { budget: "Финансы", tasks: "Обучение", profile: "Профиль" };

type Message = ChatLine & {
  ephemeral?: boolean;
  dialogue?: boolean;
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
  onMessage, onNavigate, goal, lastReport, allowHabits, onLogin }: {
  preferences: WindPreferences; mode: ControlMode; context?: WindChatContext; initialMessage?: string; difficulty: Difficulty;
  personalEntries?: readonly LedgerEntry[];
  motionReduced: boolean; pageVisible: boolean; onStudy: (entry?: StudyEntry) => void; onClose: () => void;
  onAnalysis: () => void; covered: boolean;
  onConfirm?: (entry: LedgerEntry) => boolean;
  onNavigate?: (page: Destination | "home") => void;
  onMessage?: () => void;
  aiAvailable?: boolean;
  onLogin?: () => void;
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
  const plan = useRef<Plan | undefined>(undefined);
  const dialogue = useDialogue(mode,()=>{
    plan.current = undefined;
    setMessages(previous=>{
      const remaining=previous.filter(line=>!line.dialogue);
      return remaining.length ? remaining : [greeting];
    });
    setDraft("");
  });
  const full = aiAvailable && dialogue.permission?.enabled === true;
  const [reaction,setReaction] = useState<{gesture:WindGesture;intensity:number}>();
  const [settled,settle] = useState(false);
  const [offline,setOffline]=useState(false);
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

  const resumed=useRef(false);
  useEffect(()=>{
    if (resumed.current || dialogue.busy) return;
    resumed.current=true;
    const prior=dialogue.saved;
    if (!prior?.enabled) return;
    plan.current=prior.plan;
    const lines=prior.turns.flatMap(({question,answer,local}):Message[]=>[
      {from:"user",text:question,ephemeral:true,dialogue:true},
      {from:"wind",text:answer,source:local?"local":"ai",ephemeral:true,dialogue:true},
    ]);
    if(lines.length) setMessages(previous=>[...previous,...lines]);
  },[dialogue.busy,dialogue.saved]);
  useEffect(()=>setOffline(false),[full]);
  const phase: WindChatPhase = loading ? "thinking" : draft.trim() ? "attentive" : settled ? "idle" : messages.length === 1 ? "welcome" : "reply";
  const pose = conversationPose(phase, replyEmotion);
  if (phase==="reply" && reaction) pose.gesture = reaction.gesture;
  useEffect(()=>{
    settle(false);
    if (loading) return;
    const timer = window.setTimeout(()=>settle(true),2500);
    return ()=>window.clearTimeout(timer);
  },[messages.length,loading]);
  useWindExpression(avatar, { phase, gesture:pose.gesture, intensity:phase==="reply"?reaction?.intensity:undefined, emotion: pose.emotion, revision: messages.length, reduced: motionReduced, visible: pageVisible });

  useEffect(() => () => request.current?.abort(), []);
  useEffect(() => {
    // Store only plain, completed lines. A proposed write can never become
    // actionable after closing the chat or reloading a previous conversation.
    remember(readConversation(messages.filter(item => !item.ephemeral)).slice(-historyLimit));
  }, [messages, historyLimit, remember]);

  async function clearConversation() {
    if (dialogue.account && (!dialogue.saved || (dialogue.saved.version && !await dialogue.edit("new")))) {
      setError("Не удалось очистить диалог на сервере. Открой чат заново.");
      return;
    }
    plan.current = undefined;
    setReaction(undefined);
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
    dialogue.clearRecent();
    input.current?.focus();
  }

  useEffect(() => {
    const log = conversation.current;
    if (!log) return;
    const reveal = () => {
      const newest = log.lastElementChild;
      if (!newest || !log.clientHeight) return;
      const start = newest.getBoundingClientRect().top - log.getBoundingClientRect().top + log.scrollTop;
      log.scrollTop = Math.min(start, log.scrollHeight - log.clientHeight);
    };
    reveal();
    if (typeof ResizeObserver === "undefined") {
      window.addEventListener("resize", reveal);
      return () => window.removeEventListener("resize", reveal);
    }
    const observer = new ResizeObserver(reveal);
    observer.observe(log);
    return ()=>observer.disconnect();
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

  const sentInitial=useRef(false);
  useEffect(() => {
    if (!initialMessage || dialogue.busy || sentInitial.current) return;
    const timer = window.setTimeout(() => { sentInitial.current=true; void send(initialMessage); }, 0);
    return () => window.clearTimeout(timer);
  }, [initialMessage,dialogue.busy]);

  function appendReply(reply: WindReply, intent: WindIntent, facet?: WindFollowUp, ephemeral = false) {
    if (reply.source==="local" && intent!=="private" && intent!=="urgent" && !sensitive(reply.text)) {
      const intro:Record<string,string>={strict:"Коротко по делу. ",motivating:"Начнём с малого. ",calm:"Давай без спешки. ",funny:"Разложим по полочкам. "};
      reply={...reply,text:(intro[dialogue.style]??"")+reply.text};
    }
    const concepts = [...new Set(reply.conceptIds.filter((id) => conceptById.has(id)))];
    const conceptId = concepts[0] ?? (intent === "finance" || intent === "redirect" ? undefined : memory.current.conceptId);
    const previousExamples = conceptId === memory.current.conceptId ? memory.current.examples ?? 0 : 0;
    memory.current = { conceptId, examples: previousExamples + Number(facet === "example"), previousIntent: intent };
    setReplyEmotion(windReplyEmotion(intent));
    setMessages((previous) => [...previous, { from: "wind", text: reply.text, conceptIds: concepts, facet, source: reply.source, dialogue:full, ephemeral }]);
  }

  function showPractice(conceptId?: string, topic = context?.type === "lesson" ? context.topic : undefined) {
    if (request.current) return;
    const exercise = pickWindPractice({ conceptId, topic, difficulty, used: seenPractice.current });
    if (!exercise) return;
    setProposalId("");
    seenPractice.current.add(exercise.id);
    pendingPractice.current = exercise;
    setError("");
    setReaction(undefined);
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
    setReaction({gesture:correct?"celebrate":"nod",intensity:.8});
    setReplyEmotion(correct ? "proud" : "encouraging");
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
    if (!text || request.current || dialogue.busy) return;
    const turn = turns.current++;
    const answer = localWindReply(text, mode, preferences, turn, context, memory.current, personalEntries ?? []);
    const hidden = answer.protected || sensitive(text);
    const step = !hidden && !dialogue.scope ? budgetStep(text,plan.current) : undefined;
    const proposal = !step && !hidden && !dialogue.scope && onConfirm ? propose(text) : undefined;
    setReaction(undefined);

    const action = !hidden && !proposal && !step && !dialogue.scope && (!full || /^(открой|покажи|где |что пройти|как записать|мой прогресс|разбор игры)/i.test(text)) && shortcut(text, goal, lastReport);
    const privateTurn = Boolean(full || step || hidden || proposal || /[0-9₽]/.test(text) || context?.type === "goal"
      || (answer.reply.source === "local" && answer.intent === "finance"));
    const startOfTurn = memory.current.conceptId;
    pendingPractice.current = undefined;
    setProposalId("");
    setDeleting(false);
    setMessages(previous => [...previous, { from: "user", text: hidden ? "Текст скрыт" : text, ephemeral: privateTurn, dialogue:full }]);
    setDraft("");
    setError("");
    onMessage?.();
    if (hidden || proposal || action || answer.intent==="practice") dialogue.setScope("");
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
    if (!dialogue.scope) plan.current = step?.plan;
    const cue = !step && !dialogue.scope && localMilestone(text);
    let response:WindReply = step ? {text:step.result,source:"local",conceptIds:[]}
      : cue ? {text:cue.text,source:"local",conceptIds:[]} : answer.reply;
    let expression: {gesture:WindGesture;emotion:WindEmotion;intensity:number}|undefined;
    let serviceError: string | undefined;
    const concept = response.conceptIds[0];
    const localOnly = !dialogue.scope && (answer.facet==="source" || (answer.intent==="app" && !answer.facet && /открой|настройки|где |профиль|голос|микрофон/i.test(text)) ||
      (answer.reply.source==="local" && answer.intent==="finance" && !answer.remote && !step && !answer.facet && /сегодня|сводка|отчет|операци|до цели/i.test(text)));
    if (full && step && !dialogue.saved?.enabled) dialogue.rememberTurn(text,step.result);
    else if (full && !localOnly) {
      try {
        const remote = await dialogue.ask(text,AbortSignal.any([current.signal,AbortSignal.timeout(24_000)]),
          concept,premium?personality:undefined);
        response = {text:remote.reply,source:remote.local?"local":"ai",conceptIds:response.conceptIds};
        if(!remote.local) setOffline(false);
        expression = remote;
      } catch (reason) { serviceError = explainError(reason); setOffline(true); }
    }

    await pause;
    if (current.signal.aborted) return;
    request.current = undefined;
    setLoading(false);

    if (serviceError) { setError(serviceError); return; }
    appendReply(response, answer.intent, answer.facet, privateTurn);
    const reaction = expression || cue;
    if (reaction) {
      setReplyEmotion(reaction.emotion);
      setReaction({gesture:reaction.gesture,intensity:reaction.intensity});
    } else if (step) {
      setReplyEmotion((step.plan.fixed??0)>step.plan.total?"concerned":"encouraging");
      setReaction({gesture:"nod",intensity:.55});
    } else if (answer.intent==="greet") setReaction({gesture:"wave",intensity:.65});
    else if (answer.intent==="support") setReaction({gesture:"tilt",intensity:.35});
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(draft);
  }

  const latest = messages.at(-1);
  const topic = latest?.conceptIds?.[0];
  const serviceLabel = !full || offline ? "WIND работает без ИИ" : loading ? "WIND думает" :
    phase==="reply" && latest?.source==="ai" ? "WIND отвечает" : "WIND на связи";
  return (
    <DialogSheet title="Чат с WIND" label={serviceLabel}
      className="dialog-sheet--wind-chat" onClose={onClose} covered={covered}
      headerAside={<button type="button" className="icon-button chat-analysis" aria-label="Анализ WIND" title="Анализ WIND"
        aria-haspopup="dialog" onClick={onAnalysis}><ChartNoAxesCombined size={20} aria-hidden="true" /></button>}>
      <div className="wind-chat-top" aria-hidden="true" data-phase={phase}
        onPointerMove={(event) => {
          if (!motionReduced && phase !== "thinking") followWindPointer(avatar.current, event);
        }} onPointerLeave={() => resetWindGaze(avatar.current)}>
        <div className="wind-chat-figure"><WindCharacter {...pose} artRef={avatar} activity="engaged" expression={phase} animated={!motionReduced && pageVisible} /></div>
      </div>
      <DialogueSettings value={dialogue} available={!!aiAvailable} disabled={loading}/>
      {!dialogue.account && getSessionStatus()==="connected" && <div className="wind-guest-notice">
        <p>Сейчас WIND отвечает в гостевом режиме без ИИ. Войди в аккаунт, чтобы общаться с ИИ, если он доступен на сервере.</p>
        <button type="button" className="outline-button" onClick={onLogin}>Войти в аккаунт</button>
      </div>}
      {(!full || offline || dialogue.memoryError) && <details className="wind-diagnostics">
        <summary>{full && !offline ? "Состояние памяти WIND" : "Почему WIND работает без ИИ?"}</summary>
        <p>{!dialogue.account && getSessionStatus()==="timeout" ? "Сервер не ответил вовремя при запуске." :
          !dialogue.account && getSessionStatus()==="network" ? "Не удалось связаться с сервером при запуске." :
          !dialogue.account && getSessionStatus()==="denied" ? "Сервер отклонил проверку сессии." :
          !dialogue.account && getSessionStatus()==="invalid_response" ? "Сервер вернул неожиданный ответ при запуске." :
          !dialogue.account && getSessionStatus()==="static" ? "На этой статической версии сервер ИИ недоступен." :
          !dialogue.account ? "В этом браузере нет активного входа. Войди в аккаунт через профиль." :
          !aiAvailable ? "В сессии сервер сообщает, что ИИ недоступен." :
          dialogue.busy ? "Проверяем настройки и согласие." :
          dialogue.loadError ? ({auth:"Сессия истекла. Войди снова.",origin_denied:"Сервер отклонил запрос из-за проверки источника.",rate_limit:"Слишком много запросов. Попробуй позже.",service_unavailable:"Сервис настроек временно недоступен.",not_found:"Сервер не поддерживает проверку согласия. Проверь версию приложения на сервере.",consent_failed:"Сервер не подтвердил изменение согласия. Повтори проверку настроек.",timeout:"Проверка согласия заняла слишком много времени.",network:"Не удалось проверить согласие. Проверь подключение."}[dialogue.loadError] ?? "Не удалось проверить согласие.") :
          !dialogue.permission?.enabled ? "Разрешение на диалог с ИИ выключено или ещё не получено. Его можно изменить в настройках WIND." :
          offline ? "Последний запрос ИИ завершился ошибкой. Подробность показана в чате." :
          "Память временно недоступна. Диалог с ИИ доступен без неё."}</p>
        {offline && error && <p>Последний запрос: {error}</p>}
        <p>Вход: {dialogue.account ? "есть" : "нет"}. ИИ в сессии: {aiAvailable ? "доступен" : "недоступен"}. Согласие: {dialogue.permission ? (dialogue.permission.enabled ? "включено" : "выключено") : "не проверено"}. Память: {dialogue.memoryError ? "недоступна" : "без ошибки загрузки"}.</p>
        <p>Service Worker: {hasServiceWorkerController() ? "активен" : "не управляет страницей"}. Безопасное соединение: {window.isSecureContext ? "да" : "нет"}.</p>
        <p>Проверка подключения и настройки выполняется без отправки текста переписки и финансовых записей.</p>
        {dialogue.account && aiAvailable && <button className="outline-button" type="button" disabled={dialogue.busy || loading} onClick={dialogue.retry}>Повторить проверку настроек</button>}
        {!dialogue.account && getSessionStatus()!=="connected" && <button className="outline-button" type="button" onClick={()=>void flush().then(ok=>{if(ok) location.reload();})}>Повторить подключение</button>}
      </details>}
      {deleting && <div className="mentor-delete">
        <p>Начать новый разговор и удалить историю чата и диалога? Настройки памяти, цели и операции сохранятся.</p>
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
                {from === "wind" && source &&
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
        {loading && <div className="wind-chat-pending">
          <span className="wind-typing-dots" aria-hidden="true"><i /><i /><i /></span>
          WIND готовит ответ
        </div>}
      </div>
      {messages.length === 1 && messages[0].ephemeral && !loading && !plan.current && (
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
      {!loading && plan.current && !topic && <div className="chat-prompts chat-follow-ups">
        {!plan.current.days && <button type="button" onClick={()=>void send("На две недели")}>На две недели</button>}
        {plan.current.fixed===undefined && <button type="button" onClick={()=>void send("Без обязательных расходов")}>Без обязательных</button>}
      </div>}
      {!loading && full && !plan.current && !topic && latest?.source==="ai" && <div className="chat-prompts">
        <button type="button" onClick={()=>void send("Какие ещё есть варианты?")}>Другие варианты</button>
        <button type="button" onClick={()=>void send("С чего мне начать?")}>Первый шаг</button>
        <button type="button" onClick={()=>onNavigate?.("tasks")}>К симуляторам</button>
      </div>}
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
        <button type="submit" className="icon-button chat-send" aria-label="Отправить сообщение" disabled={!draft.trim() || loading || dialogue.busy}>
          <Send size={19} />
        </button>
      </form>
      <div className="mentor-tools">
        <button className="knowledge-link-button" type="button" onClick={() => onStudy(context?.type === "lesson" ? { topic: context.topic } : undefined)}>Обучение с WIND</button>
        {messages.length > 1 || history.length > 0 || dialogue.saved?.turns.length ? <button className="knowledge-link-button" type="button"
          disabled={loading || dialogue.busy} onClick={() => setDeleting(true)} aria-label="Новый разговор"><Trash2 size={16} aria-hidden="true" /> Новый чат</button> : null}
      </div>
    </DialogSheet>
  );
}
