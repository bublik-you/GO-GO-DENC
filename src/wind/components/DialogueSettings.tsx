import { useEffect, useRef, useState } from "react";
import { aims, habits, styles, type Plan } from "../../../server/dialogue-shared.mjs";
import { useLocalStorage } from "../hooks/useLocalStorage";
import { api, flush, signedIn } from "../mvp/client";
import { localLedgerDate } from "../data/ledger";
import type { ControlMode } from "../data/wind";
import type { Personality } from "../mvp/model";
import type { WindGesture, WindEmotion } from "../data/windReactions";

type Permission = {terms:string;enabled:boolean;decided:boolean};
type Turn = {local?:boolean;question:string; answer:string};
type Memory = {
  enabled:boolean; version:string; turns:Turn[]; plan?:Plan; style?:string; habit:number; aim:number;
  study?:{completed:string[];repeat:string[]};
};
type Reply = {local?:boolean;reply:string;emotion:WindEmotion;gesture:WindGesture;intensity:number;memory?:Memory};
const scopes:Record<string,string> = {
  totals:"Доходы, расходы и остаток", categories:"Расходы по категориям",
  trend:"Сравнение с прошлым месяцем", goals:"Прогресс первых пяти целей",
};
export function useDialogue(mode:ControlMode, onReset:()=>void) {
  const account = signedIn();
  const [pendingConsent,setPendingConsent]=useState<boolean>();
  const [permission,setPermission] = useState<Permission>();
  const [saved,setSaved] = useState<Memory>();
  const [busy,setBusy] = useState(account);
  const [warning,setWarning] = useState("");
  const [loadError,setLoadError] = useState("");
  const [memoryError,setMemoryError] = useState(false);
  const [attempt,setAttempt] = useState(0);
  const initialStyle={supportive:"friendly",demanding:"calm",maximum:"strict"}[mode];
  const [style,setStyle] = useLocalStorage("denc.wind.chatStyle",initialStyle,
    v=>typeof v==="string" && Object.hasOwn(styles,v)?v:initialStyle);
  const [habit,setHabit] = useState(0);
  const [aim,setAim] = useState(0);
  const [scope,setScope] = useState("");
  const [month,setMonth] = useState(localLedgerDate().slice(0,7));
  const recent = useRef<Turn[]>([]);
  useEffect(()=>{
    if (!account) return;
    const controller = new AbortController();
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]);
    setBusy(true);
    setLoadError("");
    let permissionError:unknown;
    Promise.all([api<Memory>("wind/memory",undefined,signal).catch(()=>undefined),
      api<Permission>("wind/permission",undefined,signal).catch(error=>{permissionError=error;return undefined;})])
      .then(([memory,access])=>{
        if(controller.signal.aborted) return;
        if(memory) {
          setSaved(memory); setMemoryError(false);
          setHabit(memory.habit); setAim(memory.aim);
        } else { setSaved(undefined); setMemoryError(true); }
        if(access) setPermission(access);
        else {
          setPermission(undefined);
          const error=permissionError;
          setLoadError(error instanceof Error && ["auth","origin_denied","rate_limit","service_unavailable","not_found"].includes(error.message)
            ? error.message : error instanceof Error && ["TimeoutError","AbortError"].includes(error.name) ? "timeout" : "network");
        }
      }).finally(()=>{if(!controller.signal.aborted) setBusy(false);});
    return ()=>controller.abort();
  },[account,attempt]);

  function clearRecent() {
    recent.current=[];
    setScope("");
  }
  async function consent(enabled:boolean) {
    setPendingConsent(enabled);
    setBusy(true);
    setWarning("");
    try {
      setPermission(await api<Permission>("wind/permission",{terms:permission?.terms,enabled}));
      setLoadError("");
      clearRecent();
    } catch {
      setPermission(undefined);
      setLoadError("consent_failed");
      setWarning("Изменение не подтверждено сервером. Открой чат заново и проверь настройку.");
    } finally {setPendingConsent(undefined);setBusy(false);}
  }
  async function edit(action:"forget"|"disable"|"save"|"new") {
    setBusy(true);
    setWarning("");
    try {
      if (account) {
        if (!saved) throw new Error();
        const data = await api<Memory>("wind/memory",{action,version:saved.version,style,habit,aim});
        setSaved(data);
        setHabit(data.habit);
        setAim(data.aim);
      }
      recent.current = [];

      if (action !== "save") { clearRecent(); onReset(); }
      return true;
    } catch {
      setWarning("Память не изменилась. Проверь подключение и открой чат заново.");
      return false;
    } finally { setBusy(false); }
  }
  function rememberTurn(question:string,answer:string){
    recent.current=[...recent.current,{question,answer}].slice(-2);
  }
  async function ask(text:string,signal:AbortSignal,concept?:string,personality?:Personality) {
    const finance = scope ? {consent:true,scope,month} : undefined;
    setScope("");
    if (finance && !await flush()) throw new Error("sync");
    const result = await api<Reply>("wind/dialogue",{
      terms:permission?.terms,dialogueConsent:true,text,style,concept,personality,finance,
      ...(saved?.enabled ? {memoryVersion:saved.version} : {context:recent.current}),
    },signal);
    if(result.memory) setSaved(result.memory);
    if (!finance && !saved?.enabled) rememberTurn(text,result.reply);
    return result;
  }
  const retry=()=>setAttempt(n=>n+1);
  return {account,loadError,memoryError,retry,pendingConsent,permission,consent,clearRecent,saved,busy,warning,style,setStyle,habit,setHabit,aim,setAim,
    scope,setScope,month,setMonth,ask,edit,rememberTurn};
}
type Settings = ReturnType<typeof useDialogue>;

