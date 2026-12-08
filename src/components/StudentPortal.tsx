import {
import React, { useEffect, useState } from "react";
  ShieldCheck,
  KeyRound,
  BookOpen,
  Play,
  Calculator,
  CheckCircle2,
  Flag,
  RotateCcw,
  Award,
  TrendingUp,
  AlertTriangle,
  UserPlus,
  ArrowLeft,
  ArrowRight,
  Send,
} from "lucide-react";
import { saveStudent, saveExamAttempt } from "../utils/storage";
import {
  AccessPinRecord,
  ActiveExamSession,
  ExamAttempt,
  IdType,
  OptionKey,
  QuestionItem,
  StudentProfile,
  SubjectConfig,
} from "../types/cbt";
import { ELECTIVE_SUBJECTS } from "../data/seed";
import { maskIdNumber, validateIdFormat, verifyIdentityRecord } from "../utils/verificationAndExcel";
import { BrandLogo, ScientificCalculatorModal } from "./BrandAndPwa";

interface StudentPortalProps {
  student: StudentProfile;
  allStudents: StudentProfile[];
  pins: AccessPinRecord[];
  subjects: SubjectConfig[];
  questions: QuestionItem[];
  attempts: ExamAttempt[];
  activeSession: ActiveExamSession | null;
  verificationApiUrl: string;
  onSelectStudent: (id: string) => void;
  onSaveStudent: (profile: StudentProfile) => void;
  onUpdateActiveSession: (session: ActiveExamSession | null) => void;
  onRecordAttempt: (attempt: ExamAttempt, usedPin?: string) => void;
}

