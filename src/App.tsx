import React, { useEffect, useState } from "react";
import { GraduationCap, ShieldAlert } from "lucide-react";
import {
  AccessPinRecord,
  ActiveExamSession,
  AppState,
  ExamAttempt,
  QuestionItem,
  StudentProfile,
  VerificationStatus,
} from "./types/cbt";
import { loadPersistedState, savePersistedState } from "./utils/storage";
import { AppFooter, BrandLogo, PwaStatusBar } from "./components/BrandAndPwa";
import { StudentPortal } from "./components/StudentPortal";
import { AdminDashboard } from "./components/AdminDashboard";

export default function App() {
  const [state, setState] = useState<AppState | null>(null);
  const [role, setRole] = useState<"student" | "admin">("student");

  useEffect(() => {
    loadPersistedState().then(setState);
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }, []);

  const commitState = (updater: (prev: AppState) => AppState) => {
    setState((prev) => {
      if (!prev) return prev;
      const next = updater(prev);
      void savePersistedState(next);
      return next;
    });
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
      <header className="bg-[#0f2342] text-white border-b-2 border-[#eab308] sticky top-0 z-30 shadow">
        <div className="max-w-7xl mx-auto px-4 py-3 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <BrandLogo size={42} />
            <div>
              <h1 className="text-base sm:text-lg font-extrabold tracking-tight text-white">
                Dan Haza JAMB CBT
              </h1>
              <p className="text-[11px] text-amber-300 font-medium">
                UTME Practice &amp; Analytics PWA
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="flex rounded-lg bg-[#16325c] p-0.5 border border-blue-400/30">
              <button
                type="button"
                onClick={() => setRole("student")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  role === "student" ? "bg-[#1d4ed8] text-white" : "text-blue-200 hover:text-white"
                }`}
              >
                <GraduationCap className="w-3.5 h-3.5" />
                Student Portal
              </button>
              <button
                type="button"
                onClick={() => setRole("admin")}
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-bold cursor-pointer ${
                  role === "admin" ? "bg-[#eab308] text-[#0f2342]" : "text-blue-200 hover:text-white"
                }`}
              >
                <ShieldAlert className="w-3.5 h-3.5" />
                Admin Dashboard
              </button>
            </div>
            <PwaStatusBar />
          </div>
        </div>
      </header>

      <main className="flex-1">
        {role === "student" ? (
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
          />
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
          />
        )}
      </main>

      <AppFooter />
    </div>
  );
}