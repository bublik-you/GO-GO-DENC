import { useEffect,useMemo,useRef,useState } from "react";
import { ArrowRight, Banknote, Brain, Building2, CalendarCheck, ChartNoAxesCombined, CircleCheck, ClipboardList, CreditCard, Flag, Landmark, LibraryBig, LockKeyhole, Play, RotateCw, ShieldCheck, ShoppingBag, Sprout, TrendingUp, Wallet } from "lucide-react";
import { exerciseById } from "../../wind-knowledge/catalog";
import { PracticeExercise } from "../../wind-knowledge/components/PracticeExercise";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import { DialogSheet } from "../components/DialogSheet";
import { WindCharacter } from "../components/WindCharacter";
import { api,message } from "../mvp/client";
import type { Intent } from "../mvp/model";
import { localLedgerDate } from "../data/ledger";
import { available,courseSummary,migrateCourse,root,starters,withSession,type Course,type Lesson } from "./model";
import { FocusSteps,LessonScreen } from "./LessonScreen";
import { dueReviews,recordReview,reviewChoice,type ReviewChoice } from "./recall";
import { canOpenSimulator,groupOf,skillTitle,unlockReason } from "./route.mjs";
import { interactionFor } from "./practiceTemplates.mjs";
import { mastery,masteryLabel } from "./skillProgress.mjs";
import { CloudShape,TreeArt } from "./TreeArt";
import { libraryGroupById,libraryGroups,libraryLessons } from "./library";
import "./course.css";
import "./focus.css";

const icons=[Banknote,Wallet,ClipboardList,Sprout,Brain,Landmark,CreditCard,ShieldCheck,
  ChartNoAxesCombined,TrendingUp,LibraryBig,Building2];
const workshopTitles:Record<string,string> = { "habits-1":"Разбор импульсивной покупки" };
const simulations=[
  {id:0,title:"Доживи до зарплаты",Icon:Wallet},
  {id:1,title:"Хочу или надо",Icon:ShoppingBag},
  {id:2,title:"Путь к финансовой цели",Icon:Flag},
] as const;
const empty:string[]=[];
type Props = {
  course:Course; onChange:(course:Course)=>void; intent:Intent; premium:boolean; reduced:boolean;
  onSimulator:(id:0|1|2)=>void; onPremium:()=>void; onLibrary:()=>void; onAsk:(text:string)=>void;
  autoStart:boolean; onStarted:()=>void; legacy?:string[]; xp?:number;
};
type CourseResult={earned:number;errors:number;id:string};
type ReviewSession={choice:ReviewChoice;success:boolean;hint:boolean};
const day=86_400_000;