export function DialogueSettings({value:d,available,disabled}:{
  value:Settings; available:boolean;disabled:boolean;
}) {
  const [forget,setForget] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  const open = !!d.permission?.enabled;
  useEffect(()=>{
    if(available && d.permission && !d.permission.decided && panel.current) panel.current.open=true;
  },[available,d.permission]);
  const saved = d.saved;
  if (!available && !d.account) return null;
  return <details className="wind-chat-connection" ref={panel}>
    <summary>Настройки WIND{saved?.enabled?" · память включена":""}</summary>
    <fieldset disabled={disabled || d.busy}>
      {d.permission && (available || open) && <>
        <p>В диалоге Yandex AI Studio получает текст, стиль и до трёх последних пар реплик. Если включена память, также получит выбранные сведения и учебные темы. Используй тестовые данные без реквизитов и паролей. ИИ может ошибаться.</p>
        <p>Выбор сохранится для аккаунта. Изменить его можно здесь. Память и сводки подключаются отдельно.</p>
        <label><input type="checkbox" checked={d.pendingConsent??open} onChange={e=>void d.consent(e.target.checked)}/>Разрешить передачу сообщений для диалога с ИИ</label>
        {!d.permission.decided && <button type="button" className="outline-button" onClick={()=>void d.consent(false)}>Продолжить без ИИ</button>}
      </>}
      <label>Стиль общения<select value={d.style} onChange={e=>d.setStyle(e.target.value)}>
        {Object.entries(styles).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
      {open && available && <>
          <p>Только для следующего вопроса можно передать сводку из «Финансов» по всем кошелькам. Реплики со сводками в память не попадут.</p>
          <label>Разрешить передать<select value={d.scope} onChange={e=>d.setScope(e.target.value)}>
            <option value="">Не передавать данные</option>
            {Object.entries(scopes).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
          {d.scope && d.scope!=="goals" && <label>Месяц<input type="month" value={d.month} onChange={e=>d.setMonth(e.target.value)}/></label>}
      </>}
      {saved && <section>
        <strong>Память WIND · {saved.enabled?"включена":"выключена"}</strong>
        <p>По желанию сохраним на сервере стиль, цель, привычку, текущий расчёт и до шести пар реплик диалога, включая введённые суммы. Учтём пройденные темы и повторные ошибки. Отключение приостановит использование. Обычная история чата хранится отдельно.</p>
        <label>Цель<select value={d.aim} onChange={e=>d.setAim(Number(e.target.value))}>
          {aims.map((t,i)=><option value={i} key={t}>{t}</option>)}</select></label>
        <label>Привычка<select value={d.habit} onChange={e=>d.setHabit(Number(e.target.value))}>
          {habits.map((t,i)=><option value={i} key={t}>{t}</option>)}</select></label>
        <button className="primary-button" type="button" onClick={()=>void d.edit("save")}>{saved.enabled?"Обновить память":"Включить память"}</button>
        {saved.version && <>
          <details><summary>Что запомнил WIND</summary>
            <p>{saved.style && styles[saved.style]} · {aims[saved.aim]} · {habits[saved.habit]}</p>
            {!!saved.study?.completed.length && <p>Пройдено — {saved.study.completed.join(", ")}</p>}
            {!!saved.study?.repeat.length && <p>Повторить — {saved.study.repeat.join(", ")}</p>}
            {saved.plan && <p>В плане {saved.plan.total/100} ₽, дней — {saved.plan.days??"не указано"}, обязательные траты — {saved.plan.fixed===undefined?"не указаны":saved.plan.fixed/100+" ₽"}</p>}
            {saved.turns.map((t,i)=><p key={i}><b>{t.question}</b><br/>{t.answer}</p>)}
          </details>
          {saved.enabled && <button className="outline-button" type="button" onClick={()=>void d.edit("disable")}>Отключить память</button>}
          {forget && <p>Удалить память ИИ и диалог? Прогресс и журнал сохранятся.</p>}
          <button className="outline-button" type="button" onClick={()=>{ if(forget) void d.edit("forget"); setForget(!forget); }}>
            {forget?"Да, удалить":"Удалить память"}</button>
          {forget && <button type="button" className="outline-button" onClick={()=>setForget(false)}>Отмена</button>}
        </>}
      </section>}
    </fieldset>
    {d.memoryError && <p role="status">Память временно недоступна. Новые сообщения в неё не сохраняются.</p>}
    {d.warning && <p role="alert">{d.warning}</p>}
    <button disabled={d.busy} className="outline-button wind-back-chat" type="button" onClick={()=>{ if(panel.current) panel.current.open=false; }}>Вернуться в чат</button>
  </details>;
}
