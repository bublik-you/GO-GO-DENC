import { exercises, exerciseById } from "../../wind-knowledge/catalog";
import { calculate } from "../../wind-knowledge/finance.mjs";
import type { Exercise, Difficulty, Operation } from "../../wind-knowledge/types";
import { localLedgerDate } from "../data/ledger";
import type { Course, Lesson } from "./model";
import { libraryLessonById } from "./library";
import { applyExerciseTemplate,interactionFor } from "./practiceTemplates.mjs";
import { recordSkill, type Format, type Skill } from "./skillProgress.mjs";

export type ReviewChoice = { lesson: Lesson; exercise: Exercise };
const quick = new Set(["choice","error","compare","purchase","calculator","cards","multiple","dialogue"]);
export function dueReviews(lessons: readonly Lesson[],course:Course,now:number) {
  return lessons.filter(lesson => course.done.includes(lesson.id) &&
    (course.skills[lesson.id]?.due ?? 0) <= now)
    .sort((a,b)=>(course.skills[a.id]?.due ?? 0)-(course.skills[b.id]?.due ?? 0));
}

export function classifyExercise(exercise:Exercise):Format {
  const format = exercise.activity.kind;
  const interaction = interactionFor(exercise.id);
  if (interaction) return interaction;
  if (format==="calculator") return "number";
  if (format==="cards") return "match";
  if (format==="plan") return "allocation";
  if (format==="market" || format==="exchange") return "model";
  if (format==="dialogue" || format==="purchase") return "story";
  if (format==="open") return "other";
  return format;
}

function numericalVariant(lesson:Lesson,target:Difficulty,n:number):Exercise | undefined {
  const original = exerciseById.get(lesson.tasks[0])!;
  const seed = n % 43;
  const total = 3000 + 100 * seed;
  const intro = target <= 2;
  let operation:Operation, prompt:string, figures:[string,number][], unit="₽";
  let explanation:string;
  switch (lesson.id) {
    case "budget-1":
    case "budget-2":
    case "budget-3":
      operation = "remaining"; figures=[["Доступно",total],["Обязательный платёж",550+25*seed]];
      if (!intro) figures.push(["Резерв",250+50*(seed%4)]);
      if (target>=4) figures.push(["Запланированная покупка",350]);
      prompt = "Сколько денег останется после всех указанных трат и отчислений?";
      explanation = "Вычти каждую сумму после строки «Доступно».";
      break;
    case "economy-1":
    case "savings-5":
      if (target<=2) {
        operation="price-index";figures=[["Сумма сегодня",total],["Инфляция за год, %",4+seed%9]];
        prompt="Сколько составит сегодняшняя покупательная способность этой суммы через год?";
        explanation="Раздели сумму на коэффициент роста цен за год.";
      } else {
        operation="compound";figures=[["Цена сейчас",total],["Условный рост в год, %",4+seed%9],["Лет",target-1]];
        prompt="Сколько будет стоить та же корзина после нескольких лет роста цен?";
        explanation="Умножь сегодняшнюю цену на коэффициент роста цен для каждого года.";
      }
      break;
    case "savings-1":
    case "savings-2":
      operation="remaining";figures=[["Цель",total],["Уже отложено",850+50*seed]];
      if (!intro) figures.push(["Будущий отдельный взнос",350 + 25 * seed]);
      if (target>=4) figures.push(["Второй будущий взнос",200]);
      prompt="Сколько ещё нужно отложить, чтобы достичь цели?";
      explanation="Вычти из цели уже отложенные средства и каждый указанный взнос.";
      break;
    case "budget-4":
      operation="loan-overpayment";figures=[["Получено",total],["Платёж в месяц",1050+50*seed],["Платежей",6+Number(!intro)*2],["Комиссия",intro?0:250]];
      prompt="Сколько заплатит заёмщик сверх полученной суммы?";
      explanation="Умножь платёж на число месяцев, прибавь комиссию и вычти полученную сумму.";
      break;
    case "savings-4":
      operation="compound";figures=[["Капитал",total],["Условная ставка в год, %",3+seed%8],["Срок, лет",intro?1:target-1]];
      prompt="Какой капитал получится с ежегодной капитализацией и без пополнений?";
      explanation="При капитализации проценты добавляются к основному капиталу после каждого года.";
      break;
    case "economy-2":
      operation="divide";figures=[["Разность спроса и предложения при нулевой цене",120+4*seed],["Уменьшение разности на 1 ₽",4+Number(!intro)*2]];
      prompt="При какой цене спрос и предложение совпадут?";
      explanation="Раздели исходную разность объёмов на её уменьшение при росте цены на рубль.";
      break;
    default: return;
  }
  const inputs = figures.map(([label,value])=>({label,value}));
  const expected = calculate(operation,inputs.map(row=>row.value));
  if (!Number.isFinite(expected) || expected < 0) return;
  return { ...original, id:"recall-"+lesson.id+"-"+target+"-"+seed, title:lesson.title,
    difficulty:target, situation:"Учебная ситуация. Все суммы и ставки условны.", prompt:prompt+" При необходимости округли до сотых.",
    activity:{kind:"calculator",operation,inputs,expected,unit}, reward:0, explanation:explanation+" Ответ — "+expected.toLocaleString("ru-RU")+" "+unit+".",
    hint:explanation, mistake:"Сверь порядок действий и проверь, какие числа относятся к вопросу." };
}

