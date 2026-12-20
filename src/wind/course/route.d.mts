export const root:string;
export const lessonIds:string[];
export const practiceIds:string[];
export function groupOf(id:string):string|undefined;
export function skillTitle(id:string):string;
export function unlockReason(done:readonly string[],id:string,premium:boolean):string;
export function canOpenSimulator(id:number,premium:boolean):boolean;
