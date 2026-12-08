import { supabase, isSupabaseConfigured } from "../lib/supabase";

const DB_NAME = "dan_haza_jamb_cbt_db";
const DB_VERSION = 1;

export interface StudentRecord {
  id: string;
  full_name: string;
  email_or_phone: string;
  target_institution: string;
  target_course: string;
  id_type: string;
  id_number: string;
  verification_status?: string;
  verification_source?: string | null;
  access_pin?: string | null;
  selected_subjects?: string[];
  created_at?: string;
}

export interface AccessPinRecord {
  pin: string;
  status: string;
  uses_count: number;
  max_uses: number;
  created_at?: string;
}

export interface QuestionRecord {
  id: string;
  subject: string;
  topic: string;
  question: string;
  option_a: string;
  option_b: string;
  option_c: string;
  option_d: string;
  correct_answer: string;
  explanation?: string;
}

export interface ExamAttemptRecord {
  id: string;
  student_id: string;
  mode: string;
  subjects: string[];
  taken_at?: string;
  total_estimated_score_400: number;
  accuracy_percent: number;
  subject_scores?: unknown;
  topic_breakdown?: unknown;
  answers?: unknown;
  question_ids?: string[];
  created_at?: string;
}

type SyncTable = "students" | "access_pins" | "questions" | "exam_attempts";
type SyncAction = "upsert" | "increment_pin_use";

export interface PendingSyncItem {
  queue_id?: number;
  table: SyncTable;
  action: SyncAction;
  payload: Record<string, unknown>;
  created_at: string;
}

let dbPromise: Promise<IDBDatabase> | null = null;
let isFlushing = false;

function openDb(): Promise<IDBDatabase> {
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("students")) {
        db.createObjectStore("students", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("access_pins")) {
        db.createObjectStore("access_pins", { keyPath: "pin" });
      }
      if (!db.objectStoreNames.contains("questions")) {
        db.createObjectStore("questions", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("exam_attempts")) {
        db.createObjectStore("exam_attempts", { keyPath: "id" });
      }
      if (!db.objectStoreNames.contains("pending_sync")) {
        db.createObjectStore("pending_sync", {
          keyPath: "queue_id",
          autoIncrement: true,
        });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });

  return dbPromise;
}

async function idbGetAll<T>(storeName: string): Promise<T[]> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readonly");
    const req = tx.objectStore(storeName).getAll();
    req.onsuccess = () => resolve((req.result as T[]) ?? []);
    req.onerror = () => reject(req.error);
  });
}

