import { useEffect, useRef, useState } from "react";
import { reactionDuration, reactionFor, windEventKey, type WindEvent, type WindReaction } from "../data/windReactions";
import type { ControlMode, WindPreferences } from "../data/wind";

type Pending = { id: number; key: string; event: WindEvent; receivedAt: number };
const demoEventTypes = new Set(["budget", "income", "purchase", "goal"]);

export type ActiveWindReaction = WindReaction & { id: number };

export function useWindReactions(mode: ControlMode, preferences: WindPreferences, visible: boolean) {
  const [pending, setPending] = useState<Pending[]>([]);
  const nextId = useRef(0);
  const recent = useRef(new Map<string, number>());

  const active = pending.reduce<ActiveWindReaction | undefined>((current, entry) => {
    const reaction = reactionFor(entry.event, mode, preferences);
    return reaction && (!current || reaction.priority > current.priority)
      ? { ...reaction, id: entry.id } : current;
  }, undefined);

  function enqueue(event: WindEvent) {
    if (!reactionFor(event, mode, preferences)) return;
    const key = windEventKey(event);
    const now = Date.now();
    if (now - (recent.current.get(key) ?? -Infinity) < 20_000) return;
    if (recent.current.size > 80) recent.current.clear();
    recent.current.set(key, now);
    const id = ++nextId.current;
    setPending((queue) => {
      const current = queue.filter((entry) => now - entry.receivedAt < 120_000 && entry.key !== key);
      return [...current, { id, key, event, receivedAt: now }].sort((a, b) => (
        (reactionFor(b.event, mode, preferences)?.priority ?? 0) - (reactionFor(a.event, mode, preferences)?.priority ?? 0)
      )).slice(0, 8);
    });
  }

  function clearPurchase(id: string) {
    recent.current.delete(`purchase:${id}:true`);
    recent.current.delete(`purchase:${id}:false`);
    setPending((queue) => queue.filter(({ event }) => event.type !== "purchase" || event.transaction.id !== id));
  }

  // Preference changes remove stale notifications, including events behind an open sheet.
  useEffect(() => {
    setPending((queue) => {
      const enabled = queue.filter(({ event }) => reactionFor(event, mode, preferences));
      return enabled.length === queue.length ? queue : enabled;
    });
  }, [mode, preferences]);

  const activeId = active?.id;
  useEffect(() => {
    if (!visible || activeId === undefined) return;
    const timer = window.setTimeout(() => {
      setPending((queue) => queue.filter(({ id }) => id !== activeId));
    }, reactionDuration);
    return () => window.clearTimeout(timer);
  }, [activeId, visible]);

  return {
    active: visible ? active : undefined, enqueue, clearPurchase,
    clearDemoEvents: () => setPending((queue) => queue.filter(({ event }) => !demoEventTypes.has(event.type))),
    dismiss: (id: number) => setPending((queue) => queue.filter((entry) => entry.id !== id)),
  };
}
