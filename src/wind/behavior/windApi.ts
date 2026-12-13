import { readLessonPlan } from "../../wind-knowledge/lessonPlan.mjs";

export type WindApi = { url: string };
export type WindReply = { text: string; conceptIds: string[]; source?: "ai" | "library" | "local" };

export class WindServiceError extends Error {}

export async function connectWindApi(signal: AbortSignal): Promise<WindApi | undefined> {
  if (window.location.protocol === "file:") return;
  const response = await fetch(new URL("wind-service.json", document.baseURI), { signal, cache: "no-store" });
  if (!response.ok) return;
  const config = await response.json();
  if (typeof config.apiUrl !== "string") return;
  const url = new URL(config.apiUrl);
  const local = ["127.0.0.1", "localhost"].includes(url.hostname);
  if (url.protocol !== "https:" && !(local && url.protocol === "http:")) return;
  if (url.username || url.password || url.search || url.hash) return;
  const address = url.href.replace(/\/$/, "");
  const status = await fetch(`${address}/status`, { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]), credentials: "omit", cache: "no-store" });
  if (!status.ok) return;
  const data = await status.json();
  if (data.text !== true) return;
  return { url: address };
}

export async function callWind(api: WindApi, token: string, body: unknown, signal: AbortSignal): Promise<WindReply> {
  const response = await fetch(`${api.url}/chat`, {
    method: "POST", credentials: "omit", cache: "no-store", redirect: "error",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body), signal,
  });
  const data = await response.json();
  if (!response.ok) throw new WindServiceError(data?.error ?? "provider_unavailable");
  if (typeof data?.text !== "string" || !data.text.trim() || data.text.length > 700 || !Array.isArray(data.conceptIds)
    || data.conceptIds.some((id: unknown) => typeof id !== "string")) throw new WindServiceError("provider_unavailable");
  return { text: data.text, conceptIds: data.conceptIds, source: data.source };
}

export async function planWindLesson(token: string, concepts: string[], difficulty: number, signal: AbortSignal) {
  const limited = AbortSignal.any([signal, AbortSignal.timeout(6000)]);
  const api = await connectWindApi(limited);
  if (!api) return;
  const response = await fetch(api.url + "/lesson-plan", {
    method: "POST", credentials: "omit", cache: "no-store", redirect: "error", signal: limited,
    headers: { "Authorization": "Bearer " + token, "Content-Type": "application/json" },
    body: JSON.stringify({ concepts, difficulty }),
  });
  if (!response.ok) return;
  return readLessonPlan(await response.json());
}

const messages: Record<string, string> = {
  access_denied: "Код доступа не подошёл. Проверь его и попробуй снова.",
  daily_limit: "Дневной лимит ИИ исчерпан. Локальный чат доступен.",
  rate_limit: "Слишком много запросов. Попробуй чуть позже.",
  busy: "ИИ-сервис занят. WIND ответит из учебной базы.",
};

export function windErrorMessage(error: unknown) {
  const key = error instanceof WindServiceError ? error.message : error instanceof Error ? error.name : "";
  return messages[key] ?? "Не удалось связаться с ИИ-сервисом. Локальный чат доступен.";
}
