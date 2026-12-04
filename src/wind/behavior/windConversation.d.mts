export type WindIntent = "empty" | "urgent" | "private" | "redirect" | "greet" | "thanks" | "mood" | "identity"
  | "support" | "farewell" | "practice" | "app" | "finance" | "follow-up";
export type WindFollowUp = "short" | "example" | "detail" | "use" | "source" | "mistake";
export const windTextLimit: number;
export function cleanWindText(text: unknown): string;
export function normalizeWindMessage(text: string): string;
export function windFollowUp(text: string): WindFollowUp | undefined;
export function classifyWindMessage(text: string, hasContext?: boolean): WindIntent;
export function localWindLine(intent: WindIntent | "clarify", turn?: number): string;
