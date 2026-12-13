/// <reference types="vite/client" />
import { createContext, useEffect, useState, type CSSProperties } from "react";

export type ChristmasMode = "auto" | "on" | "off";
export const ChristmasContext = createContext(false);
const storageKey = "denc.app.christmasMode";
const parseMode = (value: unknown): ChristmasMode => value === "on" || value === "off" ? value : "auto";
const configuredMode = parseMode(import.meta.env.VITE_CHRISTMAS_MODE);

export function isChristmasSeason(date: Date) {
  const month = date.getMonth();
  return month === 11 || (month === 0 && date.getDate() <= 14);
}

function readMode(): ChristmasMode {
  try { return parseMode(localStorage.getItem(storageKey)); }
  catch { return "auto"; }
}

export function useChristmasMode() {
  const [mode, setMode] = useState(readMode);
  const [season, setSeason] = useState(() => isChristmasSeason(new Date()));
  useEffect(() => {
    let timer: number;
    function tick() {
      const now = new Date();
      const midnight = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      setSeason(isChristmasSeason(now));
      window.clearTimeout(timer);
      timer = window.setTimeout(tick, +midnight - +now + 50);
    }
    const sync = (event: StorageEvent) => { if (!event.key || event.key === storageKey) setMode(readMode()); };
    tick();
    window.addEventListener("focus", tick);
    window.addEventListener("storage", sync);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener("focus", tick);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const effective = mode === "auto" ? configuredMode : mode;
  return {
    mode, enabled: effective === "on" || (effective === "auto" && season),
    setMode(next: ChristmasMode) {
      setMode(next);
      try { localStorage.setItem(storageKey, next); }
      catch { /* The preference still applies in this tab. */ }
    },
  };
}

const flakes = Array.from({ length: 18 }, (_, i) => ({
  left: (i * 43 + 5) % 98 + "%",
  "--flake-size": (2 + i % 4) + "px",
  "--flake-time": (13 + (i * 3) % 16) + "s",
  "--flake-delay": -(i * 7 % 25) + "s",
  "--flake-drift": ((i * 11) % 43 - 21) + "px",
  "--flake-opacity": .17 + (i % 5) * .04,
} as CSSProperties));

export function Snowfall({ enabled, reduced = false, paused = false }: { enabled: boolean; reduced?: boolean; paused?: boolean }) {
  if (!enabled || reduced) return null;
  return <div className="seasonal-snow" aria-hidden="true" data-paused={paused || undefined}>
    {flakes.map((style, index) => <span key={index} style={style} />)}
  </div>;
}
