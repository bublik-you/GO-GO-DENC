import { lazy, Suspense } from "react";
import { ArrowRight, Beaker, BookOpen, Check, MessageCircleQuestion } from "lucide-react";
import { exerciseById, scenarioById } from "../../wind-knowledge/catalog";
import { PracticeExercise } from "../../wind-knowledge/components/PracticeExercise";
import { TaskScreen } from "../../wind-knowledge/components/tasks/TaskScreen";
import { Sources } from "../../wind-knowledge/components/Sources";
import { FincultReadings } from "../../wind-knowledge/components/FincultMaterials";
import { readTaskDraft } from "../../wind-knowledge/taskState.mjs";
import { WindCharacter } from "../components/WindCharacter";
import { blockSources } from "../data/adaptiveContent";
import { advance, answer, withSession, type Course, type Lesson } from "./model";
import type { ModelName } from "./Models";
import { classifyExercise } from "./recall";
import { applyExerciseTemplate,interactionFor } from "./practiceTemplates.mjs";

const Model = lazy(()=>import("./Models").then(module=>({default:module.FinanceModel})));
const models:Record<string,ModelName> = {
  "budget-1":"budget", "budget-3":"budget", "budget-4":"loan", "budget-5":"loan",
  "economy-1":"inflation", "economy-2":"market", "savings-4":"saving", "savings-5":"inflation",
};
const visual:Record<string,{formula:string; sample?:string}> = {
  "budget-1":{formula:"Доступно − обязательные траты − резерв",sample:"3 000 ₽ − 600 ₽ − 400 ₽ = 2 000 ₽"},
  "budget-2":{formula:"Остаток = поступления − расходы"},
  "budget-3":{formula:"Расположи доходы и платежи по датам → проверь каждый промежуточный остаток"},
  "budget-4":{formula:"Переплата = все платежи и комиссии − полученная сумма"},
  "budget-5":{formula:"Сначала обязательные платежи → затем запас → остальные траты"},
  "economy-1":{formula:"Будущая цена = текущая цена × (1 + инфляция) ^ срок",sample:"100 ₽ × 1,25 = 125 ₽ за тетрадь"},
  "economy-2":{formula:"Объём спроса = объём предложения"},
  "economy-3":{formula:"Прибыль = выручка − затраты"},
  "economy-4":{formula:"Доход после налога = доход до налога − налог"},
  "economy-5":{formula:"Разные активы → разные источники риска"},
  "savings-1":{formula:"Ежемесячный взнос = остаток до цели ÷ число месяцев",sample:"8 000 ₽ ÷ 4 = 2 000 ₽ в месяц"},
  "savings-2":{formula:"Остаток до цели = сумма цели − накоплено"},
  "savings-3":{formula:"Проверь срок вывода → возможные потери → доступность при срочном расходе"},
  "savings-4":{formula:"Капитал = вклад × (1 + ставка за период) ^ число периодов"},
  "savings-5":{formula:"Реальный рост = коэффициент доходности ÷ коэффициент роста цен − 1"},
  "habits-1":{formula:"Пауза → проверка потребности → сравнение цены"},
  "habits-2":{formula:"Цена за единицу = цена набора ÷ количество предметов"},
  "habits-3":{formula:"Сравни будущие выгоды и предстоящие расходы"},
  "habits-4":{formula:"Первое впечатление → факт для проверки → сравнение вариантов"},
  "habits-5":{formula:"Отложи решение → вернись к списку покупок → оцени альтернативы"},
  "security-1":{formula:"Заверши разговор → сам свяжись с банком по знакомому каналу"},
  "security-2":{formula:"Уточни отправителя по знакомому контакту"},
  "security-3":{formula:"Защити устройство → разделяй доступы → обновляй приложения"},
  "security-4":{formula:"Ограничь доступ → проверь операции → сохрани сведения"},
  "security-5":{formula:"Защити доступ → используй официальный канал восстановления"},
};

export function FocusSteps({labels,index}:{labels:string[];index:number}) {
  return <aside className="focus-steps" aria-label="Этапы урока">
    <strong>WIND FOCUS</strong>
    <div className="focus-step-status"><span>{labels[index]}</span><span>{index+1} / {labels.length}</span></div>
    <progress max={labels.length} value={index+1} aria-label="Прогресс урока"/>
    <ol>{labels.map((label,i)=><li key={label} aria-current={i===index?"step":undefined}>
      {i<index?<Check size={17} aria-label="Пройдено"/>:<span aria-hidden="true">{i+1}</span>}{label}</li>)}</ol>
  </aside>;
}

