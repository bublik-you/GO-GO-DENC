import { readControlMode, type ControlMode } from "../data/wind";
export const topics = {
  budget: "Личные финансы", economy: "Экономика", savings: "Накопления",
  habits: "Психология денег", security: "Безопасность",
};
export type Topic = keyof typeof topics;
export const topicIds = Object.keys(topics) as Topic[];
export const goals: Record<Topic,string> = {
  budget: "Планировать расходы", economy: "Понимать экономику", savings: "Накопить на цель",
  habits: "Покупать осознанно", security: "Защитить деньги",
};
export const tones: Record<ControlMode, string> = {
  supportive: "С поддержкой", demanding: "Нейтрально", maximum: "Требовательно",
};
export type Intent = {goal:Topic;interests:Topic[];weak:Topic[];level:1|2|3;habit?:Topic;habitReason?:string};
export type Personality = {friendliness:number;strictness:number;humor:number;emotion:number;detail:number;initiative:number};
export const traits: Record<keyof Personality,string> = {
  friendliness:"Дружелюбие", strictness:"Строгость", humor:"Юмор",
  emotion:"Эмоциональность", detail:"Подробность", initiative:"Инициативность",
};
export function preset(tone:ControlMode):Personality {
  return tone === "supportive" ? {friendliness:90,strictness:15,humor:65,emotion:80,detail:45,initiative:65}
    : tone === "demanding" ? {friendliness:55,strictness:50,humor:15,emotion:30,detail:55,initiative:35}
    : {friendliness:45,strictness:85,humor:10,emotion:35,detail:80,initiative:80};
}
export type Learner = Intent & {
  name:string;tone:ControlMode;persona:Personality;started:boolean;score?:number;avatar:number;
};
export function initialLearner(tone:ControlMode = "supportive"):Learner {
  return {name:"",goal:"budget",level:1,interests:[],weak:[],tone,persona:preset(tone),started:false,avatar:0};
}
export function readLearner(value:unknown):Learner {
  const row = value as Partial<Learner> | null;
  const tone = readControlMode(row?.tone);
  const learner = initialLearner(tone);
  if (!row) return learner;
  for (const key of Object.keys(learner.persona) as (keyof Personality)[]) {
    const n = row.persona?.[key];
    if (typeof n === "number" && n >= 0 && n <= 100) learner.persona[key] = n;
  }
  return {...learner, started: row.started === true, name: typeof row.name === "string" ? row.name.slice(0,32) : "",
    avatar: [1,2,3].includes(row.avatar!) ? row.avatar! : 0,
    level: row.level === 2 || row.level === 3 ? row.level : 1,
    goal: row.goal && topicIds.includes(row.goal) ? row.goal : "budget",
    interests:topicIds.filter(k=>Array.isArray(row.interests) && row.interests.includes(k)),
    weak:topicIds.filter(k=>Array.isArray(row.weak) && row.weak.includes(k)),
    score:typeof row.score === "number" && row.score >= 0 && row.score <= 5 ? row.score : undefined,
  };
}
export type Games = {done:number[];report:string};
export function readGames(v:unknown):Games {
  const row = v as Partial<Games>;
  return {done:[0,1,2].filter(i=>Array.isArray(row?.done) && row.done.includes(i)),report:typeof row?.report==="string"?row.report.slice(0,3000):""};
}
export const rewards = { simulator: 50, perLevel: 200 };
export const levels = ["Начинаю", "Знаю основы", "Есть опыт"];
