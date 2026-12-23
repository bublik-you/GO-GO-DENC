import { ArrowRight, Award, BookOpen, Flame, LockKeyhole, Medal, Settings2, ShieldCheck, Sparkles, Target, UserRound } from "lucide-react";
import type { courseSummary } from "../course/model";
import { WindCharacter } from "../components/WindCharacter";
import type { FinancePlan } from "../data/financePlan";
import { formatCents } from "../data/ledger";
import { getLearningLevel } from "../data/profile";
import { windSettings, type WindPreferences } from "../data/wind";
import type { useChristmasMode } from "../../seasonal/Christmas";
import { InstallAction } from "../pwa/PwaStatus";
import type { AccountAction } from "./Account";
import { hasServer, type Session } from "./client";
import { goals, topicIds, traits, type Games, type Learner, type Personality } from "./model";
import { ToneOptions } from "./Onboarding";

export function Profile({learner,session,summary,xp,games,plan,achievements,onMeet,onBudget,onSettings,onAccount,onPremium}:{
  learner:Learner;session:Session;summary:ReturnType<typeof courseSummary>;xp:number;games:Games;plan:FinancePlan;
  achievements:{id:string;title:string;description:string}[];
  onMeet:()=>void;onBudget:()=>void;onSettings:()=>void;onAccount:(value:AccountAction)=>void;onPremium:()=>void;
}) {
  const {level,next,range,value} = getLearningLevel(xp);
  const medals = [
    ...(summary.lessons ? ["Первый урок"] : []),
    ...(games.done.length ? ["Первый симулятор"] : []),
    ...(summary.freeComplete ? ["Основы пройдены"] : []),
    ...achievements.map(a=>a.title),
  ];
  return <section className="m-profile">
    <h1 className="m-profile-title">Профиль</h1>
    <div className="m-profile-main">
      <header className="m-profile-intro">
        <div className="m-avatar" data-avatar={learner.avatar}><WindCharacter animated={false} emotion="happy"/></div>
        <div><h2>{learner.name||"Гостевой профиль"}</h2>
          <p>{session.user?.email ?? (hasServer()?"Гостевой профиль":"Гостевой профиль · данные на устройстве")}</p></div>
        <button className="icon-button" aria-label="Редактировать профиль" onClick={onSettings}><Settings2 size={21}/></button>
      </header>
      {!session.user&&<div className="m-row m-auth-row">
        <button className="primary-button" onClick={()=>onAccount("register")}><UserRound size={18}/> Создать аккаунт</button>
        <button className="outline-button" onClick={()=>onAccount("login")}>Войти</button>
      </div>}
      <section className="m-progress" aria-label="Прогресс">
        <div><Sparkles size={18}/><strong>Уровень {level}</strong><span>{xp} XP</span></div>
        <progress value={value} max={range} aria-label="Опыт до следующего уровня"/>
        <small>До уровня {level+1} осталось {next-xp} XP</small>
        <div className="m-metrics"><span><BookOpen size={18}/><b>{summary.lessons}</b> уроков</span>
          <span><Medal size={18}/><b>{summary.tasks}</b> заданий</span><span><Flame size={18}/><b>{summary.streak}</b> дней подряд</span></div>
      </section>
      <section className="m-profile-section">
        <h2><Award size={22}/> Достижения</h2>
        {medals.length ? <ul className="m-medals">{[...new Set(medals)].map(title=><li key={title}><Medal size={17}/>{title}</li>)}</ul>:
          <div><ul className="m-medals"><li data-locked="true"><LockKeyhole size={19}/><span>Первые шаги</span></li></ul>
            <p>Пройди первый урок или симулятор, чтобы получить награду.</p></div>}
        <details><summary>Прогресс по направлениям</summary>
          {summary.byTopic.map(({title,done,total,practiceDone})=><div className="m-topic-progress" key={title}>
            <span>{title}</span><progress max={total} value={done} aria-label={title}/><span>{done}/{total}{practiceDone>0&&<small> · практикум {practiceDone}</small>}</span>
          </div>)}
        </details>
      </section>
    </div>
    <div className="m-profile-tools">
      <section className="m-profile-section">
        <h2><Target size={22}/> Цели</h2>
        <p>{goals[learner.goal]}{learner.score!==undefined ? " · диагностика "+learner.score+"/5" : ""}</p>
        {plan.goals.map(goal=><div className="m-topic-progress" key={goal.id}>
          <span>{goal.name}</span><progress max={goal.target} value={Math.min(goal.saved,goal.target)} aria-label={goal.name}/>
          <small>{formatCents(goal.saved)} из {formatCents(goal.target)}</small>
        </div>)}
        <div className="m-row"><button className="outline-button" onClick={onBudget}>Открыть финансы</button>
          <button className="m-text" onClick={onMeet}>{learner.started?"Пройти диагностику":"Познакомиться с WIND"}</button></div>
      </section>
      <section className="m-profile-section m-profile-menu" aria-label="Аккаунт и приложение">
        {!session.freeMvp && hasServer() && <button onClick={onPremium}><Sparkles size={20}/><span>Подписка <small>{session.subscription.premium?"Premium":"Free"}</small></span><ArrowRight size={17}/></button>}
        <button onClick={onSettings}><Settings2 size={20}/><span>Настройки WIND и уведомлений</span><ArrowRight size={17}/></button>
        <button onClick={()=>onAccount("privacy")}><ShieldCheck size={20}/><span>Документы и данные</span><ArrowRight size={17}/></button>
        <button onClick={()=>onAccount("feedback")}><span>Обратная связь</span><ArrowRight size={17}/></button>
        <InstallAction/>
        {session.user&&<button onClick={()=>onAccount("logout")}><span>Выйти из аккаунта</span><ArrowRight size={17}/></button>}
      </section>
    </div>
  </section>;
}

