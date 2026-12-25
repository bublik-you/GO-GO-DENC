import plan from "./plans.json";

// The guest journal stays on the device. Signed-in data lives in memory and on
// the same-origin server, never in the browser's guest journal or service worker.
export type Snapshot = Record<string, string>;
export type Session = {
  user: null | {id: string; email: string};
  state: Snapshot;
  revision: number;
  price: number;
  subscription: {premium: boolean; until?: string; renew?: boolean; requested?: boolean};
  testPayments: boolean;
  ai: boolean;
  freeMvp?: boolean;
};
export const guest: Session = { user: null, state: {}, revision: 0, price: plan.price, subscription: {premium: false}, testPayments: false, ai: false };
let userId = "";
let revision = 0;
let state: Snapshot = {};
let baseline: Snapshot = {};
let pending: Promise<boolean> | undefined;
let timer = 0;
let connected = false;
export type SessionStatus = "not_checked" | "static" | "connected" | "network" | "timeout" | "invalid_response" | "denied";
let sessionStatus:SessionStatus="not_checked";
export const getSessionStatus = () => sessionStatus;
let syncError = "";
const syncEvent = "wind-sync";

export function message(reason: unknown) {
  const details: Record<string, string> = {
    auth: "Сессия истекла. Войди снова.",
    invalid_credentials: "Проверь почту и пароль.",
    email_exists: "Этот адрес уже занят. Попробуй войти.",
    invalid_email: "Проверь адрес электронной почты.",
    weak_password: "Нужно не меньше 10 символов.",
    consent_required: "Проверь согласие на обработку данных.",
    invalid_state: "Проверь размер и формат записей.",
    revision_conflict: "Эта запись изменилась в другом окне. Сохрани копию перед обновлением.",
    premium_required: "Для этого действия нужен активный Premium.",
    rate_limit: "Слишком много попыток. Попробуй через минуту.",
    invalid_feedback: "Проверь длину сообщения.",
    test_disabled: "Тестовый режим отключён.",
  };
  return (reason instanceof Error && details[reason.message]) || "Сервер недоступен. Проверь подключение и повтори попытку.";
}

function request(path: string, method: string, body?: unknown, signal?: AbortSignal, keepalive = false) {
  return fetch(new URL("api/" + path, document.baseURI), {
    method, signal: signal ?? AbortSignal.timeout(10_000), credentials: "same-origin", cache: "no-store",
    redirect: "error", keepalive,
    headers: { ...(body !== undefined ? {"Content-Type": "application/json"} : {}), ...(userId ? {"X-User-Id": userId} : {}) },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });
}
export const apiFetch = (path: string, body: unknown, signal?: AbortSignal) => request(path, "POST", body, signal);
async function parse<T>(response: Response): Promise<T> {
  const value = response.status === 204 ? {} : await response.json();
  if (!response.ok) throw new Error(value.error || "unavailable");
  return value;
}
export async function api<T>(path: string, body?: unknown, signal?: AbortSignal): Promise<T> {
  return parse<T>(await request(path, body === undefined ? "GET" : "POST", body, signal));
}
export const signedIn = () => Boolean(userId);
export const hasServer = () => connected;
export async function bootstrap() {
  if (location.protocol === "file:" || location.hostname.endsWith(".github.io")) { sessionStatus="static"; return guest; }
  try {
    const data = await api<Session>("session", undefined, AbortSignal.timeout(4500));
    if (!data || !("user" in data) || typeof data.price !== "number") { sessionStatus="invalid_response"; return guest; }
    connected = true;
    sessionStatus="connected";
    if (data.user) {
      userId = data.user.id;
      revision = data.revision;
      state = {...data.state};
      baseline = {...state};
    }
    return data;
  } catch (reason) {
    sessionStatus=reason instanceof Error && (reason.name==="TimeoutError" || reason.name==="AbortError") ? "timeout" :
      reason instanceof Error && ["origin_denied","auth"].includes(reason.message) ? "denied" :
      reason instanceof SyntaxError ? "invalid_response" : "network";
    return guest;
  }
}

const changed = () => Object.keys({...baseline, ...state}).filter((key) => baseline[key] !== state[key]);
function schedule() {
  window.clearTimeout(timer);
  timer = window.setTimeout(flush, 170);
}
function report(text = "") {
  syncError = text;
  window.dispatchEvent(new Event(syncEvent));
}
export const getSyncError = () => syncError;
export function subscribeSync(callback: () => void) {
  window.addEventListener(syncEvent, callback);
  return () => window.removeEventListener(syncEvent, callback);
}

