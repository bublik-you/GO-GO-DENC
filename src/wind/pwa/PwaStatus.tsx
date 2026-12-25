/// <reference types="vite/client" />
import { useEffect, useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";
import { DialogSheet } from "../components/DialogSheet";
import { flush } from "../mvp/client";
import "./pwa.css";

type InstallPrompt = Event & { prompt(): Promise<unknown> };
const native = (window as Window & { Capacitor?: { isNativePlatform(): boolean } }).Capacitor?.isNativePlatform();
function getServiceWorker() {
  try { return navigator.serviceWorker; }
  catch { return undefined; }
}
const serviceWorker = import.meta.env.PROD && !native && window.isSecureContext && /^https?:$/.test(location.protocol)
  ? getServiceWorker() : undefined;

export function hasServiceWorkerController() {
  try { return Boolean(getServiceWorker()?.controller); }
  catch { return false; }
}

let prompt: InstallPrompt | undefined;
if (serviceWorker) {
  // The install event often precedes the first visit to Profile.
  window.addEventListener("beforeinstallprompt", event => {
    event.preventDefault();
    prompt = event as InstallPrompt;
  });
  window.addEventListener("appinstalled", () => { prompt = undefined; });
}

export function InstallAction() {
  const [installed, setInstalled] = useState(() =>
    matchMedia("(display-mode: standalone), (display-mode: fullscreen)").matches
    || (navigator as Navigator & { standalone?: boolean }).standalone);
  const [help, setHelp] = useState(false);
  useEffect(() => {
    const done = () => setInstalled(true);
    window.addEventListener("appinstalled", done);
    return () => window.removeEventListener("appinstalled", done);
  }, []);
  if (!serviceWorker || installed) return null;
  async function install() {
    const current = prompt;
    prompt = undefined;
    if (current) {
      try { await current.prompt(); return; } catch { /* Show the browser instructions below. */ }
    }
    setHelp(true);
  }
  return <>
    <button type="button" className="wind-install" onClick={install}>
      <Download size={18} aria-hidden="true" /> Установить приложение
    </button>
    {help && <DialogSheet title="На главный экран" onClose={() => setHelp(false)}>
      <div className="wind-install-help">
        <p><strong>iPhone и iPad</strong><br />Открой сайт в Safari. Нажми «Поделиться», затем «На экран Домой» и «Добавить».</p>
        <p><strong>Android</strong><br />Открой меню Chrome. Выбери «Добавить на главный экран» и «Установить».</p>
        <p><strong>Компьютер</strong><br />В Chrome или Edge нажми значок установки в адресной строке. Если его нет, проверь меню браузера или список установленных приложений.</p>
      </div>
    </DialogSheet>}
  </>;
}

export function PwaStatus() {
  const [offline, setOffline] = useState(!navigator.onLine);
  const [waiting, setWaiting] = useState<ServiceWorker>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!serviceWorker) return;
    const controller = new AbortController();
    const { signal } = controller;
    let registration: ServiceWorkerRegistration | undefined;
    let checked = Date.now();
    const check = () => {
      if (!document.hidden && navigator.onLine && Date.now() - checked > 60 * 60 * 1000) {
        checked = Date.now();
        void registration?.update().catch(() => undefined);
      }
    };
    const network = () => {
      setOffline(!navigator.onLine);
      setDismissed(false);
      check();
    };
    window.addEventListener("online", network, { signal });
    window.addEventListener("offline", network, { signal });
    document.addEventListener("visibilitychange", check, { signal });
    const base = new URL("./", document.baseURI);
    serviceWorker.register(new URL("sw.js", base), { scope: base.href, updateViaCache: "none" })
      .then(reg => {
        if (signal.aborted) return;
        registration = reg;
        const offer = (worker: ServiceWorker) => {
          if (worker.state !== "installed" || !reg.active) return;
          setWaiting(worker);
          setDismissed(false);
          worker.addEventListener("statechange", () => {
            if (worker.state !== "installed") setWaiting(value => value === worker ? undefined : value);
          }, { signal });
        };
        const watch = () => {
          const worker = reg.installing;
          if (worker) worker.addEventListener("statechange", () => offer(worker), { signal });
        };
        if (reg.waiting) offer(reg.waiting);
        watch();
        reg.addEventListener("updatefound", watch, { signal });
      })
      .catch(() => { /* Private browsing and some embedded browsers disable service workers. */ });
    return () => controller.abort();
  }, []);

  async function update() {
    if (!waiting || saving) return;
    setSaving(true);
    setError(false);
    if (!await flush().catch(() => false)) {
      setError(true);
      setSaving(false);
      return;
    }
    // Only the tab that requested the update reloads. Other tabs keep their forms.
    serviceWorker?.addEventListener("controllerchange", () => location.reload(), { once: true });
    waiting.postMessage("activate-update");
  }

  if (!serviceWorker || dismissed || (!offline && !waiting)) return null;
  return <aside className="wind-update" role="status">
    {offline
      ? <><WifiOff size={18} aria-hidden="true" /><span>Нет сети. Для входа и синхронизации нужен интернет.</span></>
      : <>
        <RefreshCw size={18} aria-hidden="true" />
        <span>{error ? "Сначала сохрани изменения. Обновление подождёт." : "Доступна новая версия"}</span>
        <button type="button" disabled={saving} onClick={update}>{saving ? "Сохраняю…" : "Обновить"}</button>
      </>}
    <button type="button" aria-label="Скрыть уведомление" onClick={() => setDismissed(true)}><X size={18} /></button>
  </aside>;
}