export function Preferences({learner,onLearner,preferences,onPreferences,enrich,onEnrich,analytics,onAnalytics,
  motion,onMotion,christmas,premium,onPremium}:{
  learner:Learner;onLearner:(next:Learner)=>void;preferences:WindPreferences;onPreferences:(next:WindPreferences)=>void;
  enrich:boolean;onEnrich:(value:boolean)=>void;analytics:boolean;onAnalytics:(value:boolean)=>void;
  motion:boolean;onMotion:(value:boolean)=>void;christmas:ReturnType<typeof useChristmasMode>;premium:boolean;onPremium:()=>void;
}) {
  return <div className="m-stack">
    <label className="knowledge-field">Имя или ник<input maxLength={32} value={learner.name}
      onChange={e=>onLearner({...learner,name:e.target.value})}/></label>
    <label className="knowledge-field">Аватар<select value={learner.avatar}
      onChange={e=>onLearner({...learner,avatar:Number(e.target.value)})}>{["Лайм","Золото","Мята","Сирень"].map((item,i)=><option key={item} value={i}>{item}</option>)}</select></label>
    <label className="knowledge-field">Цель обучения<select value={learner.goal} onChange={e=>onLearner({...learner,goal:e.target.value as Learner["goal"]})}>
      {topicIds.map(id=><option key={id} value={id}>{goals[id]}</option>)}</select></label>
    <h3>Тон WIND</h3><ToneOptions learner={learner} update={onLearner}/>
    {premium?<fieldset className="m-traits"><legend>Характер WIND</legend>
      {(Object.entries(traits) as [keyof Personality,string][]).map(([id,label])=><label key={id}>{label}<input type="range"
        min={0} max={100} value={learner.persona[id]} onChange={e=>onLearner({...learner,persona:{...learner.persona,[id]:Number(e.target.value)}})}/>
        <output>{learner.persona[id]}</output></label>)}</fieldset>:
      <button className="outline-button" onClick={onPremium}>Настроить характер с Premium</button>}
    <details className="knowledge-preview"><summary>Подсказки WIND</summary>
      {windSettings.filter(({id})=>["offerTasks","dailyReports","initiativeMessages","learningReminders"].includes(id)).map(({id,label})=>
        <label className="m-check" key={id}><input type="checkbox" checked={preferences[id]}
          onChange={e=>onPreferences({...preferences,[id]:e.target.checked})}/>{label}</label>)}
      <label className="m-check"><input type="checkbox" checked={preferences.assistantOff}
        onChange={e=>onPreferences({...preferences,assistantOff:e.target.checked})}/>Отключить помощника</label>
    </details>
    <h3>Анимации и данные</h3>
    <label className="m-check"><input type="checkbox" checked={motion} onChange={e=>onMotion(e.target.checked)}/>Уменьшить анимацию</label>
    <label className="knowledge-field">Новогоднее оформление<select value={christmas.mode}
      onChange={e=>christmas.setMode(e.target.value as typeof christmas.mode)}>
      <option value="auto">По сезону</option><option value="on">Включено</option><option value="off">Выключено</option>
    </select></label>
    <label className="m-check"><input type="checkbox" checked={enrich} onChange={e=>onEnrich(e.target.checked)}/>
      Учитывать мой журнал в рекомендациях и сводке WIND</label>
    <label className="m-check"><input type="checkbox" checked={analytics} onChange={e=>onAnalytics(e.target.checked)}/>
      Отправлять статистику использования без переписки и сумм операций</label>
  </div>;
}