function libraryVariant(lesson:Lesson,skill:Skill|undefined):Exercise {
  const count=skill?.attempts??0;
  const difficulty=skill?.difficulty??lesson.difficulty??1;
  const recent=new Set(skill?.history.slice(-4).map(row=>row.task));
  const originals=lesson.tasks.map(id=>exerciseById.get(id)!);
  const numeric=originals.find(task=>task.activity.kind==="calculator");
  if(numeric?.activity.kind==="calculator" && (count%2===0 || difficulty>=3)) {
    const activity=numeric.activity;
    const factor=2+count%7;
    // Keep percentages, periods and denominators unchanged. The variant
    // starts from the same verified model with scaled quantities.
    const multiplier=activity.operation==="weighted-share" ? 1 : factor;
    const inputs=activity.inputs.map((input,index)=>({...input,value:(
      activity.operation==="compound" || activity.operation==="divide" || activity.operation==="product" || activity.operation==="break-even"
        ? index===0 : true
    ) ? input.value*multiplier : input.value}));
    if (activity.operation==="weighted-share") inputs[1].value+=5000*factor;
    const expected=calculate(activity.operation,inputs.map(input=>input.value));
    if(Number.isFinite(expected)&&expected>=0){
      const prompt=activity.operation==="break-even"?"Сколько изделий нужно продать для безубыточности при этих затратах?":numeric.prompt;
      return {...numeric,id:"recall-"+lesson.id+"-"+count,difficulty,
        prompt,situation:"Повтори расчёт с новыми учебными данными.",
        explanation:"При новых условиях результат — "+expected.toLocaleString("ru-RU")+" "+activity.unit+".",
        activity:{...activity,inputs,expected},reward:0};
    }
  }
  const eligible=originals.filter(exercise=>!recent.has(exercise.id));
  const ranked=[...(eligible.length?eligible:originals)].sort((a,b)=>Math.abs(a.difficulty-difficulty)-Math.abs(b.difficulty-difficulty));
  return {...ranked[0],reward:0};
}

export function reviewChoice(lesson:Lesson,skill:Skill|undefined):ReviewChoice {
  if(libraryLessonById.has(lesson.id)) return {lesson,exercise:libraryVariant(lesson,skill)};
  const target=skill?.difficulty ?? 1;
  const number=skill?.attempts ?? 0;
  const templates=numericalVariant(lesson,target,number);
  const recent=new Set(skill?.history.slice(-9).map(row=>row.task));
  const shared=new Set(lesson.concepts);
  const original=lesson.tasks.map(id=>exerciseById.get(id)!);
  const pool=exercises.filter(exercise=>quick.has(exercise.activity.kind)&&exercise.concepts.some(id=>shared.has(id)));
  const pick=(list:Exercise[])=>[...list].sort((a,b)=>Math.abs(a.difficulty-target)-Math.abs(b.difficulty-target));
  const changed=pick(pool.filter(item=>!recent.has(item.id)&&!lesson.tasks.includes(item.id)));
  const best = templates && (number % 2===0 || !changed.length) ? templates
    : changed[0] ?? templates ?? pick(original)[number%original.length];
  return {lesson,exercise:applyExerciseTemplate({...best,reward:0})};
}

export function recordReview(course:Course,review:ReviewChoice,correct:boolean,hint:boolean,now=Date.now()):Course {
  const {exercise,lesson}=review;
  const date=localLedgerDate(new Date(now));
  const skills=recordSkill(course.skills,lesson.id,{task:exercise.id,at:now,correct,hint,
    review:true,difficulty:exercise.difficulty,format:classifyExercise(exercise)});
  return {...course,skills,daily:correct?date:course.daily,days:correct&&!course.days.includes(date)?[...course.days,date]:course.days};
}
