import { useEffect, useState } from "react";
import { readLedgerEntry, sortLedger, type LedgerEntry } from "../data/ledger";

const entryPrefix = "denc.ledger.entry.";

function readLedger(): LedgerEntry[] {
  const entries: LedgerEntry[] = [];
  try {
    for (let index = 0; index < localStorage.length; index++) {
      const key = localStorage.key(index);
      if (!key?.startsWith(entryPrefix)) continue;
      const item = localStorage.getItem(key);
      if (item === null) continue;
      try {
        const entry = readLedgerEntry(JSON.parse(item));
        if (entry && entryPrefix + entry.id === key) entries.push(entry);
      } catch {
        // A damaged record should not hide the rest of the journal.
      }
    }
  } catch {
    return [];
  }
  return sortLedger(entries);
}

export function useLedger() {
  const [entries, setEntries] = useState(readLedger);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || event.key.startsWith(entryPrefix)) setEntries(readLedger());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function save(entry: LedgerEntry) {
    try {
      // Separate keys keep entries added in different tabs from overwriting one another.
      localStorage.setItem(entryPrefix + entry.id, JSON.stringify(entry));
    } catch {
      return false;
    }
    setEntries(readLedger());
    return true;
  }

  function remove(id: string) {
    try {
      localStorage.removeItem(entryPrefix + id);
    } catch {
      return false;
    }
    setEntries(readLedger());
    return true;
  }

  return { entries, save, remove };
}
