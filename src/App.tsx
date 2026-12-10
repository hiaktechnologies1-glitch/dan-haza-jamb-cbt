import React, { useEffect, useState } from "react";
import {
  consumeAccessPin,
  loadPersistedState,
  saveExamAttempt,
  savePersistedState,
  saveQuestionsBulk,
} from "./utils/storage";
import { SyncStatusBadge } from "./components/SyncStatusBadge";
import { GraduationCap, Lock, ShieldAlert } from "lucide-react";
import {
  AccessPinRecord,
  ActiveExamSession,
  AppState,
  ExamAttempt,
  QuestionItem,
  StudentProfile,
  VerificationStatus,
} from "./types/cbt";
import { AppFooter, BrandLogo, PwaStatusBar } from "./components/BrandAndPwa";
import { StudentPortal } from "./components/StudentPortal";
import { AdminDashboard } from "./components/AdminDashboard";

const ADMIN_PASSCODE =
  (import.meta.env?.VITE_ADMIN_PASSCODE as string | undefined) || "DANHAZA-ADMIN-2026";

function isAdminRouteActive(): boolean {
  if (typeof window === "undefined") return false;
  const path = window.location.pathname.toLowerCase();
  const hash = window.location.hash.toLowerCase();
  const search = window.location.search.toLowerCase();
  return (
    path.startsWith("/admin") ||
    hash.includes("admin") ||
    search.includes("admin")
  );
}

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [isAdminView, setIsAdminView] = useState<boolean>(() => isAdminRouteActive());
  const [adminUnlocked, setAdminUnlocked] = useState<boolean>(false);
  const [passcodeInput, setPasscodeInput] = useState<string>("");
  const [passcodeError, setPasscodeError] = useState<string>("");

  const navigateToAdmin = (enableAdmin: boolean) => {
    setIsAdminView(enableAdmin);
    setPasscodeError("");
    if (typeof window !== "undefined") {
      window.history.pushState({}, "", enableAdmin ? "/admin" : "/");
    }
  };

  useEffect(() => {
    loadPersistedState().then(setState);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
    const handlePopState = () => {
      setIsAdminView(isAdminRouteActive());
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const commitState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void savePersistedState(next);
      return next;
    });
  };

  const handleUnlockAdmin = (e: React.FormEvent) => {
    e.preventDefault();
    if (passcodeInput.trim() === ADMIN_PASSCODE) {
      setAdminUnlocked(true);
      setPasscodeError("");
      setPasscodeInput("");
    } else {
      setPasscodeError("Invalid admin passcode. Please try again.");
    }
  };

  if (!state) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#0f2342] text-white font-semibold">
        Loading Dan Haza JAMB CBT...
      </div>
    );
  }


  const currentStudent =
    state.students.find((s) => s.id === state.currentStudentId) || state.students[0];

  const handleSaveStudent = (profile: StudentProfile) => {
    commitState((prev) => {
      const exists = prev.students.some((s) => s.id === profile.id);
      const students = exists
        ? prev.students.map((s) => (s.id === profile.id ? profile : s))
        : [profile, ...prev.students];
      return { ...prev, students };
    });
  };

  const handleUpdateActiveSession = (session: ActiveExamSession | null) => {
    commitState((prev) => ({ ...prev, activeSession: session }));
  };

  const handleRecordAttempt = (attempt: ExamAttempt, usedPin?: string) => {
    commitState((prev) => {
      const pins = usedPin
        ? prev.pins.map((p) =>
            p.pin === usedPin ? { ...p, usesCount: p.usesCount + 1 } : p
          )
        : prev.pins;
      return {
        ...prev,
        pins,
        attempts: [attempt, ...prev.attempts],
      };
    });
  };

  const handleUpdateStudentStatus = (studentId: string, status: VerificationStatus) => {
    commitState((prev) => ({
      ...prev,
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, verificationStatus: status, verificationSource: "Admin Action" } : s
      ),
    }));
  };

  const handleAddPins = (newPins: AccessPinRecord[]) => {
    commitState((prev) => ({ ...prev, pins: [...newPins, ...prev.pins] }));
  };

  const handleTogglePinRevoke = (pinCode: string) => {
    commitState((prev) => ({
      ...prev,
      pins: prev.pins.map((p) =>
        p.pin === pinCode ? { ...p, status: p.status === "Revoked" ? "Active" : "Revoked" } : p
      ),
    }));
  };

  const handleAssignPinToStudent = (pinCode: string, studentId: string) => {
    const target = state.students.find((s) => s.id === studentId);
    commitState((prev) => ({
      ...prev,
      pins: prev.pins.map((p) =>
        p.pin === pinCode
          ? { ...p, assignedToStudentId: studentId || undefined, assignedToName: target?.fullName }
          : p
      ),
      students: prev.students.map((s) =>
        s.id === studentId ? { ...s, accessPin: pinCode } : s
      ),
    }));
  };

  const handleAddSubject = (name: string, topics: string[]) => {
    commitState((prev) => {
      if (prev.subjects.some((s) => s.name.toLowerCase() === name.toLowerCase())) return prev;
      return { ...prev, subjects: [...prev.subjects, { name, topics }] };
    });
  };

  const handleImportQuestions = (items: QuestionItem[]) => {
    commitState((prev) => {
      const extraSubjects = Array.from(new Set(items.map((i) => i.subject)))
        .filter((subj) => !prev.subjects.some((s) => s.name.toLowerCase() === subj.toLowerCase()))
        .map((subj) => ({ name: subj, topics: ["Imported Topic"] }));
      return {
        ...prev,
        subjects: [...prev.subjects, ...extraSubjects],
        questions: [...items, ...prev.questions],
      };
    });
  };

  const handleAddSingleQuestion = (item: QuestionItem) => {
    commitState((prev) => ({ ...prev, questions: [item, ...prev.questions] }));
  };

  const handleDeleteQuestion = (id: string) => {
    commitState((prev) => ({
      ...prev,
      questions: prev.questions.filter((q) => q.id !== id),
    }));
  };

  return (
    <div className="min-h-screen flex flex-col bg-slate-50 text-slate-900">
      
              <header className="bg-[#0f2342] text-white border-b border-blue-900/50">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size={42} />
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                {isAdminView ? "Dan Haza JAMB CBT â€” Admin Console" : "Dan Haza JAMB CBT"}
              </h1>
              <p className="text-[11px] text-amber-300 font-medium">
                {isAdminView
                  ? "Examination Administration, PINs & Question Bank"
                  : "UTME Practice & Analytics PWA"}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <SyncStatusBadge />
            {isAdminView ? (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => navigateToAdmin(false)}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-[#1d4ed8] text-white hover:bg-blue-600 cursor-pointer"
                >
                  <GraduationCap className="w-3.5 h-3.5" />
                  Student View
                </button>
                {adminUnlocked && (
                  <button
                    type="button"
                    onClick={() => setAdminUnlocked(false)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md text-xs font-bold bg-[#eab308] text-[#0f2342] hover:bg-amber-400 cursor-pointer"
                  >
                    <Lock className="w-3.5 h-3.5" />
                    Lock Admin
                  </button>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => navigateToAdmin(true)}
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-[11px] font-semibold text-blue-200 hover:text-white border border-blue-400/25 cursor-pointer"
                title="Open Admin Dashboard (/admin)"
              >
                <ShieldAlert className="w-3.5 h-3.5 text-amber-300" />
                Admin
              </button>
            )}
            <PwaStatusBar />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {!isAdminView ? (
          <StudentPortal
            student={currentStudent}
            allStudents={state.students}
            pins={state.pins}
            subjects={state.subjects}
            questions={state.questions}
            attempts={state.attempts}
            activeSession={state.activeSession}
            verificationApiUrl={state.verificationApiUrl}
            onSelectStudent={(id) => commitState((prev) => ({ ...prev, currentStudentId: id }))}
            onSaveStudent={handleSaveStudent}
            onUpdateActiveSession={handleUpdateActiveSession}
            onRecordAttempt={handleRecordAttempt}
        ) : !adminUnlocked ? (
          <div className="max-w-md mx-auto my-12 bg-white border border-slate-200 rounded-xl p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2 text-[#0f2342] font-bold text-base">
              <Lock className="w-4 h-4 text-amber-500" />
              Admin Dashboard Access
            </div>
            <p className="text-xs text-slate-600">
              Enter the administrator passcode to manage PINs, question banks, and student attempts.
            </p>
            <form onSubmit={handleUnlockAdmin} className="space-y-3">
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder="Enter admin passcode"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
              />
              {passcodeError && (
                <p className="text-xs text-red-600 font-medium">{passcodeError}</p>
              )}
              <button
                type="submit"
                className="w-full py-2 px-4 rounded-lg text-xs font-bold bg-[#0f2342] text-white hover:bg-[#16325c] cursor-pointer"
              >
                Unlock Admin Dashboard
              </button>
            </form>
          </div>
        ) : (
          <AdminDashboard
            students={state.students}
            pins={state.pins}
            subjects={state.subjects}
            questions={state.questions}
            attempts={state.attempts}
            verificationApiUrl={state.verificationApiUrl}
            onUpdateStudentStatus={handleUpdateStudentStatus}
            onUpdateApiUrl={(url) => commitState((prev) => ({ ...prev, verificationApiUrl: url }))}
            onAddPins={handleAddPins}
            onTogglePinRevoke={handleTogglePinRevoke}
            onAssignPinToStudent={handleAssignPinToStudent}
            onAddSubject={handleAddSubject}
            onImportQuestions={handleImportQuestions}
            onAddSingleQuestion={handleAddSingleQuestion}
            onDeleteQuestion={handleDeleteQuestion}
        )}
            onAddPins={handleAddPins}
            onTogglePinRevoke={handleTogglePinRevoke}
            onAssignPinToStudent={handleAssignPinToStudent}
            onAddSubject={handleAddSubject}
            onImportQuestions={handleImportQuestions}
            onAddSingleQuestion={handleAddSingleQuestion}
            onDeleteQuestion={handleDeleteQuestion}
      </main>

      <AppFooter />
    </div>
  );
}
