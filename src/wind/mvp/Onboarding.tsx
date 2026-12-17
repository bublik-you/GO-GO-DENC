import { useState } from "react";
import { ArrowLeft, ArrowRight, Check, ChevronRight } from "lucide-react";
import { DialogSheet } from "../components/DialogSheet";
import { WindCharacter } from "../components/WindCharacter";
import { goals, levels, preset, tones, topics, topicIds, type Learner, type Topic } from "./model";
import type { ControlMode } from "../data/wind";

const quiz: {topic:Topic; text:string; choices:string[]; key:number; why:string}[] = [
  { topic:"budget", text:"До пятницы есть 2 000 ₽. На проезд нужно 300 ₽, на обеды — 800 ₽. Сколько остаётся?",
    choices:["900 ₽","1 200 ₽","1 100 ₽"], key:0, why:"Вычитаем обе обязательные траты. Остаётся 900 ₽." },
  { topic:"savings", text:"Где удобнее держать резерв на срочный ремонт?",
    choices:["В акциях одной компании","На счёте со свободным снятием","На вкладе без досрочного снятия"], key:1,
    why:"Деньги на срочные расходы важно получить быстро и без риска падения цены." },
  { topic:"economy", text:"Твой доход не изменился, а привычная корзина подорожала. Что с покупательной способностью?",
    choices:["Выросла","Осталась прежней","Снизилась"], key:2, why:"На тот же доход теперь можно купить меньше." },
  { topic:"habits", text:"Магазин даёт 10 минут на покупку со скидкой. Как понять, выгодна ли она?",
    choices:["Сверить цену и свой список покупок","Купить до конца акции","Ориентироваться на размер скидки"], key:0,
    why:"Таймер торопит. Пауза помогает проверить, нужна ли вещь и есть ли цена лучше." },
  { topic:"security", text:"Звонящий представился сотрудником банка и просит код из сообщения. Как поступишь?",
    choices:["Назову только часть кода","Завершу звонок и сам свяжусь с банком","Попрошу его назвать моё имя"], key:1,
    why:"Код нужно держать в секрете. Для проверки используй официальный номер банка." },
];

export function Onboarding({initial,onComplete,onClose}:{
  initial:Learner; onComplete:(learner:Learner,openLesson:boolean)=>void;onClose:()=>void;
}) {
  const [learner,set] = useState(initial);
  const [step,go] = useState(0);
  const [answers,record] = useState<number[]>([]);
  const [choice,choose] = useState<number>();
  const question = quiz[step-2];
  const weak = quiz.filter((q,i)=>answers[i] !== q.key).map(q=>q.topic);
  const suggested = weak.find(id=>id!=="budget") ?? [learner.goal,...learner.interests].find(id=>id!=="budget") ?? "savings";
  const finish = (full:boolean, open:boolean) => onComplete({...learner,started:true,name:learner.name.trim(),
    score:full ? quiz.length-weak.length : learner.score, weak:full ? weak : learner.weak},open);
  const skip = () => finish(false,false);
  const title = step===0 ? "Давай знакомиться" : step===1 ? "Как будем учиться?" : question ? "Проверка знаний" : "Твой первый маршрут";
  const progress = step < 2 ? "Знакомство · "+(step+1)+" из 2" : question ? "Вопрос "+(step-1)+" из 5" : "Результат";
  return <DialogSheet title={title} label={progress} onClose={onClose} className="dialog-sheet--meet">
    <div key={step} className="m-stack m-meet">
      <progress aria-label="Прогресс знакомства" max={8} value={step+1}/>
      {step===0 && <>
        <label className="knowledge-field">Как к тебе обращаться?
          <input value={learner.name} maxLength={32} placeholder="Имя или ник, можно пропустить" autoComplete="nickname"
            onChange={e=>set({...learner,name:e.target.value})}/>
        </label>
        <h3>С чем мне помочь в первую очередь?</h3>
        <div className="m-options">{topicIds.map(id=><button type="button" aria-pressed={learner.goal===id} key={id}
          onClick={()=>set({...learner,goal:id})}>{goals[id]} {learner.goal===id && <Check size={18}/>}</button>)}</div>
      </>}
      {step===1 && <>
        <h3>Твой опыт в финансах</h3>
        <div className="m-options m-choices">{levels.map((text,i)=><button key={text} aria-pressed={learner.level===i+1}
          onClick={()=>set({...learner,level:(i+1) as Learner["level"]})}>{text}</button>)}</div>
        <h3>Что интересно? Выбери несколько тем</h3>
        <div className="m-options m-choices">{topicIds.map(id=><button key={id} aria-pressed={learner.interests.includes(id)}
          onClick={()=>set({...learner,interests:learner.interests.includes(id)?learner.interests.filter(t=>t!==id):[...learner.interests,id]})}>{topics[id]}</button>)}</div>
        <h3>Как мне общаться с тобой?</h3>
        <ToneOptions learner={learner} update={set}/>
      </>}
      {question && <>
        <div className="m-question" aria-live="polite">
          <WindCharacter emotion={choice===undefined?"curious":choice===question.key?"celebrate":"thinking"} gesture="explain"/>
          <h3>{question.text}</h3>
        </div>
        <div className="m-options">{question.choices.map((text,i)=><button key={text} aria-pressed={choice===i}
          data-mark={choice===undefined?undefined:i===question.key?"yes":i===choice?"no":undefined}
          onClick={()=>{if(choice===undefined)choose(i)}} aria-disabled={choice!==undefined}>{text}
          {choice!==undefined&&i===question.key&&<Check size={18}/>}</button>)}</div>
        {choice!==undefined && <p className="m-response" role="status"><b>{choice===question.key?"Верно!":"Разберём вместе."}</b> {question.why}</p>}
      </>}
      {step===7 && <>
        <div className="m-question"><WindCharacter emotion="celebrate" effect="sun"/><h3>Верных ответов — {5-weak.length} из 5</h3></div>
        <p>Начнём с расчёта свободного остатка. Затем предлагаю тему «{topics[suggested]}». {weak.includes(suggested)?"Её стоит закрепить после проверки.":"Она поможет двигаться к цели."}</p>
        <p>После первого урока ты сможешь выбрать другую ветку.</p>
      </>}
      <div className="m-row">
        {step>0 && <button className="icon-button" aria-label="Назад" onClick={()=>{choose(undefined);record(answers.slice(0,Math.max(0,step-3)));go(step-1)}}><ArrowLeft size={18}/></button>}
        <button className="primary-button" disabled={!!question&&choice===undefined}
          onClick={()=>{
            if(step===7)return finish(true,true);
            if(question){record([...answers,choice!]);choose(undefined);}
            go(step+1);
          }}>{step===1?"Пройти 5 вопросов":step===6?"Мой результат":step===7?"Начать урок":"Дальше"}<ArrowRight size={18}/></button>
      </div>
      <button className="m-text" onClick={step===7?()=>finish(true,false):skip}>{step===7?"Сохранить и вернуться к WIND":step<2?"Пропустить знакомство":"Пропустить диагностику"}<ChevronRight size={16}/></button>
    </div>
  </DialogSheet>;
}

export function ToneOptions({learner,update}:{learner:Learner;update:(value:Learner)=>void}) {
  return <div className="m-options m-choices">{(Object.keys(tones) as ControlMode[]).map(tone=><button key={tone}
    aria-pressed={learner.tone===tone} onClick={()=>update({...learner,tone,persona:preset(tone)})}>{tones[tone]}</button>)}</div>;
}
