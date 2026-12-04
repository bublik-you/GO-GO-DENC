export type WindIntent = "empty" | "urgent" | "private" | "redirect" | "greet" | "thanks" | "mood" | "identity"
  | "support" | "app" | "finance" | "follow-up";
export const windTextLimit: number;
export function cleanWindText(text: unknown): string;
export function classifyWindMessage(text: string, hasContext?: boolean): WindIntent;
export function localWindLine(intent: WindIntent | "clarify", turn?: number): string;
