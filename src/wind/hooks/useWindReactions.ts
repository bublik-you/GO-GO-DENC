import { useEffect, useRef, useState } from "react";
import { reactionDuration, reactionFor, windEventKey, type WindEvent, type WindReaction } from "../data/windReactions";
import type { ControlMode, WindPreferences } from "../data/wind";

type Pending = { id: number; key: string; event: WindEvent };

export type ActiveWindReaction = WindReaction & { id: number };

export function useWindReactions(mode: ControlMode, preferences: WindPreferences, visible: boolean) {
  const [pending, setPending] = useState<Pending[]>([]);
  const nextId = useRef(0);

  const active = pending.reduce<ActiveWindReaction | undefined>((current, entry) => {
    const reaction = reactionFor(entry.event, mode, preferences);
    return reaction && (!current || reaction.priority > current.priority)
      ? { ...reaction, id: entry.id } : current;
  }, undefined);

  function enqueue(event: WindEvent) {
    if (!reactionFor(event, mode, preferences)) return;
    const key = windEventKey(event);
    const id = ++nextId.current;
    setPending((queue) => queue.some((entry) => entry.key === key) ? queue : [...queue, { id, key, event }]);
  }

  function clearPurchase(id: string) {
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

  return { active: visible ? active : undefined, enqueue, clearPurchase };
}