export const StudentPortal: React.FC<StudentPortalProps> = ({
  student,
  allStudents,
  pins,
  questions,
  attempts,
  activeSession,
  verificationApiUrl,
  onSelectStudent,
  onSaveStudent,
  onUpdateActiveSession,
  onRecordAttempt,
}) => {
  const [view, setView] = useState<"dashboard" | "exam" | "results">(activeSession ? "exam" : "dashboard");
  const [latestAttempt, setLatestAttempt] = useState<ExamAttempt | null>(attempts[0] || null);
  const [showCalc, setShowCalc] = useState(false);
  const [pinInput, setPinInput] = useState(student.accessPin || "");
  const [pinMsg, setPinMsg] = useState("");
  const [idMsg, setIdMsg] = useState("");
  const [verifying, setVerifying] = useState(false);

  const [showRegisterModal, setShowRegisterModal] = useState(false);
  const [regName, setRegName] = useState("");
  const [regContact, setRegContact] = useState("");
  const [regInst, setRegInst] = useState("");
  const [regCourse, setRegCourse] = useState("");
  const [regIdType, setRegIdType] = useState<IdType>("NIN");
  const [regIdNum, setRegIdNum] = useState("");
  const [regPassport, setRegPassport] = useState<string | undefined>(undefined);

  const [editIdType, setEditIdType] = useState<IdType>(student.idType);
  const [editIdNum, setEditIdNum] = useState(student.idNumber);

  useEffect(() => {
    setEditIdType(student.idType);
    setEditIdNum(student.idNumber);
    setPinInput(student.accessPin || "");
  }, [student.id]);

  useEffect(() => {
    if (view !== "exam" || !activeSession) return;
    const timer = window.setInterval(() => {
      if (activeSession.remainingSeconds <= 1) {
        window.clearInterval(timer);
        finishExam(activeSession);
      } else {
        onUpdateActiveSession({
          ...activeSession,
          remainingSeconds: activeSession.remainingSeconds - 1,
          updatedAt: new Date().toISOString(),
        });
      }
    }, 1000);
    return () => window.clearInterval(timer);
  }, [view, activeSession]);

  useEffect(() => {
    if (view !== "exam" || !activeSession) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (["INPUT", "TEXTAREA", "SELECT"].includes((e.target as HTMLElement)?.tagName)) return;
      const k = e.key.toUpperCase();
      const currentQ = questions.find((q) => q.id === activeSession.questionIds[activeSession.currentIndex]);
      if (currentQ && ["A", "B", "C", "D"].includes(k)) {
        selectOption(currentQ.id, k as OptionKey);
      } else if (k === "N") {
        goToIndex(Math.min(activeSession.questionIds.length - 1, activeSession.currentIndex + 1));
      } else if (k === "P") {
        goToIndex(Math.max(0, activeSession.currentIndex - 1));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [view, activeSession, questions]);

  const handleVerifyId = async () => {
    setVerifying(true);
    setIdMsg("");
    const roster = allStudents.filter((s) => s.verificationStatus === "Verified").map((s) => s.idNumber);
    const res = await verifyIdentityRecord(editIdType, editIdNum, verificationApiUrl, roster);
    const updated: StudentProfile = {
      ...student,
      idType: editIdType,
      idNumber: editIdNum.trim().toUpperCase(),
      verificationStatus: res.status,
      verificationSource: res.source,
    };
    onSaveStudent(updated);
    setIdMsg(`${res.status} Ã¢â‚¬â€ ${res.source}`);
    setVerifying(false);
  };

  const handleActivatePin = () => {
    const code = pinInput.trim().toUpperCase();
    const found = pins.find((p) => p.pin.toUpperCase() === code);
    if (!found) {
      setPinMsg("Invalid PIN. Try DH-2026-8841 or DH-2026-9001.");
      return;
    }
    if (found.status === "Revoked") {
      setPinMsg("This Access PIN has been revoked by Admin.");
      return;
    }
    if (found.usesCount >= found.maxUses) {
      setPinMsg("This Access PIN has reached its maximum usage limit.");
      return;
    }
    onSaveStudent({ ...student, accessPin: found.pin });
    setPinMsg(`Access PIN ${found.pin} activated!`);
  };

  const toggleElective = (subj: string) => {
    if (subj === "Use of English") return;
    const electives = student.selectedSubjects.filter((s) => s !== "Use of English");
    let nextElectives: string[];
    if (electives.includes(subj)) {
      nextElectives = electives.filter((s) => s !== subj);
    } else {
      if (electives.length >= 3) return;
      nextElectives = [...electives, subj];
    }
    onSaveStudent({
      ...student,
      selectedSubjects: ["Use of English", ...nextElectives],
    });
  };

  const canStartExam = (): { ok: boolean; reason: string } => {
    if (student.verificationStatus !== "Verified") {
      return { ok: false, reason: "Verify your NIN or Voter's Card (VIN) before starting practice exams." };
    }
    if (!student.accessPin) {
      return { ok: false, reason: "Activate a valid Admin Access PIN to unlock exams." };
    }
    if (student.selectedSubjects.length !== 4) {
      return { ok: false, reason: "Select Use of English + 3 elective subjects (4 total)." };
    }
    return { ok: true, reason: "" };
  };

  const startExam = (mode: "full-mock" | "single-subject", singleSubj?: string) => {
    const check = canStartExam();
    if (!check.ok) {
      setPinMsg(check.reason);
      return;
    }
    const targetSubjects = mode === "full-mock" ? student.selectedSubjects : [singleSubj || student.selectedSubjects[0]];
    const pool = questions.filter((q) => targetSubjects.includes(q.subject));
    const chosen = pool.length > 0 ? pool : questions.slice(0, 4);
    const session: ActiveExamSession = {
      studentId: student.id,
      mode,
      subjects: targetSubjects,
      questionIds: chosen.map((q) => q.id),
      answers: {},
      reviewed: [],
      currentIndex: 0,
      activeSubject: targetSubjects[0],
      remainingSeconds: mode === "full-mock" ? 7200 : 3600,
      updatedAt: new Date().toISOString(),
    };
    onUpdateActiveSession(session);
    setView("exam");
  };

  const selectOption = (qid: string, opt: OptionKey) => {
    if (!activeSession) return;
    onUpdateActiveSession({
      ...activeSession,
      answers: { ...activeSession.answers, [qid]: opt },
      updatedAt: new Date().toISOString(),
    });
  };

  const clearAnswer = (qid: string) => {
    if (!activeSession) return;
    const copy = { ...activeSession.answers };
    delete copy[qid];
    onUpdateActiveSession({ ...activeSession, answers: copy, updatedAt: new Date().toISOString() });
  };

  const toggleReview = (qid: string) => {
    if (!activeSession) return;
    const exists = activeSession.reviewed.includes(qid);
    const nextRev = exists ? activeSession.reviewed.filter((id) => id !== qid) : [...activeSession.reviewed, qid];
    onUpdateActiveSession({ ...activeSession, reviewed: nextRev, updatedAt: new Date().toISOString() });
  };

  const goToIndex = (idx: number) => {
    if (!activeSession) return;
    const q = questions.find((item) => item.id === activeSession.questionIds[idx]);
    onUpdateActiveSession({
      ...activeSession,
      currentIndex: idx,
      activeSubject: q ? q.subject : activeSession.activeSubject,
      updatedAt: new Date().toISOString(),
    });
  };

  const finishExam = (session: ActiveExamSession) => {
    const examQuestions = session.questionIds
      .map((id) => questions.find((q) => q.id === id))
      .filter((q): q is QuestionItem => Boolean(q));

    let totalCorrect = 0;
    const subjMap: Record<string, { correct: number; total: number }> = {};
    const topicMap: Record<string, { subject: string; topic: string; correct: number; total: number }> = {};

    for (const s of session.subjects) {
      subjMap[s] = { correct: 0, total: 0 };
    }

    for (const q of examQuestions) {
      if (!subjMap[q.subject]) subjMap[q.subject] = { correct: 0, total: 0 };
      subjMap[q.subject].total += 1;

      const tKey = `${q.subject}::${q.topic}`;
      if (!topicMap[tKey]) topicMap[tKey] = { subject: q.subject, topic: q.topic, correct: 0, total: 0 };
      topicMap[tKey].total += 1;

      if (session.answers[q.id] === q.correctAnswer) {
        totalCorrect += 1;
        subjMap[q.subject].correct += 1;
        topicMap[tKey].correct += 1;
      }
    }

    const subjectScores = Object.entries(subjMap).map(([subject, st]) => ({
      subject,
      correct: st.correct,
      total: st.total,
      scaled100: st.total > 0 ? Math.round((st.correct / st.total) * 100) : 0,
    }));

    const topicBreakdown = Object.values(topicMap).map((t) => ({
      ...t,
      accuracy: t.total > 0 ? Math.round((t.correct / t.total) * 100) : 0,
    }));

    const totalEstimatedScore400 =
      session.mode === "full-mock"
        ? subjectScores.reduce((acc, item) => acc + item.scaled100, 0)
        : Math.round(((totalCorrect / Math.max(1, examQuestions.length)) * 100) * 4);

    const accuracyPercent =
      examQuestions.length > 0 ? Math.round((totalCorrect / examQuestions.length) * 1000) / 10 : 0;

    const attempt: ExamAttempt = {
      id: `att-${Date.now()}`,
      studentId: session.studentId,
      mode: session.mode,
      subjects: session.subjects,
      takenAt: new Date().toISOString().slice(0, 10),
      totalEstimatedScore400,
      accuracyPercent,
      subjectScores,
      topicBreakdown,
      answers: session.answers,
      questionIds: session.questionIds,
    };

    onRecordAttempt(attempt, student.accessPin);
    onUpdateActiveSession(null);
    setLatestAttempt(attempt);
    setView("results");
  };

  const handleRegisterStudent = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateIdFormat(regIdType, regIdNum);
    const newStudent: StudentProfile = {
      id: `stu-${Date.now()}`,
      fullName: regName.trim() || "New Candidate",
      emailOrPhone: regContact.trim() || "08000000000",
      targetInstitution: regInst.trim() || "Federal University",
      targetCourse: regCourse.trim() || "Computer Science",
      passportDataUrl: regPassport,
      idType: regIdType,
      idNumber: check.cleaned,
      verificationStatus: check.valid ? "Verified" : "Pending Verification",
      verificationSource: check.valid ? "Format Verified on Registration" : check.message,
      accessPin: "",
      selectedSubjects: ["Use of English", "Mathematics", "Physics", "Chemistry"],
      createdAt: new Date().toISOString().slice(0, 10),
    };
    onSaveStudent(newStudent);
    onSelectStudent(newStudent.id);
    setShowRegisterModal(false);
    setRegName("");
    setRegContact("");
    setRegInst("");
    setRegCourse("");
    setRegIdNum("");
    setRegPassport(undefined);
  };

  const studentAttempts = attempts.filter((a) => a.studentId === student.id);
  const latestScore400 = studentAttempts[0]?.totalEstimatedScore400 ?? 0;
  const allTopics = studentAttempts.flatMap((a) => a.topicBreakdown);
  const strengths = allTopics.filter((t) => t.accuracy >= 70);
  const weaknesses = allTopics.filter((t) => t.accuracy < 60);

  const formatTimer = (sec: number) => {
    const h = Math.floor(sec / 3600);
    const m = Math.floor((sec % 3600) / 60);
    const s = sec % 60;
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  if (view === "exam" && activeSession) {
    const currentQ = questions.find((q) => q.id === activeSession.questionIds[activeSession.currentIndex]);
    const answeredCount = Object.keys(activeSession.answers).length;
    const totalQ = activeSession.questionIds.length;
    const durationMins = Math.max(1, Math.round((activeSession.mode === "full-mock" ? 7200 : 3600) / 60));

    return (
      <div className="min-h-screen bg-[#eef2f6] flex flex-col justify-between text-slate-900">
        {/* Top CBT Header Bar */}
        <div className="bg-[#0f2342] text-white px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 border-b-2 border-[#eab308]">
          <div className="flex items-center gap-3">
            <BrandLogo size={36} />
            <div>
              <div className="text-sm font-extrabold tracking-wide leading-tight">DAN HAZA JAMB CBT</div>
              <div className="text-[10px] uppercase tracking-wider text-amber-300 font-semibold">
                COMPUTER BASED TEST
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <div className="bg-[#16325c] border border-blue-400/30 px-3.5 py-1.5 rounded-lg flex items-center gap-2">
              <span className="text-[11px] text-blue-200 font-medium">Time Left</span>
              <span className="font-mono font-extrabold text-sm text-[#eab308]">
                {formatTimer(activeSession.remainingSeconds)}
              </span>
            </div>
          </div>
        </div>

        {/* Main Split Exam Workspace */}
        <div className="flex-1 max-w-[1400px] w-full mx-auto p-3 sm:p-4 grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
          {/* Left Candidate & Questions Navigation Sidebar */}
          <aside className="lg:col-span-3 bg-white rounded-xl border border-slate-200 shadow-sm p-3.5 space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-slate-100">
              {student.passportDataUrl ? (
                <img
                  src={student.passportDataUrl}
                  alt={student.fullName}
                  className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                />
              ) : (
                <div className="w-12 h-12 rounded-lg bg-[#0f2342] text-[#eab308] font-extrabold flex items-center justify-center text-base shrink-0">
                  {student.fullName.slice(0, 2).toUpperCase()}
                </div>
              )}
              <div className="min-w-0">
                <div className="font-extrabold text-xs sm:text-sm text-[#0f2342] truncate uppercase">
                  {student.fullName}
                </div>
                <div className="text-[11px] text-slate-500 font-mono truncate">
                  {student.idType}: {maskIdNumber(student.idNumber)}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-xs bg-slate-50 p-2.5 rounded-lg border border-slate-100">
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Exam</div>
                <div className="font-bold text-[#0f2342] mt-0.5">UTME 2026/2027</div>
              </div>
              <div>
                <div className="text-[10px] uppercase font-bold text-slate-400">Duration</div>
                <div className="font-bold text-[#0f2342] mt-0.5">{durationMins} mins</div>
              </div>
            </div>

            {/* Questions Navigation Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-bold text-[#0f2342]">Questions navigation</span>
                <span className="text-slate-500 flex items-center gap-1.5">
                  <span className="inline-block w-2 h-2 rounded-full bg-[#1d4ed8]" /> Answered
                  <span className="inline-block w-2 h-2 rounded-full bg-[#eab308]" /> Current
                </span>
              </div>

              <div className="grid grid-cols-10 gap-1">
                {activeSession.questionIds.map((qid, idx) => {
                  const isCurr = idx === activeSession.currentIndex;
                  const isRev = activeSession.reviewed.includes(qid);
                  const isAns = Boolean(activeSession.answers[qid]);
                  let cls = "bg-white text-slate-700 border-slate-200 hover:bg-slate-50";
                  if (isCurr) cls = "bg-[#eab308] text-[#0f2342] border-[#eab308] font-extrabold";
                  else if (isRev) cls = "bg-amber-100 text-amber-900 border-amber-400 font-bold";
                  else if (isAns) cls = "bg-[#1d4ed8] text-white border-[#1d4ed8] font-bold";
                  return (
                    <button
                      key={qid}
                      type="button"
                      onClick={() => goToIndex(idx)}
                      className={`h-7 rounded border text-[11px] flex items-center justify-center cursor-pointer transition ${cls}`}
                    >
                      {idx + 1}
                    </button>
                  );
                })}
              </div>
            </div>

            <button
              type="button"
              onClick={() => finishExam(activeSession)}
              className="w-full py-2.5 px-4 rounded-lg bg-[#0f2342] hover:bg-[#1d4ed8] text-white font-bold text-xs flex items-center justify-center gap-2 transition cursor-pointer"
            >
              <span>Submit Exam</span>
              <Send className="w-3.5 h-3.5 text-[#eab308]" />
            </button>
          </aside>

          {/* Right Question Sheet Card with Diagonal Watermark */}
          <section className="lg:col-span-9 bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden relative">
            {/* Subtle Diagonal Candidate Watermark */}
            <div
              aria-hidden="true"
              className="pointer-events-none select-none absolute inset-0 overflow-hidden opacity-[0.045] grid grid-cols-3 gap-12 place-items-center -rotate-24 scale-125"
            >
              {Array.from({ length: 12 }).map((_, i) => (
                <span key={i} className="text-xl font-black tracking-widest uppercase text-[#0f2342] whitespace-nowrap">
                  {student.fullName}
                </span>
              ))}
            </div>

            <div className="relative z-10 p-4 sm:p-6 space-y-5">
              {/* Top Session & Subject Tabs */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3">
                <div>
                  <h2 className="text-base sm:text-lg font-extrabold text-[#0f2342]">
                    UTME Practice Session 2026/2027
                  </h2>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    {activeSession.subjects.map((subj) => {
                      const firstIdx = activeSession.questionIds.findIndex(
                        (id) => questions.find((q) => q.id === id)?.subject === subj
                      );
                      const isActiveSubj = currentQ?.subject === subj || activeSession.activeSubject === subj;
                      return (
                        <button
                          key={subj}
                          type="button"
                          onClick={() => {
                            if (firstIdx >= 0) goToIndex(firstIdx);
                          }}
                          className={`px-2.5 py-1 rounded text-[11px] font-bold transition cursor-pointer ${
                            isActiveSubj
                              ? "bg-[#0f2342] text-white"
                              : "bg-slate-100 text-slate-600 hover:bg-blue-50 hover:text-[#1d4ed8]"
                          }`}
                        >
                          {subj}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <span className="px-3 py-1 rounded-full text-[11px] font-bold bg-amber-50 text-amber-900 border border-amber-300">
                  CBT Examination
                </span>
              </div>

              {/* Section Banner */}
              <div className="text-center border-b border-slate-100 pb-3">
                <div className="text-[11px] font-extrabold tracking-widest uppercase text-[#1d4ed8]">
                  SECTION A Ã¢â‚¬Â¢ {currentQ?.topic || "GENERAL"}
                </div>
                <div className="text-[11px] text-slate-400 mt-0.5">
                  Instruction: Read each question carefully before choosing your answer.
                </div>
              </div>

              {/* Question Prompt & Options */}
              {currentQ ? (
                <div className="space-y-4">
                  <div className="flex items-start gap-3">
                    <span className="px-2.5 py-1 rounded bg-[#1d4ed8] text-white font-mono font-extrabold text-xs shrink-0 mt-0.5">
                      Q{activeSession.currentIndex + 1}
                    </span>
                    <p className="text-sm sm:text-base font-bold text-[#0f2342] leading-relaxed">
                      {currentQ.question}
                    </p>
                  </div>

                  <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400">
                    CHOOSE ONE ANSWER (KEYS AÃ¢â‚¬â€œD)
                  </div>

                  <div className="space-y-2.5">
                    {(["A", "B", "C", "D"] as OptionKey[]).map((opt) => {
                      const labelMap: Record<OptionKey, string> = {
                        A: currentQ.optionA,
                        B: currentQ.optionB,
                        C: currentQ.optionC,
                        D: currentQ.optionD,
                      };
                      const selected = activeSession.answers[currentQ.id] === opt;
                      return (
                        <button
                          key={opt}
                          type="button"
                          onClick={() => selectOption(currentQ.id, opt)}
                          className={`w-full text-left px-4 py-3 rounded-lg border transition flex items-center gap-3 cursor-pointer ${
                            selected
                              ? "border-[#1d4ed8] bg-blue-50/90 text-[#0f2342] font-bold shadow-xs"
                              : "border-slate-200 bg-white/90 hover:border-blue-300 text-slate-700"
                          }`}
                        >
                          <span
                            className={`w-4 h-4 rounded-full border-2 flex items-center justify-center shrink-0 ${
                              selected ? "border-[#1d4ed8]" : "border-slate-300"
                            }`}
                          >
                            {selected && <span className="w-2 h-2 rounded-full bg-[#1d4ed8]" />}
                          </span>
                          <span className="text-xs sm:text-sm">
                            <strong className="mr-1.5 text-[#0f2342]">{opt}.</strong>
                            {labelMap[opt]}
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  {/* Helper Actions: Review & Clear */}
                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => toggleReview(currentQ.id)}
                        className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-bold border cursor-pointer ${
                          activeSession.reviewed.includes(currentQ.id)
                            ? "bg-[#eab308] text-[#0f2342] border-[#eab308]"
                            : "bg-white text-slate-600 border-slate-200 hover:bg-slate-50"
                        }`}
                      >
                        <Flag className="w-3.5 h-3.5" />
                        {activeSession.reviewed.includes(currentQ.id) ? "Marked for Review" : "Mark for Review"}
                      </button>
                      <button
                        type="button"
                        onClick={() => clearAnswer(currentQ.id)}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-100 text-slate-600 hover:bg-slate-200 cursor-pointer"
                      >
                        <RotateCcw className="w-3.5 h-3.5" />
                        Clear
                      </button>
                    </div>
                    <span className="text-[11px] text-slate-400">
                      Shortcuts: AÃ¢â‚¬â€œD answer Ã¢â‚¬Â¢ N next Ã¢â‚¬Â¢ P previous
                    </span>
                  </div>
                </div>
              ) : null}

              {/* Bottom Navigation Bar with Attempted Counter & Calculator */}
              <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between gap-3">
                <button
                  type="button"
                  disabled={activeSession.currentIndex === 0}
                  onClick={() => goToIndex(activeSession.currentIndex - 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  Previous
                </button>

                <div className="flex flex-col items-center">
                  <div className="px-4 py-1.5 rounded-lg bg-[#0f2342] text-white font-mono font-extrabold text-xs sm:text-sm">
                    {answeredCount} / {totalQ}
                  </div>
                  <span className="text-[10px] font-semibold text-slate-400 mt-0.5">Attempted</span>
                  <button
                    type="button"
                    onClick={() => setShowCalc((v) => !v)}
                    className="mt-1 inline-flex items-center gap-1 text-[11px] font-bold text-[#1d4ed8] hover:underline cursor-pointer"
                  >
                    <Calculator className="w-3 h-3" />
                    Calculator
                  </button>
                </div>

                <button
                  type="button"
                  disabled={activeSession.currentIndex === totalQ - 1}
                  onClick={() => goToIndex(activeSession.currentIndex + 1)}
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#1d4ed8] hover:bg-blue-700 text-white text-xs font-bold disabled:opacity-40 cursor-pointer"
                >
                  <span>Next</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </section>
        </div>

        {/* Bottom-Right Connection Status Pill */}
        <div className="px-4 pb-3 flex justify-end">
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg bg-[#0f2342] text-white text-xs font-semibold shadow">
            <span className="w-2 h-2 rounded-full bg-emerald-400" />
            <span>Connected to CBT Engine</span>
          </div>
        </div>

        {showCalc && <ScientificCalculatorModal onClose={() => setShowCalc(false)} />}
      </div>
    );
  }

  if (view === "results" && latestAttempt) {
    const reviewQuestions = latestAttempt.questionIds
      .map((id) => questions.find((q) => q.id === id))
      .filter((q): q is QuestionItem => Boolean(q));

    return (
      <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
        <div className="bg-white rounded-xl border border-slate-200 p-6 shadow-sm flex flex-wrap items-center justify-between gap-4">
          <div>
            <div className="text-xs font-bold uppercase text-[#1d4ed8]">Post-Exam UTME Result Breakdown</div>
            <h2 className="text-2xl font-extrabold text-[#0f2342] mt-1">
              Estimated Score: <span className="text-[#1d4ed8]">{latestAttempt.totalEstimatedScore400}</span> / 400
            </h2>
            <p className="text-sm text-slate-600 mt-1">
              Accuracy: <strong>{latestAttempt.accuracyPercent}%</strong> Ã¢â‚¬Â¢ Date: {latestAttempt.takenAt}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setView("dashboard")}
            className="px-4 py-2 rounded-lg bg-[#0f2342] text-white font-bold text-sm hover:bg-[#1d4ed8] cursor-pointer"
          >
            Back to Dashboard
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          {latestAttempt.subjectScores.map((s) => (
            <div key={s.subject} className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm">
              <div className="text-xs font-bold text-slate-500">{s.subject}</div>
              <div className="text-2xl font-extrabold text-[#0f2342] mt-1">{s.scaled100} / 100</div>
              <div className="text-xs text-slate-600 mt-1">
                {s.correct} of {s.total} correct
              </div>
            </div>
          ))}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="bg-emerald-50 border border-emerald-200 rounded-xl p-4">
            <div className="flex items-center gap-2 font-bold text-emerald-900 mb-2">
              <TrendingUp className="w-4 h-4" />
              Areas of Strength (Ã¢â€°Â¥ 70%)
            </div>
            {latestAttempt.topicBreakdown.filter((t) => t.accuracy >= 70).length === 0 ? (
              <p className="text-xs text-emerald-800">Complete more questions per topic to build strengths.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {latestAttempt.topicBreakdown
                  .filter((t) => t.accuracy >= 70)
                  .map((t) => (
                    <span
                      key={`${t.subject}-${t.topic}`}
                      className="px-2.5 py-1 rounded-full bg-white text-emerald-900 border border-emerald-300 text-xs font-semibold"
                    >
                      {t.subject}: {t.topic} ({t.accuracy}%)
                    </span>
                  ))}
              </div>
            )}
          </div>

          <div className="bg-amber-50 border border-amber-300 rounded-xl p-4">
            <div className="flex items-center gap-2 font-bold text-amber-950 mb-2">
              <AlertTriangle className="w-4 h-4 text-[#eab308]" />
              Areas of Weakness (&lt; 60%)
            </div>
            {latestAttempt.topicBreakdown.filter((t) => t.accuracy < 60).length === 0 ? (
              <p className="text-xs text-amber-900">No weak topics detected in this attempt.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                {latestAttempt.topicBreakdown
                  .filter((t) => t.accuracy < 60)
                  .map((t) => (
                    <span
                      key={`${t.subject}-${t.topic}`}
                      className="px-2.5 py-1 rounded-full bg-white text-amber-950 border border-amber-400 text-xs font-semibold"
                    >
                      {t.subject}: {t.topic} ({t.accuracy}%)
                    </span>
                  ))}
              </div>
            )}
          </div>
        </div>

        {reviewQuestions.length > 0 && (
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-[#0f2342]">Question-by-Question Review</h3>
            {reviewQuestions.map((q, idx) => {
              const picked = latestAttempt.answers[q.id];
              const isRight = picked === q.correctAnswer;
              return (
                <div key={q.id} className="p-3.5 rounded-lg border border-slate-200 space-y-1.5">
                  <div className="flex items-center justify-between text-xs font-bold">
                    <span className="text-[#1d4ed8]">
                      #{idx + 1} Ã¢â‚¬Â¢ {q.subject} ({q.topic})
                    </span>
                    <span className={isRight ? "text-emerald-700" : "text-rose-700"}>
                      {isRight ? "Correct" : `Your Answer: ${picked || "None"} Ã¢â‚¬Â¢ Correct: ${q.correctAnswer}`}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900">{q.question}</div>
                  <div className="text-xs text-slate-600 bg-slate-50 p-2 rounded">
                    <strong>Explanation:</strong> {q.explanation}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-xs font-bold uppercase text-slate-500">Active Candidate:</span>
          <select
            value={student.id}
            onChange={(e) => onSelectStudent(e.target.value)}
            className="px-3 py-1.5 rounded-lg border border-slate-300 text-sm font-semibold text-[#0f2342]"
          >
            {allStudents.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} ({s.idType}: {maskIdNumber(s.idNumber)})
              </option>
            ))}
          </select>
        </div>
        <button
          type="button"
          onClick={() => setShowRegisterModal(true)}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d4ed8] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
        >
          <UserPlus className="w-4 h-4" />
          New Student Registration
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="bg-[#0f2342] text-white rounded-xl p-5 shadow-sm border-b-4 border-[#eab308]">
          <div className="flex items-center gap-3">
            <BrandLogo size={48} />
            <div>
              <div className="font-extrabold text-lg">{student.fullName}</div>
              <div className="text-xs text-blue-200">{student.targetCourse}</div>
              <div className="text-xs text-amber-300">{student.targetInstitution}</div>
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-500">Estimated UTME Score</span>
            <Award className="w-5 h-5 text-[#eab308]" />
          </div>
          <div className="text-3xl font-extrabold text-[#0f2342] mt-2">
            {latestScore400} <span className="text-base font-semibold text-slate-400">/ 400</span>
          </div>
          <div className="text-xs text-slate-500 mt-1">{studentAttempts.length} completed attempt(s)</div>
        </div>

        <div className="bg-white rounded-xl p-5 border border-slate-200 shadow-sm space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-bold uppercase text-slate-500">Identity &amp; Access PIN</span>
            <ShieldCheck className="w-5 h-5 text-[#1d4ed8]" />
          </div>
          <div className="flex items-center gap-2">
            <span
              className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${
                student.verificationStatus === "Verified"
                  ? "bg-emerald-100 text-emerald-800"
                  : student.verificationStatus === "Pending Verification"
                  ? "bg-amber-100 text-amber-900"
                  : "bg-rose-100 text-rose-800"
              }`}
            >
              {student.verificationStatus}
            </span>
            <span className="text-xs font-mono text-slate-600">
              {student.idType}: {maskIdNumber(student.idNumber)}
            </span>
          </div>
          <div className="text-xs text-slate-600">
            Access PIN: <strong>{student.accessPin || "Not Activated"}</strong>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-bold text-[#0f2342]">
            <ShieldCheck className="w-5 h-5 text-[#1d4ed8]" />
            NIN (11 Digits) / Voter&apos;s Card VIN (19 Chars) Verification
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <select
              value={editIdType}
              onChange={(e) => setEditIdType(e.target.value as IdType)}
              className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold"
            >
              <option value="NIN">NIN (11 digits)</option>
              <option value="VIN">VIN (19 chars)</option>
            </select>
            <input
              type="text"
              value={editIdNum}
              onChange={(e) => setEditIdNum(e.target.value)}
              placeholder={editIdType === "NIN" ? "Enter 11-digit NIN" : "Enter 19-char VIN"}
              className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
            />
          </div>
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-slate-500">
              {validateIdFormat(editIdType, editIdNum).message}
            </span>
            <button
              type="button"
              disabled={verifying}
              onClick={handleVerifyId}
              className="px-4 py-2 rounded-lg bg-[#1d4ed8] hover:bg-blue-700 text-white text-xs font-bold cursor-pointer"
            >
              {verifying ? "Verifying..." : "Verify NIN / Voter's Card"}
            </button>
          </div>
          {idMsg && <div className="text-xs font-semibold text-[#0f2342] bg-blue-50 p-2 rounded">{idMsg}</div>}
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <div className="flex items-center gap-2 font-bold text-[#0f2342]">
            <KeyRound className="w-5 h-5 text-[#eab308]" />
            Student Access PIN Activation
          </div>
          <p className="text-xs text-slate-600">
            Enter your Admin-issued Access PIN (e.g., <code className="font-bold">DH-2026-8841</code> or{" "}
            <code className="font-bold">DH-2026-9001</code>) to unlock practice sessions.
          </p>
          <div className="flex gap-2">
            <input
              type="text"
              value={pinInput}
              onChange={(e) => setPinInput(e.target.value)}
              placeholder="DH-XXXX-XXXX"
              className="flex-1 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono uppercase"
            />
            <button
              type="button"
              onClick={handleActivatePin}
              className="px-4 py-2 rounded-lg bg-[#0f2342] hover:bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer"
            >
              Activate PIN
            </button>
          </div>
          {pinMsg && <div className="text-xs font-semibold text-[#0f2342] bg-amber-50 p-2 rounded">{pinMsg}</div>}
        </div>
      </div>

      <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-bold text-[#0f2342]">
            <BookOpen className="w-5 h-5 text-[#1d4ed8]" />
            JAMB Subject Combination ({student.selectedSubjects.length} / 4 Selected)
          </div>
          <span className="text-xs font-semibold text-slate-500">
            Use of English is compulsory + pick 3 electives
          </span>
        </div>

        <div className="flex flex-wrap gap-2">
          <span className="px-3 py-1.5 rounded-lg bg-[#0f2342] text-amber-300 text-xs font-bold">
            Use of English (Required)
          </span>
          {ELECTIVE_SUBJECTS.map((subj) => {
            const active = student.selectedSubjects.includes(subj);
            const disabled = !active && student.selectedSubjects.length >= 4;
            return (
              <button
                key={subj}
                type="button"
                disabled={disabled}
                onClick={() => toggleElective(subj)}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold border transition cursor-pointer ${
                  active
                    ? "bg-[#1d4ed8] text-white border-[#1d4ed8]"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:border-blue-300 disabled:opacity-40"
                }`}
              >
                {subj} {active ? "Ã¢Å“â€œ" : ""}
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-3 pt-2 border-t">
          <button
            type="button"
            onClick={() => startExam("full-mock")}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#eab308] hover:bg-amber-400 text-[#0f2342] font-extrabold text-sm shadow-sm cursor-pointer"
          >
            <Play className="w-4 h-4" />
            Start Full 4-Subject Mock
          </button>

          {student.selectedSubjects.map((subj) => (
            <button
              key={subj}
              type="button"
              onClick={() => startExam("single-subject", subj)}
              className="px-3.5 py-2 rounded-xl border border-[#1d4ed8] text-[#1d4ed8] hover:bg-blue-50 text-xs font-bold cursor-pointer"
            >
              Practice {subj}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="font-bold text-[#0f2342]">Areas of Strength &amp; Weakness</h3>
          <div>
            <div className="text-xs font-bold text-emerald-700 mb-1">Strengths</div>
            <div className="flex flex-wrap gap-1.5">
              {strengths.length > 0 ? (
                strengths.map((s, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-800 border border-emerald-200 text-xs font-semibold">
                    {s.topic} ({s.accuracy}%)
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">Take a practice exam to calculate topic strengths.</span>
              )}
            </div>
          </div>
          <div>
            <div className="text-xs font-bold text-amber-800 mb-1">Weaknesses</div>
            <div className="flex flex-wrap gap-1.5">
              {weaknesses.length > 0 ? (
                weaknesses.map((w, i) => (
                  <span key={i} className="px-2.5 py-1 rounded-full bg-amber-50 text-amber-900 border border-amber-300 text-xs font-semibold">
                    {w.topic} ({w.accuracy}%)
                  </span>
                ))
              ) : (
                <span className="text-xs text-slate-500">No weak topics flagged yet.</span>
              )}
            </div>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
          <h3 className="font-bold text-[#0f2342]">Recent Exam Attempts</h3>
          {studentAttempts.length === 0 ? (
            <p className="text-xs text-slate-500">No attempts recorded yet.</p>
          ) : (
            <div className="space-y-2">
              {studentAttempts.map((att) => (
                <div key={att.id} className="flex items-center justify-between p-3 rounded-lg bg-slate-50 border border-slate-200">
                  <div>
                    <div className="text-xs font-bold text-[#0f2342]">
                      {att.mode === "full-mock" ? "Full 4-Subject Mock" : att.subjects[0]} Ã¢â‚¬Â¢ {att.takenAt}
                    </div>
                    <div className="text-xs text-slate-600">Accuracy: {att.accuracyPercent}%</div>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-extrabold text-[#1d4ed8]">{att.totalEstimatedScore400}/400</span>
                    <button
                      type="button"
                      onClick={() => {
                        setLatestAttempt(att);
                        setView("results");
                      }}
                      className="text-xs font-bold underline text-[#0f2342] cursor-pointer"
                    >
                      Review
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {showRegisterModal && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <form
            onSubmit={handleRegisterStudent}
            className="bg-white rounded-xl max-w-lg w-full p-6 shadow-2xl border border-slate-200 space-y-3"
          >
            <div className="flex items-center justify-between border-b pb-2">
              <h3 className="font-extrabold text-[#0f2342] flex items-center gap-2">
                <CheckCircle2 className="w-5 h-5 text-[#1d4ed8]" />
                Student Profile &amp; NIN/VIN Registration
              </h3>
              <button
                type="button"
                onClick={() => setShowRegisterModal(false)}
                className="text-xs font-bold text-slate-500"
              >
                Close
              </button>
            </div>
            <input
              required
              type="text"
              value={regName}
              onChange={(e) => setRegName(e.target.value)}
              placeholder="Full Name"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <input
              required
              type="text"
              value={regContact}
              onChange={(e) => setRegContact(e.target.value)}
              placeholder="Email or Phone Number"
              className="w-full px-3 py-2 rounded-lg border border-slate-300 text-sm"
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                value={regInst}
                onChange={(e) => setRegInst(e.target.value)}
                placeholder="Target Institution"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
              <input
                type="text"
                value={regCourse}
                onChange={(e) => setRegCourse(e.target.value)}
                placeholder="Target Course"
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <select
                value={regIdType}
                onChange={(e) => setRegIdType(e.target.value as IdType)}
                className="px-3 py-2 rounded-lg border border-slate-300 text-sm font-semibold"
              >
                <option value="NIN">NIN (11 digits)</option>
                <option value="VIN">VIN (19 chars)</option>
              </select>
              <input
                required
                type="text"
                value={regIdNum}
                onChange={(e) => setRegIdNum(e.target.value)}
                placeholder={regIdType === "NIN" ? "11-digit NIN" : "19-char VIN"}
                className="sm:col-span-2 px-3 py-2 rounded-lg border border-slate-300 text-sm font-mono"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1">
                Optional Passport Photo
              </label>
              <input
                type="file"
                accept="image/*"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (!file) return;
                  const reader = new FileReader();
                  reader.onload = () => setRegPassport(String(reader.result));
                  reader.readAsDataURL(file);
                }}
                className="text-xs"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2.5 rounded-lg bg-[#0f2342] hover:bg-[#1d4ed8] text-white font-bold text-sm cursor-pointer"
            >
              Create Candidate Profile
            </button>
          </form>
        </div>
      )}
    </div>
  );
};
