import { profileStore } from "../mvp/client";
import { useEffect, useState } from "react";

export function useLocalStorage<T>(key: string, fallback: T | (() => T), read: (value: unknown) => T) {
  const [value, setValue] = useState(() => {
    const initial = () => typeof fallback === "function" ? (fallback as () => T)() : fallback;
    try {
      const stored = profileStore.getItem(key);
      return stored === null ? initial() : read(JSON.parse(stored));
    } catch {
      return initial();
    }
  });

  useEffect(() => {
    try {
      profileStore.setItem(key, JSON.stringify(value));
    } catch {
      // The current session remains usable when storage is unavailable.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
