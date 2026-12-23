import { useRef, useState } from "react";
import { ArrowRight, ArrowUp, BookOpen, ChartNoAxesCombined, History, Play, Sparkles, Target, Wallet, MessageCircle, Gamepad2 } from "lucide-react";
import { WindCharacter } from "../components/WindCharacter";
import { useWindPerformance } from "../hooks/useWindPerformance";
import { followWindPointer, resetWindGaze } from "../hooks/windRig";
import { Orbit } from "../mvp/Breeze";
import type { Learner } from "../mvp/model";
import type { courseSummary } from "../course/model";
import { getLearningLevel } from "../data/profile";

export function HomePage({learner,summary,xp,active,reduced,paused,visible,onChat,onAnalysis,onStart,onSkip,onLesson,onPlay,onSettings,remind,hasReport,onNavigate}:{
  learner:Learner;summary:ReturnType<typeof courseSummary>;xp:number;active:boolean;reduced:boolean;paused:boolean;visible:boolean;
  onChat:(prompt?:string)=>void;onAnalysis:()=>void;onStart:()=>void;onSkip:()=>void;onLesson:()=>void;onPlay:()=>void;
  onSettings:()=>void;remind:boolean;hasReport:boolean; onNavigate:(page:"tasks"|"budget")=>void;
}) {
  const avatar = useRef<SVGSVGElement>(null);
  const [draft,setDraft] = useState("");
  const [typing,setTyping] = useState(false);
  const welcome = !learner.started;
  const {level,value,range} = getLearningLevel(xp);
  const activity = useWindPerformance(avatar,{visible:visible&&active,reduced,engaged:paused||typing,reacting:false});
  const pose = typing?"listening":activity==="resting"?"resting":activity==="look"?"curious":welcome?"happy":"calm";
  return <section className="m-home" data-welcome={welcome}>
    <div className="m-intro">
      <div className="m-stage">
        <Orbit/>
        <button type="button" className="m-actor" onClick={()=>active?onChat():onSettings()}
          onPointerMove={e=>{if(!reduced&&activity==="idle")followWindPointer(avatar.current,e)}}
          onPointerLeave={()=>resetWindGaze(avatar.current)} onBlur={()=>resetWindGaze(avatar.current)}
          aria-label={active?"Написать WIND":"Настройки помощника"}>
          <WindCharacter artRef={avatar} emotion={active?pose:"resting"} activity={activity}
            gesture={typing?"listen":activity==="wave"||welcome?"wave":undefined} animated={!reduced&&active}/>
        </button>
        {welcome && <span className="m-hello">Привет, я WIND!</span>}
      </div>
      <div className="m-copy">
        {welcome?<><h1>Хватит спускать.<br/><em>Начни управлять.</em></h1>
          <p>Помогу освоить бюджет и потренироваться на уроках и симуляторах.</p>
          <div className="m-launch"><button className="primary-button" onClick={onStart}>Начать знакомство <ArrowRight size={22}/></button>
            <button className="m-text" onClick={onSkip}>Пропустить</button></div>
        </>:<>
          <div className="m-level"><Sparkles size={16}/> Уровень {level}<progress max={range} value={value} aria-label="Прогресс уровня"/>{xp} XP</div>
          <h1>Привет{learner.name?", "+learner.name:""}!<br/><em>{active?"Я на связи.":"WIND отдыхает."}</em></h1>
          {active?<p>{typing?"Слушаю тебя.":"Готов помочь разобраться в деньгах."}</p>:<button className="primary-button" onClick={onSettings}>Настройки WIND</button>}
        </>}
      </div>
    </div>
    <button className="m-daily" type="button" onClick={onLesson}>
      <Target size={23} aria-hidden="true"/><span><strong>Задание на сегодня</strong><small>{summary.title}</small></span><ArrowRight size={19} aria-hidden="true"/>
    </button>
    <section className="m-home-progress" aria-label="Твой прогресс">
      <div><strong>Твой прогресс</strong><span>Уровень {level}</span></div>
      <progress max={range} value={value} aria-label="Опыт до следующего уровня"/>
      <small>{value} / {range} XP</small>
    </section>
    <div className="m-quick-links" aria-label="Быстрые действия">
      <button onClick={()=>onNavigate("tasks")}><BookOpen/><span>Обучение</span></button>
      <button onClick={()=>onNavigate("budget")}><Wallet/><span>Финансы</span></button>
      <button onClick={onPlay}><Gamepad2/><span>Симулятор</span></button>
      <button onClick={()=>active?onChat():onSettings()}><MessageCircle/><span>WIND-чат</span></button>
    </div>
    {!welcome&&<div className="m-continue">
      <button onClick={onLesson}><BookOpen/><span><small>{summary.freeComplete?"Практика":"Продолжи обучение"}</small>{summary.title}</span><ArrowRight/></button>
      <button onClick={onPlay}><Play/><span><small>{hasReport?"Сыграть ещё раз":"Симулятор"}</small>Доживи до зарплаты</span><ArrowRight/></button>
    </div>}
    {!welcome&&active&&<div className="m-home-chat">
      <form className="m-composer" onSubmit={e=>{e.preventDefault();onChat(draft.trim());setDraft("")}}>
        <input maxLength={500} placeholder="Спроси WIND о деньгах" value={draft} aria-label="Спроси WIND"
          onFocus={()=>setTyping(true)} onBlur={()=>setTyping(false)} onChange={e=>setDraft(e.target.value)}/>
        <button type="submit" aria-label="Отправить"><ArrowUp/></button>
      </form>
      <div className="m-shortcuts"><button className="m-text" onClick={()=>onChat()}><History size={17}/>История чата</button>
        <button className="m-text" onClick={onAnalysis}><ChartNoAxesCombined size={17}/>Анализ WIND</button></div>
      {remind&&<p className="m-home-reason">{summary.reason}</p>}
    </div>}
  </section>;
}