export function CoursePage({course,intent,premium,reduced,onChange,onLibrary,onPremium,onAsk,onSimulator,
  autoStart,onStarted,legacy=empty,xp}:Props) {
  const [paid,setPaid]=useState<Lesson[]>();
  const [failure,setFailure]=useState("");
  const [attempt,retry]=useState(0);
  const [branch,setBranch]=useState<string>();
  const [lessonId,setLessonId]=useState<string>();
  const [review,setReview]=useState<ReviewSession>();
  const [result,setResult]=useState<CourseResult>();
  const [clock,setClock]=useState(Date.now);
  const recommendedRef=useRef<HTMLButtonElement>(null);
  const shown=useRef(false);
  const started=useRef(false);

  useEffect(()=>{
    if(!premium){setPaid(undefined);setFailure("");return;}
    const controller=new AbortController();
    const signal=AbortSignal.any([controller.signal,AbortSignal.timeout(8500)]);
    setFailure("");
    void api<Lesson[]>("premium/course",undefined,signal).then(lessons=>{
      if(!Array.isArray(lessons)||!lessons.length||lessons.some(lesson=>!lesson?.tasks?.every(task=>exerciseById.has(task)))) {
        throw new Error("invalid_course");
      }
      if(!signal.aborted)setPaid(lessons);
    }).catch(error=>{if(!controller.signal.aborted)setFailure(message(error));});
    return ()=>controller.abort();
  },[premium,attempt]);

  useEffect(()=>{
    if(!premium||!paid||!legacy.length)return;
    const migrated=migrateCourse(course,legacy,paid);
    if(migrated!==course)onChange(migrated);
  },[premium,paid,course,legacy,onChange]);

  useEffect(()=>{
    const refresh=()=>setClock(Date.now());
    const timer=window.setInterval(refresh,30_000);
    window.addEventListener("focus",refresh);
    return ()=>{clearInterval(timer);window.removeEventListener("focus",refresh);};
  },[]);

  const practice=useMemo(()=>premium&&paid?[...starters,...paid]:starters,[premium,paid]);
  const lessons=useMemo(()=>[...practice,...libraryLessons],[practice]);
  const find=(id:string)=>lessons.find(lesson=>lesson.id===id);
  const summary=courseSummary(course,intent,premium);
  const next=find(summary.id);
  const current=lessonId&&find(lessonId);
  const total=xp??summary.xp;
  const now=Math.max(clock,Date.now());
  const due=dueReviews(lessons,course,now);
  const nextLabel=course.sessions[summary.id]?"Продолжить урок":course.done.includes(summary.id)?"Повторить урок":"Начать урок";

  function open(id:string){
    if(!find(id)||!available(course,id,premium))return;
    setBranch(undefined);setResult(undefined);setLessonId(id);
    onChange(withSession(course,id));
  }
  useEffect(()=>{
    if(!autoStart){started.current=false;return;}
    if(started.current||!next&&!failure)return;
    started.current=true;
    if(next)open(next.id);
    onStarted();
  });
  useEffect(()=>{
    if(shown.current||autoStart||!next)return;
    const frame=requestAnimationFrame(()=>{
      shown.current=true;
      if(recommendedRef.current?.getBoundingClientRect().bottom
          && recommendedRef.current.getBoundingClientRect().bottom>window.innerHeight-110) {
        recommendedRef.current.scrollIntoView({block:"center",behavior:reduced?"instant":"smooth"});
      }
    });
    return ()=>cancelAnimationFrame(frame);
  },[autoStart,next,reduced]);

  function simulate(id:0|1|2) {
    setResult(undefined);
    if(!canOpenSimulator(id,premium))onPremium();
    else onSimulator(id);
  }
  function reviewLesson(lesson:Lesson) {
    setResult(undefined);setBranch(undefined);
    setReview({choice:reviewChoice(lesson,course.skills[lesson.id]),success:false,hint:false});
  }
  const finished=result&&find(result.id);
  const reviewResult=review&&course.skills[review.choice.lesson.id];
  const dueAfter=finished&&due.some(lesson=>lesson.id===finished.id);
  const selectedTopic=groupOf(summary.id);
  const selectedGroup=branch&&libraryGroupById.get(branch);
  const groupPractice=branch?practice.filter(lesson=>groupOf(lesson.id)===branch):[];
  const morePractice=branch&&["group_02","group_03","group_04","group_05","group_06","group_07","group_08",
    "group_09","group_10","group_11","group_12"].includes(branch);
  function rows(items:Lesson[],workshop=false){
    return items.map(lesson=>{
      const {id,title}=lesson;
      const reason=unlockReason(course.done,id,premium);
      const done=course.done.includes(id);
      const session=course.sessions[id];
      const skill=course.skills[id];
      const score=mastery(skill);
      const scheduled=due.includes(lesson);
      return <div key={id} className="course-branch-entry">
        <button type="button" className="course-row" disabled={!!reason} onClick={()=>open(id)}>
          <span><b>{workshop?workshopTitles[id]??title:title}</b><small>{reason || (session?"Продолжить":done?masteryLabel(score)+" · "+score+"/100":workshop?skillTitle(id):"3 задания")}</small></span>
          {reason?<LockKeyhole size={18}/>:done?<CircleCheck size={20}/>:<ArrowRight size={18}/>}
        </button>
        {scheduled&&<button type="button" className="course-recall" onClick={()=>reviewLesson(lesson)}><RotateCw size={16}/>Повторить навык</button>}
        {done&&skill&&!scheduled&&<small className="course-next-review">Повторение {new Date(skill.due).toLocaleDateString("ru-RU")}</small>}
      </div>;
    });
  }
  const completedLessons=lessons.filter(lesson=>course.done.includes(lesson.id));
  const dayIndex=Math.floor(Date.parse(localLedgerDate())/day);
  const daily=due[0]??completedLessons[dayIndex%completedLessons.length];
  const dailyDone=course.daily===localLedgerDate();
  return <section className="course-board" aria-labelledby="course-title">
    <header className="course-head"><div><h1 id="course-title">Обучение</h1><p>{summary.curriculumDone} / {summary.curriculumTotal} уроков базы</p></div>
      <button type="button" aria-label="Библиотека WIND" onClick={onLibrary}><LibraryBig size={20} aria-hidden="true"/> Библиотека</button>
    </header>
    <div className="course-body">
      <section className="course-tree" aria-label="Облачное древо навыков">
        <TreeArt/>
        <header className="cloud-intro"><div><p>Облачное древо</p><h2>Твой маршрут</h2></div>
          <WindCharacter emotion="curious" gesture="point" animated={!reduced}/>
        </header>
        <ol className="cloud-nodes">
          {libraryGroups.map((group,index)=>{
            const {title,done,total,practiceDone}=summary.byTopic[index];
            const Icon=icons[index];
            const selected=selectedTopic===group.id;
            const active=selected&&!!course.sessions[summary.id];
            const repeats=due.filter(lesson=>groupOf(lesson.id)===group.id);
            const state=active?"active":selected?"recommended":done===total?"complete":"available";
            return <li key={group.id} className="cloud-stop" data-state={state}>
              <button type="button" className="course-node" data-current={selected||undefined} data-completed={done>0||practiceDone>0||undefined}
                ref={selected?recommendedRef:undefined} aria-current={selected?"step":undefined}
                aria-label={title+", пройдено "+done+" из "+total}
                onClick={()=>setBranch(group.id)}>
                <CloudShape/><Icon size={22} strokeWidth={1.85} aria-hidden="true"/>
                <span>{title}<small>{active?"В процессе":selected&&done===0?"Следующий шаг":done+" из "+total}</small></span>
                {done>0||practiceDone>0?<CircleCheck className="cloud-state" size={18} aria-label="Есть пройденные квесты"/>:null}
              </button>
              {!!repeats.length&&<button type="button" className="course-recall" onClick={()=>reviewLesson(repeats[0])}
                aria-label={"Повторить навык "+skillTitle(repeats[0].id)}>
                <RotateCw size={16} aria-hidden="true"/> Повторить{repeats.length>1&&<span>{repeats.length}</span>}
              </button>}
            </li>;
          })}
          <li className="cloud-stop cloud-challenge"><button type="button" className="course-node" onClick={()=>simulate(0)}>
            <CloudShape/><Flag size={22} aria-hidden="true"/><span>Доживи до зарплаты<small>Финансовое испытание</small></span><Play size={16} aria-hidden="true"/>
          </button></li>
        </ol>
      </section>
      <div className="course-panel">
        <section className="course-next" aria-label="Следующий шаг от WIND">
          <div className="course-advice"><WindCharacter emotion="happy" gesture="point" animated={!reduced}/>
            <div><span>WIND рекомендует</span><h2>{next?.title??summary.title}</h2></div>
          </div>
          <p>{summary.reason}</p>
          {next&&<button type="button" className="primary-button" onClick={()=>open(summary.id)}>{nextLabel}<ArrowRight size={19} aria-hidden="true"/></button>}
          {premium&&!paid&&(failure?<div role="alert">{failure} <button type="button" className="outline-button" onClick={()=>retry(attempt+1)}>Повторить загрузку</button></div>
            :<span role="status">Загружаю уроки Premium…</span>)}
        </section>
        {daily&&<button type="button" className="course-row course-daily" onClick={()=>reviewLesson(daily)}>
          <CalendarCheck size={21} aria-hidden="true"/><span>Задание дня<small>{dailyDone?"Выполнено · можно повторить":"Закрепи один навык"}</small></span>
          {dailyDone?<CircleCheck size={18}/>:<ArrowRight size={18}/>}
        </button>}
        <section className="course-games" aria-label="Симуляторы">
          <h2>Симуляторы</h2>
          {simulations.map(({id,title,Icon})=>{
            const locked=!canOpenSimulator(id,premium);
            return <button type="button" key={id} className="course-row" onClick={()=>simulate(id)}>
              <Icon size={21} aria-hidden="true"/><span>{title}</span>
              {locked?<small><LockKeyhole size={13} aria-hidden="true"/> Premium</small>:<Play size={16} fill="currentColor" aria-hidden="true"/>}
            </button>;
          })}
        </section>
      </div>
    </div>
    {selectedGroup&&<DialogSheet title={selectedGroup.title} onClose={()=>setBranch(undefined)}>
      <div className="course-branch">
        <h3 className="library-heading">Уроки направления</h3>
        {rows(libraryLessons.filter(lesson=>lesson.group===selectedGroup.id))}
        {(groupPractice.length>0||morePractice)&&<details className="knowledge-preview library-workshop"
          open={groupPractice.some(lesson=>lesson.id===summary.id)||undefined}>
          <summary>Практикум WIND</summary>
          {rows(groupPractice,true)}
          {!premium&&morePractice&&<button type="button" className="course-row" onClick={()=>{setBranch(undefined);onPremium();}}>
            <LockKeyhole size={19} aria-hidden="true"/><span>Продвинутый практикум<small>Открывается с WIND Premium</small></span><ArrowRight size={18}/>
          </button>}
          {premium&&!paid&&<p role="status">{failure||"Загружаю продолжение…"}</p>}
        </details>}
      </div>
    </DialogSheet>}
    {current&&course.sessions[current.id]&&<LessonScreen lesson={current} course={course} onChange={onChange}
      legacy={legacy} xp={total} reduced={reduced} onAsk={onAsk} onClose={()=>setLessonId(undefined)}
      onFinish={(earned,errors)=>{setLessonId(undefined);setResult({earned,errors,id:current.id});}}/>}
    {result&&<DialogSheet title="Урок пройден" onClose={()=>setResult(undefined)}>
      <div className="course-result knowledge-stack">
        <WindCharacter emotion="celebrate" effect="sun" gesture="wave" animated={!reduced}/>
        <h3>{result.earned?"+"+result.earned+" XP":"Повторение завершено"} · 3 из 3</h3>
        <p>{skillTitle(result.id)} · {masteryLabel(mastery(course.skills[result.id]))}</p>
        <div className="knowledge-note"><strong>{next?.title??summary.title}</strong><p>{summary.reason}</p></div>
        {dueAfter&&<button type="button" className="course-recall" onClick={()=>reviewLesson(finished)}><RotateCw size={16}/> Закрепить один навык</button>}
        <button type="button" className="primary-button" onClick={()=>setResult(undefined)}>К древу навыков</button>
        {(summary.freeComplete||result.id===root)&&<button type="button" className="outline-button" onClick={()=>simulate(0)}>
          Доживи до зарплаты <Play size={16} aria-hidden="true"/></button>}
      </div>
    </DialogSheet>}
    {review&&<TaskScreen title={skillTitle(review.choice.lesson.id)} label="WIND RECALL" xp={total} onBack={()=>setReview(undefined)} focus>
      <div className="focus-layout"><FocusSteps labels={["Закрепление"]} index={0}/>
        <div className="focus-main">
          {review.success&&<p className="focus-recall-status" role="status">{reviewResult?.due&&reviewResult.due>now?
            "Повторение запланировано на "+new Date(reviewResult.due).toLocaleDateString("ru-RU")+".":"Закрепи навык самостоятельно в следующей попытке."}</p>}
          <PracticeExercise key={review.choice.exercise.id} exercise={review.choice.exercise} interaction={interactionFor(review.choice.exercise.id)} showWind motionReduced={reduced} focus onDraft={()=>{}}
            onHint={()=>setReview({...review,hint:true})} onAttempt={(_,correct)=>{
              onChange(recordReview(course,review.choice,correct,review.hint));
              if(correct)setReview({...review,success:true});
              return {earned:0,improved:correct,topicComplete:false};
            }} nextLabel="К древу навыков" onNext={()=>setReview(undefined)}
            onChat={()=>onAsk("Объясни учебное понятие «"+review.choice.lesson.title+"» на жизненном примере.")}/>
          {!review.success&&<button type="button" className="course-question" onClick={()=>setReview(undefined)}>Повторить позже</button>}
          {review.success&&reviewResult&&reviewResult.due<now+day&&<button className="course-question" type="button"
            onClick={()=>reviewLesson(review.choice.lesson)}>Другой пример</button>}
        </div>
      </div>
    </TaskScreen>}
  </section>;
}
