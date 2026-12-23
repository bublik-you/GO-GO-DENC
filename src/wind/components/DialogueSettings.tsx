import { useEffect, useRef, useState } from "react";
import { aims, habits, styles, type Plan } from "../../../server/dialogue-shared.mjs";
import { api, flush, signedIn } from "../mvp/client";
import { localLedgerDate } from "../data/ledger";
import type { ControlMode } from "../data/wind";
import type { Personality } from "../mvp/model";
import type { WindGesture, WindEmotion } from "../data/windReactions";

type Turn = {question:string; answer:string};
type Memory = {
  enabled:boolean; version:string; turns:Turn[]; plan?:Plan; style?:string; habit:number; aim:number;
  study?:{completed:string[];repeat:string[]};
};
type Reply = {reply:string;emotion:WindEmotion;gesture:WindGesture;intensity:number;memory?:Memory};
const scopes:Record<string,string> = {
  totals:"Доходы, расходы и остаток", categories:"Расходы по категориям",
  trend:"Сравнение с прошлым месяцем", goals:"Прогресс первых пяти целей",
};
export function useDialogue(mode:ControlMode, onReset:()=>void) {
  const account = signedIn();
  const [service,setService] = useState<"local"|"lesson"|"dialogue">("local");
  const [saved,setSaved] = useState<Memory>();
  const [busy,setBusy] = useState(account);
  const [warning,setWarning] = useState("");
  const [style,setStyle] = useState({supportive:"friendly",demanding:"calm",maximum:"strict"}[mode]);
  const [habit,setHabit] = useState(0);
  const [aim,setAim] = useState(0);
  const [scope,setScope] = useState("");
  const [month,setMonth] = useState(localLedgerDate().slice(0,7));
  const recent = useRef<Turn[]>([]);
  useEffect(()=>{
    if (!account) return;
    const controller = new AbortController();
    api<Memory>("wind/memory",undefined,AbortSignal.any([controller.signal,AbortSignal.timeout(8000)]))
      .then(data=>{
        if(controller.signal.aborted) return;
        setSaved(data);
        if(data.enabled && data.style) setStyle(data.style);
        setHabit(data.habit);
        setAim(data.aim);
      }).catch(()=>{if(!controller.signal.aborted) setWarning("Не удалось загрузить память. Открой чат заново.");})
      .finally(()=>{if(!controller.signal.aborted) setBusy(false);});
    return ()=>controller.abort();
  },[account]);

  function select(next:typeof service) {
    recent.current = [];
    setService(next);
    setScope("");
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
      if (action === "forget") setStyle({supportive:"friendly",demanding:"calm",maximum:"strict"}[mode]);
      if (action !== "save") { select("local"); onReset(); }
      return true;
    } catch {
      setWarning("Память не изменилась. Проверь подключение и открой чат заново.");
      return false;
    } finally { setBusy(false); }
  }
  async function ask(text:string,signal:AbortSignal,concept?:string,personality?:Personality) {
    const finance = scope ? {consent:true,scope,month} : undefined;
    setScope("");
    if (finance && !await flush()) throw new Error("sync");
    const result = await api<Reply>("wind/dialogue",{
      dialogueConsent:true,text,style,concept,personality,finance,
      ...(saved?.enabled ? {memoryVersion:saved.version} : {context:recent.current}),
    },signal);
    if(result.memory) setSaved(result.memory);
    if (!finance) recent.current = [...recent.current,{question:text,answer:result.reply}].slice(-2);
    return result;
  }
  return {account,service,select,saved,busy,warning,style,setStyle,habit,setHabit,aim,setAim,
    scope,setScope,month,setMonth,ask,edit};
}
type Settings = ReturnType<typeof useDialogue>;

export function DialogueSettings({value:d,available,disabled,onResume}:{
  value:Settings; available:boolean;disabled:boolean;onResume:(plan?:Plan)=>void;
}) {
  const [forget,setForget] = useState(false);
  const panel = useRef<HTMLDetailsElement>(null);
  const open = d.service==="dialogue";
  const saved = d.saved;
  if (!available && !d.account) return null;
  return <details className="wind-chat-connection" ref={panel}>
    <summary>{available?"Подключение ИИ":"Память WIND"}{saved?.enabled?" · память включена":""}</summary>
    <fieldset disabled={disabled || d.busy}>
      {available && <>
        <p>Учебный режим передаёт модели только темы, тип вопроса и стиль.</p>
        <label><input type="checkbox" checked={d.service==="lesson"} onChange={e=>{ d.select(e.target.checked?"lesson":"local"); if(open) onResume(); }}/>
          Разрешить ИИ объяснять темы в этом чате</label>
        <p>В диалоге Yandex AI Studio получает текст, стиль и до трёх последних пар реплик. Если включена память, также получит выбранные сведения и учебные темы. Используй тестовые данные без реквизитов и паролей. ИИ может ошибаться.</p>
        <label><input type="checkbox" checked={open} onChange={e=>{
          d.select(e.target.checked?"dialogue":"local");
          onResume(e.target.checked && saved?.enabled?saved.plan:undefined);
        }}/>Разрешить передачу сообщений для диалога с ИИ</label>
        {open && <>
          <label>Стиль общения<select value={d.style} onChange={e=>d.setStyle(e.target.value)}>
            {Object.entries(styles).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
          <p>Только для следующего вопроса можно передать сводку из «Финансов» по всем кошелькам. Реплики со сводками в память не попадут.</p>
          <label>Разрешить передать<select value={d.scope} onChange={e=>d.setScope(e.target.value)}>
            <option value="">Не передавать данные</option>
            {Object.entries(scopes).map(([v,t])=><option key={v} value={v}>{t}</option>)}</select></label>
          {d.scope && d.scope!=="goals" && <label>Месяц<input type="month" value={d.month} onChange={e=>d.setMonth(e.target.value)}/></label>}
        </>}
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
    {d.warning && <p role="alert">{d.warning}</p>}
    <button className="outline-button wind-back-chat" type="button" onClick={()=>{ if(panel.current) panel.current.open=false; }}>Вернуться в чат</button>
  </details>;
}