async function idbPut<T>(storeName: string, value: T): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).put(value);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbPutMany<T>(storeName: string, values: T[]): Promise<void> {
  if (!values.length) return;
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    const store = tx.objectStore(storeName);
    for (const item of values) {
      store.put(item);
    }
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function idbDelete(storeName: string, key: IDBValidKey): Promise<void> {
  const db = await openDb();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(storeName, "readwrite");
    tx.objectStore(storeName).delete(key);
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

async function enqueueSync(item: Omit<PendingSyncItem, "queue_id" | "created_at">): Promise<void> {
  await idbPut<PendingSyncItem>("pending_sync", {
    ...item,
    created_at: new Date().toISOString(),
  });
  if (canSyncOnline()) {
    void flushSyncQueue();
  }
}

export function canSyncOnline(): boolean {
  return Boolean(
    isSupabaseConfigured &&
      supabase &&
      typeof navigator !== "undefined" &&
      navigator.onLine
  );
}

export async function getPendingSyncCount(): Promise<number> {
  const items = await idbGetAll<PendingSyncItem>("pending_sync");
  return items.length;
}

// --- STUDENTS ---
export async function getStudents(): Promise<StudentRecord[]> {
  if (canSyncOnline() && supabase) {
    const { data, error } = await supabase
      .from("students")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      await idbPutMany("students", data as StudentRecord[]);
      return data as StudentRecord[];
    }
  }
  return idbGetAll<StudentRecord>("students");
}

export async function saveStudent(student: StudentRecord): Promise<StudentRecord> {
  const record: StudentRecord = {
    ...student,
    verification_status: student.verification_status ?? "unverified",
    selected_subjects: student.selected_subjects ?? [],
    created_at: student.created_at ?? new Date().toISOString(),
  };

  await idbPut("students", record);
  await enqueueSync({
    table: "students",
    action: "upsert",
    payload: record as unknown as Record<string, unknown>,
  });
  return record;
}

// --- ACCESS PINS ---
export async function getAccessPins(): Promise<AccessPinRecord[]> {
  if (canSyncOnline() && supabase) {
    const { data, error } = await supabase
      .from("access_pins")
      .select("*")
      .order("created_at", { ascending: false });

    if (!error && Array.isArray(data)) {
      await idbPutMany("access_pins", data as AccessPinRecord[]);
      return data as AccessPinRecord[];
    }
  }
  return idbGetAll<AccessPinRecord>("access_pins");
}

export async function saveAccessPin(pinRecord: AccessPinRecord): Promise<AccessPinRecord> {
  const record: AccessPinRecord = {
    ...pinRecord,
    pin: pinRecord.pin.trim().toUpperCase(),
    status: pinRecord.status ?? "active",
    uses_count: pinRecord.uses_count ?? 0,
    max_uses: pinRecord.max_uses ?? 1,
    created_at: pinRecord.created_at ?? new Date().toISOString(),
  };

  await idbPut("access_pins", record);
  await enqueueSync({
    table: "access_pins",
    action: "upsert",
    payload: record as unknown as Record<string, unknown>,
  });
  return record;
}

export async function consumeAccessPin(pinCode: string): Promise<{
  ok: boolean;
  reason?: string;
  pin?: AccessPinRecord;
}> {
  const normalized = pinCode.trim().toUpperCase();
  const pins = await getAccessPins();
  const existing = pins.find((p) => p.pin.toUpperCase() === normalized);

  if (!existing) {
    return { ok: false, reason: "Invalid access PIN." };
  }
  if (existing.status !== "active") {
    return { ok: false, reason: `PIN is ${existing.status}.` };
  }
  if (existing.uses_count >= existing.max_uses) {
    return { ok: false, reason: "PIN usage limit reached." };
  }

  const updated: AccessPinRecord = {
    ...existing,
    uses_count: existing.uses_count + 1,
    status: existing.uses_count + 1 >= existing.max_uses ? "exhausted" : existing.status,
  };

  await idbPut("access_pins", updated);
  await enqueueSync({
    table: "access_pins",
    action: "increment_pin_use",
    payload: {
      pin: updated.pin,
      uses_count: updated.uses_count,
      status: updated.status,
    },
  });

  return { ok: true, pin: updated };
}

// --- QUESTIONS ---
export async function getQuestions(subject?: string): Promise<QuestionRecord[]> {
  let list: QuestionRecord[] = [];

  if (canSyncOnline() && supabase) {
    const query = supabase.from("questions").select("*");
    const { data, error } = subject ? await query.eq("subject", subject) : await query;

    if (!error && Array.isArray(data)) {
      await idbPutMany("questions", data as QuestionRecord[]);
      list = data as QuestionRecord[];
    } else {
      list = await idbGetAll<QuestionRecord>("questions");
    }
  } else {
    list = await idbGetAll<QuestionRecord>("questions");
  }

  return subject
    ? list.filter((q) => q.subject.toLowerCase() === subject.toLowerCase())
    : list;
}

export async function saveQuestionsBulk(questions: QuestionRecord[]): Promise<void> {
  if (!questions.length) return;
  const cleaned = questions.map((q) => ({
    ...q,
    explanation: q.explanation ?? "",
  }));

  await idbPutMany("questions", cleaned);
  await enqueueSync({
    table: "questions",
    action: "upsert",
    payload: { rows: cleaned },
  });
}

// --- EXAM ATTEMPTS ---
export async function getExamAttempts(studentId?: string): Promise<ExamAttemptRecord[]> {
  let attempts: ExamAttemptRecord[] = [];

  if (canSyncOnline() && supabase) {
    const query = supabase
      .from("exam_attempts")
      .select("*")
      .order("taken_at", { ascending: false });
    const { data, error } = studentId
      ? await query.eq("student_id", studentId)
      : await query;

    if (!error && Array.isArray(data)) {
      await idbPutMany("exam_attempts", data as ExamAttemptRecord[]);
      attempts = data as ExamAttemptRecord[];
    } else {
      attempts = await idbGetAll<ExamAttemptRecord>("exam_attempts");
    }
  } else {
    attempts = await idbGetAll<ExamAttemptRecord>("exam_attempts");
  }

  return studentId
    ? attempts.filter((a) => a.student_id === studentId)
    : attempts;
}

export async function saveExamAttempt(attempt: ExamAttemptRecord): Promise<ExamAttemptRecord> {
  const now = new Date().toISOString();
  const record: ExamAttemptRecord = {
    ...attempt,
    subjects: attempt.subjects ?? [],
    taken_at: attempt.taken_at ?? now,
    created_at: attempt.created_at ?? now,
  };

  await idbPut("exam_attempts", record);
  await enqueueSync({
    table: "exam_attempts",
    action: "upsert",
    payload: record as unknown as Record<string, unknown>,
  });
  return record;
}

// --- QUEUE FLUSH & LIFECYCLE ---
export async function flushSyncQueue(): Promise<{ synced: number; remaining: number }> {
  if (isFlushing || !canSyncOnline() || !supabase) {
    return { synced: 0, remaining: await getPendingSyncCount() };
  }

  isFlushing = true;
  let synced = 0;

  try {
    const queue = await idbGetAll<PendingSyncItem>("pending_sync");
    for (const item of queue) {
      if (item.queue_id === undefined) continue;

      let error: { message: string } | null = null;

      if (item.table === "questions" && Array.isArray(item.payload.rows)) {
        const res = await supabase
          .from("questions")
          .upsert(item.payload.rows as QuestionRecord[], { onConflict: "id" });
        error = res.error;
      } else if (item.table === "access_pins" && item.action === "increment_pin_use") {
        const pinVal = String(item.payload.pin ?? "");
        const res = await supabase
          .from("access_pins")
          .update({
            uses_count: Number(item.payload.uses_count ?? 0),
            status: String(item.payload.status ?? "active"),
          })
          .eq("pin", pinVal);
        error = res.error;
      } else if (item.action === "upsert") {
        const conflictKey = item.table === "access_pins" ? "pin" : "id";
        const res = await supabase
          .from(item.table)
          .upsert(item.payload, { onConflict: conflictKey });
        error = res.error;
      }

      if (error) {
        // Stop on transient/RLS/network error so order is preserved for retry
        break;
      }

      await idbDelete("pending_sync", item.queue_id);
      synced += 1;
    }
  } finally {
    isFlushing = false;
  }

  return { synced, remaining: await getPendingSyncCount() };
}

export function initStorageSync(): () => void {
  if (typeof window === "undefined") return () => {};

  const handleOnline = () => {
    void flushSyncQueue();
  };

  window.addEventListener("online", handleOnline);
  if (canSyncOnline()) {
    void flushSyncQueue();
  }

  return () => {
    window.removeEventListener("online", handleOnline);
  };
}