async function commit() {
  let retried = false;
  while (changed().length) {
    const snapshot = {...state};
    try {
      const body = {state: snapshot, revision};
      const response = await request("state", "PUT", body, undefined, new Blob([JSON.stringify(body)]).size < 60_000);
      const result = await parse<{revision:number}>(response);
      revision = result.revision;
      baseline = snapshot;
    } catch (reason) {
      if (!(reason instanceof Error && reason.message === "revision_conflict") || retried) throw reason;
      // Concurrent changes to different records can be merged. Never silently
      // choose a winner if two sessions edited the same record.
      const current = await api<Session>("session");
      if (current.user?.id !== userId) throw new Error("auth");
      const edited = changed();
      if (edited.some((key) => current.state[key] !== baseline[key] && current.state[key] !== state[key])) throw reason;
      const merged = {...current.state};
      for (const key of edited) {
        if (key in state) merged[key] = state[key];
        else delete merged[key];
      }
      state = merged;
      baseline = current.state;
      revision = current.revision;
      retried = true;
      window.dispatchEvent(new StorageEvent("storage", { key: null }));
    }
  }
  report();
  return true;
}
export async function flush(): Promise<boolean> {
  window.clearTimeout(timer);
  if (!userId) return true;
  if (!pending) pending = commit().catch((err) => { report(message(err)); return false; }).finally(() => { pending = undefined; });
  return pending;
}
export function attachSync() {
  const save = () => { if (document.hidden) void flush(); };
  const retry = () => { void flush(); };
  const leave = (e: BeforeUnloadEvent) => {
    if (userId && changed().length) {
      void flush();
      e.preventDefault();
      e.returnValue = true;
    }
  };
  const channel = typeof BroadcastChannel !== "undefined" ? new BroadcastChannel("denc-auth") : null;
  if (channel) channel.onmessage = () => location.reload();
  window.addEventListener("online", retry);
  window.addEventListener("beforeunload", leave);
  document.addEventListener("visibilitychange", save);
  return () => {
    channel?.close();
    window.removeEventListener("online", retry);
    window.removeEventListener("beforeunload", leave);
    document.removeEventListener("visibilitychange", save);
  };
}
export function restartSession() {
  if (typeof BroadcastChannel !== "undefined") {
    const channel = new BroadcastChannel("denc-auth");
    channel.postMessage("refresh");
    channel.close();
  }
  location.reload();
}
export const profileStore = {
  keys() {
    if (userId) return Object.keys(state);
    try { return Object.keys(localStorage); }
    catch { return []; }
  },
  getItem(key: string) {
    if (userId) return state[key] ?? null;
    try { return localStorage.getItem(key); }
    catch { return null; }
  },
  setItem(key:string, value:string) {
    if (!userId) { localStorage.setItem(key, value); return; }
    if (state[key] === value) return;
    state[key] = value;
    schedule();
  },
  removeItem(key:string) {
    if (!userId) { localStorage.removeItem(key); return; }
    delete state[key];
    schedule();
  },
};
export function exportState():Snapshot {
  const records:Snapshot = {};
  for (const key of profileStore.keys()) {
    if (/^denc\.(?:ledger|mvp|learning|finance|mentor|wind|lessons|transactions|app|budget)\./.test(key)
        && key !== "denc.app.christmasMode") records[key] = profileStore.getItem(key)!;
  }
  return records;
}
export function downloadState() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(exportState(), null, 2)], {type:"application/json"}));
  const link = document.createElement("a");
  link.href = url;
  link.download = "wind-profile.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function clearGuest() {
  if (userId) return;
  for (const key of profileStore.keys()) if (key.startsWith("denc.")) localStorage.removeItem(key);
  indexedDB.deleteDatabase("denc-learning");
  restartSession();
}
type EventName = "first_launch"|"diagnosis"|"wind_first"|"first_lesson"|"simulator"|"first_operation"|"premium_view"|"return"|"free_complete"|"task"|"wind";
export function visitorId() {
  try {
    const id = localStorage.getItem("wind-visitor") ?? crypto.randomUUID();
    localStorage.setItem("wind-visitor", id);
    return id;
  } catch { return undefined; }
}
export function track(name: EventName, once = false) {
  if (!connected) return;
  try {
    if (profileStore.getItem("denc.mvp.analytics") !== "true") return;
    const key = "denc.mvp.event." + name;
    if (once && profileStore.getItem(key)) return;
    if (once) profileStore.setItem(key, "true");
    void api("event", {name, visitor: visitorId()}).catch(() => undefined);
  } catch { /* Optional, anonymous metrics must never interrupt a lesson. */ }
}
