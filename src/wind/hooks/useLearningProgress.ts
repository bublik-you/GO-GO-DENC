import { profileStore, signedIn } from "../mvp/client";
import { useEffect, useRef, useState } from "react";
import { readInitialLearningProgress, readLearningProgress, type LearningProgress } from "../data/lessons";

type Snapshot = { savedAt: number; progress: LearningProgress };
const progressKey = "denc.learning.progress";
const stampKey = "denc.learning.savedAt";
const storeName = "progress";
const recordKey = "local-profile";

function mirror(): Snapshot {
  try {
    const raw = profileStore.getItem(progressKey);
    if (raw !== null) return { progress: readLearningProgress(JSON.parse(raw)), savedAt: Number(profileStore.getItem(stampKey)) || 0 };
  } catch { /* Older records are still available through the normal migration. */ }
  return { progress: readInitialLearningProgress(), savedAt: 0 };
}

function writeMirror(snapshot: Snapshot) {
  profileStore.setItem(progressKey, JSON.stringify(snapshot.progress));
  profileStore.setItem(stampKey, String(snapshot.savedAt));
}

function put(database: IDBDatabase, snapshot: Snapshot) {
  const transaction = database.transaction(storeName, "readwrite");
  const store = transaction.objectStore(storeName);
  const read = store.get(recordKey);
  read.onsuccess = () => {
    const old = read.result as Snapshot | undefined;
    if (!old || old.savedAt <= snapshot.savedAt) store.put(snapshot, recordKey);
  };
}

export function useLearningProgress() {
  const [initial] = useState(mirror);
  const [progress, setProgress] = useState(initial.progress);
  const current = useRef(initial.progress);
  const stamp = useRef(initial.savedAt);
  const database = useRef<IDBDatabase | null>(null);

  useEffect(() => {
    let active = true;
    let handle: IDBDatabase | undefined;
    function restore(snapshot: Snapshot) {
      if (!active || !(snapshot.savedAt > stamp.current || (!stamp.current && snapshot.savedAt === 0))) return false;
      stamp.current = snapshot.savedAt;
      current.current = snapshot.progress;
      setProgress(snapshot.progress);
      return true;
    }
    const sync = (event: StorageEvent) => { if (event.key === stampKey || event.key === null) restore(mirror()); };
    window.addEventListener("storage", sync);
    try {
      // Remember the starting XP even if the visitor leaves before their first lesson.
      if (profileStore.getItem(progressKey) === null) writeMirror(initial);
    } catch { /* IndexedDB can still store the profile. */ }
    if (signedIn()) return () => window.removeEventListener("storage", sync);
    try {
      const request = indexedDB.open("denc-learning", 1);
      request.onupgradeneeded = () => request.result.createObjectStore(storeName);
      request.onsuccess = () => {
        handle = request.result;
        if (!active) { handle.close(); return; }
        database.current = handle;
        handle.onversionchange = () => { handle?.close(); database.current = null; };
        const read = handle.transaction(storeName).objectStore(storeName).get(recordKey);
        read.onsuccess = () => {
          if (!active || !handle) return;
          const value = read.result as Snapshot | undefined;
          if (value && Number.isFinite(value.savedAt) && value.savedAt >= stamp.current) {
            const snapshot = { progress: readLearningProgress(value.progress), savedAt: value.savedAt };
            if (restore(snapshot)) {
              try { writeMirror(snapshot); }
              catch { /* IndexedDB already holds this progress. */ }
            }
          } else {
            try { put(handle, { progress: current.current, savedAt: stamp.current }); }
            catch { /* The browser mirror remains available. */ }
          }
        };
      };
    } catch { /* Private or local-file browsing can restrict IndexedDB. */ }
    return () => {
      active = false;
      database.current = null;
      handle?.close();
      window.removeEventListener("storage", sync);
    };
  }, [initial]);

  function save(next: LearningProgress) {
    if (next === current.current) return;
    current.current = next;
    stamp.current = Math.max(Date.now(), stamp.current + 1);
    setProgress(next);
    try {
      writeMirror({ progress: next, savedAt: stamp.current });
    } catch { /* IndexedDB can still store the progress if this mirror is unavailable. */ }
    try {
      if (database.current) put(database.current, { progress: next, savedAt: stamp.current });
    } catch { /* Keep the browser mirror and the open session if the database closes. */ }
  }

  return { progress, current, save };
}
