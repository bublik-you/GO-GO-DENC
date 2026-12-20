export function allocation(total:number,essential:number,reserve:number,flexible:number,target:number):{remaining:number; reaches:boolean; share:number};
export function purchasingPower(amount:number,annualPercent:number,years:number):{futureCost:number; real:number};
type Point={year:number;balance:number;principal:number};
export function growth(initial:number,deposit:number,rate:number,years:number):Point & {interest:number;timeline:Point[]};
export function loan(principal:number,rate:number,months:number,fee?:number,kind?:"annuity"|"declining"):{first:number;last:number;total:number;excess:number};
export function equilibrium(demand:number,supply:number):{price:number;quantity:number};
