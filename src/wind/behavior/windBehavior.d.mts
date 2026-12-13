export type WindMove = "cloud" | "breeze" | "look" | "resting" | "travel" | "whirl" | "wave";
export type WindActivity = WindMove | "idle" | "off" | "engaged" | "reacting";
export const idlePauses: { min: number; range: number };
export function nextWindMove(previous?: WindMove, random?: () => number): WindMove;
export function windActivity(input: { enabled: boolean; visible: boolean; reduced: boolean; engaged: boolean;
  reacting: boolean; ambient: WindMove | "idle" }): WindActivity;
export const windSilhouette: string;
export function windHatAnchor(amount?: number, crest?: number): { x: number; y: number };
export function windContour(amount: number, crest?: number): string;
