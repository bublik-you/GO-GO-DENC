import { useEffect, useState } from "react";
import { readLedgerEntry, sortLedger, type LedgerEntry } from "../data/ledger";

const entryPrefix = "denc.ledger.entry.";
const batchPrefix = "denc.ledger.batch.";
type StoredGroup = { key: string; entries: LedgerEntry[] };

function isLedgerKey(key: string) {
  return key.startsWith(entryPrefix) || key.startsWith(batchPrefix);
}

function readGroups(): StoredGroup[] {
  const groups: StoredGroup[] = [];
  for (let index = 0; index < localStorage.length; index++) {
    const key = localStorage.key(index);
    if (!key || !isLedgerKey(key)) continue;
    const item = localStorage.getItem(key);
    if (item === null) continue;
    try {
      const value: unknown = JSON.parse(item);
      if (key.startsWith(batchPrefix) && Array.isArray(value)) {
        const entries: LedgerEntry[] = [];
        for (const candidate of value) {
          const entry = readLedgerEntry(candidate);
          if (entry) entries.push(entry);
        }
        if (entries.length) groups.push({ key, entries });
      } else {
        const entry = readLedgerEntry(value);
        if (entry && entryPrefix + entry.id === key) groups.push({ key, entries: [entry] });
      }
    } catch {
      // A damaged record should not hide the rest of the journal.
    }
  }
  return groups;
}

function readLedger(): LedgerEntry[] {
  try {
    return sortLedger(readGroups().flatMap(({ entries }) => entries));
  } catch {
    return [];
  }
}

export function useLedger() {
  const [entries, setEntries] = useState(readLedger);

  useEffect(() => {
    const sync = (event: StorageEvent) => {
      if (event.key === null || isLedgerKey(event.key)) setEntries(readLedger());
    };
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);

  function addBatch(batch: LedgerEntry[]) {
    const first = batch.at(0);
    if (!first) return false;
    const key = batchPrefix + first.id;
    try {
      // One write saves the whole batch. A retry of the same form reuses the same key.
      if (localStorage.getItem(key) === null) localStorage.setItem(key, JSON.stringify(batch));
    } catch {
      return false;
    }
    setEntries(readLedger());
    return true;
  }

  async function change(id: string, replacement?: LedgerEntry) {
    function commit() {
      try {
        const group = readGroups().find(({ entries }) => entries.some((entry) => entry.id === id));
        if (!group) return false;
        const next = replacement
          ? group.entries.map((entry) => entry.id === id ? replacement : entry)
          : group.entries.filter((entry) => entry.id !== id);
        if (next.length === 0) localStorage.removeItem(group.key);
        else localStorage.setItem(group.key, JSON.stringify(group.key.startsWith(entryPrefix) ? next[0] : next));
        return true;
      } catch {
        return false;
      }
    }

    // Two tabs may edit different entries from the same batch.
    const success = navigator.locks
      ? await navigator.locks.request("denc.ledger", commit).catch(commit)
      : commit();
    if (success) setEntries(readLedger());
    return success;
  }

  return { entries, addBatch, update: (entry: LedgerEntry) => change(entry.id, entry), remove: (id: string) => change(id) };
}
