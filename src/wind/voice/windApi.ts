export type WindApi = { url: string; text: boolean; voice: boolean };
export type WindReply = { text: string; conceptIds: string[]; source?: "ai" | "library" | "local" };
export type VoiceReply = WindReply & { transcript: string; audio?: string; speakFailed?: boolean };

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
  const status = await fetch(`${address}/status`, { signal: AbortSignal.any([signal, AbortSignal.timeout(6000)]), credentials: "omit" });
  if (!status.ok) return;
  const data = await status.json();
  if (data.text !== true) return;
  return { url: address, text: true, voice: data.voice === true };
}

export async function callWind<T>(api: WindApi, path: string, token: string, body: unknown, signal: AbortSignal): Promise<T> {
  const response = await fetch(`${api.url}${path}`, {
    method: "POST", credentials: "omit", cache: "no-store", redirect: "error",
    headers: { "Authorization": `Bearer ${token}`, "Content-Type": "application/json" },
    body: JSON.stringify(body), signal,
  });
  const data = await response.json();
  if (!response.ok) throw new WindServiceError(data.error ?? "provider_unavailable");
  return data as T;
}

const messages: Record<string, string> = {
  access_denied: "Код доступа не подошёл. Проверь его и попробуй снова.",
  session_expired: "Голосовая сессия завершилась. Можно начать новую.",
  session_limit: "Лимит реплик в этой сессии исчерпан. Можно начать новую или написать WIND.",
  daily_limit: "Дневной лимит ИИ исчерпан. Локальный чат доступен.",
  rate_limit: "Слишком много запросов. Попробуй чуть позже.",
  busy: "Голосовой сервис занят. Можно попробовать ещё раз или написать WIND.",
  NotAllowedError: "Доступ к микрофону не разрешён. Можно продолжить в текстовом чате.",
  NotFoundError: "Микрофон не найден. Можно продолжить в текстовом чате.",
  unsupported: "Этот браузер не поддерживает голосовой режим. Текстовый чат доступен.",
};

export function windErrorMessage(error: unknown) {
  const key = error instanceof WindServiceError ? error.message : error instanceof Error ? error.name : "";
  return messages[key] ?? "Не удалось связаться с ИИ-сервисом. Локальный чат доступен.";
}
