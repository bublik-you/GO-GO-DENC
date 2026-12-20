export type Format = "choice"|"multiple"|"match"|"sequence"|"sort"|"number"|"allocation"|"story"|"model"|"compare"|"error"|"other";
export type Attempt = {task:string; correct:boolean; at:number; difficulty:1|2|3|4|5; format:Format; hint:boolean; review:boolean};
export type Skill = {history:Attempt[]; due:number; stage:number; difficulty:1|2|3|4|5; attempts:number; correct:number; hints:number; completed:string[];
  lastStudy?:number; lastReview?:number; repair:boolean};
export type Skills = Record<string,Skill>;
export function readSkills(input:unknown): Skills;
export function recordSkill(skills:Skills,id:string,attempt:Attempt): Skills;
export function mastery(progress?:Skill):number;
export function masteryLabel(score:number):string;
