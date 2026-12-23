export const styles: Record<string,string>;
export const habits: string[], aims: string[], emotions: string[], gestures: string[];
export function hasSecret(value:string):boolean;
export type Plan = {total:number;days?:number;fixed?:number};
export function budgetStep(message:string,previous?:Plan):{plan:Plan;result:string}|undefined;
