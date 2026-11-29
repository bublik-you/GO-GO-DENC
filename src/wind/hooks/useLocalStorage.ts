import { useEffect, useState } from "react";

export function useLocalStorage<T>(key: string, fallback: T, read: (value: unknown) => T) {
  const [value, setValue] = useState(() => {
    try {
      const stored = window.localStorage.getItem(key);
      return stored === null ? fallback : read(JSON.parse(stored));
    } catch {
      return fallback;
    }
  });

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      // The current session remains usable when storage is unavailable.
    }
  }, [key, value]);

  return [value, setValue] as const;
}