type Props = {
  lesson: Lesson; course: Course; legacy: string[]; xp: number; reduced: boolean;
  onChange: (next: Course) => void; onClose: () => void; onAsk: (text: string) => void;
  onFinish: (earned: number, errors: number) => void;
};
export function LessonScreen({ lesson, course, legacy, xp, reduced, onChange, onClose, onAsk, onFinish }:Props) {
  const { id,title,concepts,article,example } = lesson;
  const session=course.sessions[id];
  const {step,checked,earned,errors,explore}=session;
  const exercise=step<0?undefined:applyExerciseTemplate(exerciseById.get(lesson.tasks[step])!);
  const activity=exercise?.activity;
  const scenario=activity?.kind==="story"?scenarioById.get(activity.scenario):undefined;
  const last=step===lesson.tasks.length-1;
  const model=lesson.model??models[id];
  const form=visual[id];
  const labels=["Введение",...(model?["Модель"]:[]),"Практика","Применение","Проверка"];
  const index=step<0?Number(!!explore&&!!model):step+1+Number(!!model);
  const markHelp=()=>{if(!session.hint)onChange(withSession(course,id,{hint:true}));};
  function next() {
    onChange(advance(course,id));
    if(last)onFinish(earned,errors);
  }
  function ask() {
    if(exercise)markHelp();
    // Send an educational concept prompt. The model adapter receives approved concept IDs only.
    onAsk("Объясни на примере тему «"+title+"». "+(exercise?.prompt ?? article));
  }
  return <TaskScreen key={id+"/"+step+"/"+Boolean(explore)} title={title} xp={xp} onBack={onClose} focus label={labels[index]}>
    <div className="focus-layout">
      <FocusSteps labels={labels} index={index}/>
      <div className="focus-main">
        {exercise&&activity?<PracticeExercise exercise={exercise}
          initialDraft={readTaskDraft(activity,session.draft,scenario)}
          restored={checked===undefined?undefined:{correct:true,earned:checked,improved:false,topicComplete:false}}
          showWind motionReduced={reduced} focus mistakes={session.attempts} onHint={markHelp}
          interaction={interactionFor(exercise.id)}
          onDraft={(_,value)=>onChange(withSession(course,id,{draft:readTaskDraft(activity,value,scenario)}))}
          onAttempt={(_,correct,draft)=>{
            const result=answer(course,lesson,correct,draft,legacy,{difficulty:exercise.difficulty,format:classifyExercise(exercise),hint:!!session.hint});
            onChange(result.course);
            return {earned:result.earned,improved:result.earned>0,topicComplete:false};
          }} nextLabel={last?"Завершить урок":"Следующее задание"} onNext={next} onChat={ask}/>
        : explore&&model ? <div className="focus-reading">
          <Suspense fallback={<p role="status">Открываю модель…</p>}><Model key={model} kind={model} draft={session.modelDraft} onChange={draft=>onChange(withSession(course,id,{modelDraft:draft}))}/></Suspense>
          <div className="focus-actions"><button className="outline-button" onClick={()=>onChange(withSession(course,id,{explore:false}))}>К объяснению</button>
            <button type="button" className="primary-button" onClick={next}>К практике <ArrowRight size={19} aria-hidden="true"/></button></div>
        </div> : <div className="focus-reading">
          <div className="focus-theory"><p>{article}</p>
            {form&&<div className="focus-formula"><strong>{form.formula}</strong>{form.sample&&<span>{form.sample}</span>}</div>}
            <div className="focus-example"><WindCharacter emotion="curious" gesture="explain" animated={!reduced}/>
              <div><h3>Пример</h3><p>{example}</p></div></div>
          </div>
          <div className="focus-actions">
            {model&&<button type="button" className="outline-button" onClick={()=>onChange(withSession(course,id,{explore:true}))}>
              <Beaker size={18} aria-hidden="true"/> Попробовать модель</button>}
            <button type="button" className="primary-button" onClick={next}>К практике <ArrowRight size={19} aria-hidden="true"/></button>
          </div>
          <Sources ids={lesson.sources??blockSources({concepts})}/>
          <FincultReadings concepts={concepts}/>
        </div>}
        {checked===undefined&&<button className="course-question" type="button" onClick={ask}>
          {exercise?<MessageCircleQuestion size={19} aria-hidden="true"/>:<BookOpen size={19} aria-hidden="true"/>} Спросить WIND
        </button>}
      </div>
    </div>
  </TaskScreen>;
}
