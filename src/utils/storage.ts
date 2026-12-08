import { AppState } from "../types/cbt";
import { INITIAL_APP_STATE } from "../data/seed";

const LS_KEY = "danhaza_jamb_cbt_state_v1";
const DB_NAME = "DanHazaJambCbtDB";
const STORE_NAME = "app_state";

function openDB(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === "undefined") {
      reject(new Error("IndexedDB unavailable"));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadPersistedState(): Promise<AppState> {
  try {
    const db = await openDB();
    const idbData = await new Promise<AppState | undefined>((resolve) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const store = tx.objectStore(STORE_NAME);
      const getReq = store.get("state");
      getReq.onsuccess = () => resolve(getReq.result as AppState | undefined);
      getReq.onerror = () => resolve(undefined);
    });
    if (idbData && Array.isArray(idbData.students)) {
      localStorage.setItem(LS_KEY, JSON.stringify(idbData));
      return idbData;
    }
  } catch {
    // Fallback to localStorage
  }

  try {
    const raw = localStorage.getItem(LS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as AppState;
      if (parsed && Array.isArray(parsed.students)) return parsed;
    }
  } catch {
    // Ignore parse error
  }

  return INITIAL_APP_STATE;
}

export async function savePersistedState(state: AppState): Promise<void> {
  try {
    localStorage.setItem(LS_KEY, JSON.stringify(state));
  } catch {
    // Ignore quota issues
  }
  try {
    const db = await openDB();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      const store = tx.objectStore(STORE_NAME);
      const putReq = store.put(state, "state");
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    });
  } catch {
    // Ignore IDB errors
  }
}