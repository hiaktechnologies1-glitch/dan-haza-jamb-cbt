import {
import React, { useState } from "react";
  Users,
  KeyRound,
  FileSpreadsheet,
  Download,
  Upload,
  Plus,
  Trash2,
  Copy,
  Printer,
  Check,
} from "lucide-react";
import { consumeAccessPin, saveQuestionsBulk } from "../utils/storage";
import {
  AccessPinRecord,
  ExamAttempt,
  OptionKey,
  QuestionItem,
  StudentProfile,
  SubjectConfig,
  VerificationStatus,
} from "../types/cbt";
import {
  downloadQuestionTemplate,
  maskIdNumber,
  ParsedImportRow,
  parseQuestionExcelFile,
} from "../utils/verificationAndExcel";

interface AdminDashboardProps {
  students: StudentProfile[];
  pins: AccessPinRecord[];
  subjects: SubjectConfig[];
  questions: QuestionItem[];
  attempts: ExamAttempt[];
  verificationApiUrl: string;
  onUpdateStudentStatus: (studentId: string, status: VerificationStatus) => void;
  onUpdateApiUrl: (url: string) => void;
  onAddPins: (newPins: AccessPinRecord[]) => void;
  onTogglePinRevoke: (pinCode: string) => void;
  onAssignPinToStudent: (pinCode: string, studentId: string) => void;
  onAddSubject: (name: string, topics: string[]) => void;
  onImportQuestions: (items: QuestionItem[]) => void;
  onAddSingleQuestion: (item: QuestionItem) => void;
  onDeleteQuestion: (id: string) => void;
}

export const AdminDashboard: React.FC<AdminDashboardProps> = ({
  students,
  pins,
  subjects,
  questions,
  attempts,
  verificationApiUrl,
  onUpdateStudentStatus,
  onUpdateApiUrl,
  onAddPins,
  onTogglePinRevoke,
  onAssignPinToStudent,
  onAddSubject,
  onImportQuestions,
  onAddSingleQuestion,
  onDeleteQuestion,
}) => {
  const [tab, setTab] = useState<"students" | "pins" | "bank">("students");
  const [apiInput, setApiInput] = useState(verificationApiUrl);
  const [batchCount, setBatchCount] = useState(3);
  const [maxUses, setMaxUses] = useState(10);
  const [expiresAt, setExpiresAt] = useState("2027-06-30");
  const [copiedPin, setCopiedPin] = useState("");

  const [newSubjName, setNewSubjName] = useState("");
  const [newSubjTopics, setNewSubjTopics] = useState("Core Concepts, Problem Solving");
  const [parsedRows, setParsedRows] = useState<ParsedImportRow[]>([]);
  const [importMsg, setImportMsg] = useState("");

  const [qSubj, setQSubj] = useState(subjects[0]?.name || "Mathematics");
  const [qTopic, setQTopic] = useState("Algebra");
  const [qText, setQText] = useState("");
  const [optA, setOptA] = useState("");
  const [optB, setOptB] = useState("");
  const [optC, setOptC] = useState("");
  const [optD, setOptD] = useState("");
  const [ans, setAns] = useState<OptionKey>("A");
  const [exp, setExp] = useState("");

  const generatePins = () => {
    const count = Math.max(1, Math.min(50, batchCount));
    const created: AccessPinRecord[] = [];
    for (let i = 0; i < count; i++) {
      const part1 = String(Math.floor(1000 + Math.random() * 9000));
      const part2 = String(Math.floor(1000 + Math.random() * 9000));
      created.push({
        pin: `DH-${part1}-${part2}`,
        status: "Active",
        expiresAt,
        maxUses,
        usesCount: 0,
        createdAt: new Date().toISOString().slice(0, 10),
      });
    }
    onAddPins(created);
  };

  const handleCopy = (code: string) => {
    navigator.clipboard?.writeText(code);
    setCopiedPin(code);
    setTimeout(() => setCopiedPin(""), 1500);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportMsg("");
    const rows = await parseQuestionExcelFile(file, questions.length);
    setParsedRows(rows);
  };

  const commitValidImports = () => {
    const validItems = parsedRows.filter((r) => r.errors.length === 0 && r.item).map((r) => r.item!);
    if (validItems.length === 0) return;
    onImportQuestions(validItems);
    setImportMsg(`Imported ${validItems.length} valid question(s) into Question Bank.`);
    setParsedRows([]);
  };

  const handleCreateSingleQuestion = (e: React.FormEvent) => {
    e.preventDefault();
    if (!qText.trim() || !optA.trim() || !optB.trim() || !optC.trim() || !optD.trim()) return;
    onAddSingleQuestion({
      id: `q-man-${Date.now()}`,
      serialNo: questions.length + 1,
      subject: qSubj,
      topic: qTopic.trim() || "General",
      question: qText.trim(),
      optionA: optA.trim(),
      optionB: optB.trim(),
      optionC: optC.trim(),
      optionD: optD.trim(),
      correctAnswer: ans,
      explanation: exp.trim() || "Review lesson notes.",
    });
    setQText("");
    setOptA("");
    setOptB("");
    setOptC("");
    setOptD("");
    setExp("");
  };

  const avgScore =
    attempts.length > 0
      ? Math.round(attempts.reduce((acc, a) => acc + a.totalEstimatedScore400, 0) / attempts.length)
      : 0;

  return (
    <div className="max-w-7xl mx-auto px-4 py-6 space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-[#0f2342] text-white rounded-xl p-4 border-b-4 border-[#eab308]">
          <div className="text-xs uppercase text-blue-200 font-bold">Registered Candidates</div>
          <div className="text-2xl font-extrabold mt-1">{students.length}</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200">
          <div className="text-xs uppercase text-slate-500 font-bold">Question Bank Size</div>
          <div className="text-2xl font-extrabold text-[#0f2342] mt-1">{questions.length} Questions</div>
        </div>
        <div className="bg-white rounded-xl p-4 border border-slate-200">
          <div className="text-xs uppercase text-slate-500 font-bold">Cohort Average Score</div>
          <div className="text-2xl font-extrabold text-[#1d4ed8] mt-1">{avgScore} / 400</div>
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setTab("students")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            tab === "students" ? "bg-[#0f2342] text-white" : "bg-white text-[#0f2342] border border-slate-200"
          }`}
        >
          <Users className="w-4 h-4" />
          Identity Verification &amp; Students
        </button>
        <button
          type="button"
          onClick={() => setTab("pins")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            tab === "pins" ? "bg-[#0f2342] text-white" : "bg-white text-[#0f2342] border border-slate-200"
          }`}
        >
          <KeyRound className="w-4 h-4" />
          Access PIN Manager
        </button>
        <button
          type="button"
          onClick={() => setTab("bank")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold cursor-pointer ${
            tab === "bank" ? "bg-[#0f2342] text-white" : "bg-white text-[#0f2342] border border-slate-200"
          }`}
        >
          <FileSpreadsheet className="w-4 h-4" />
          Subjects &amp; Excel Question Bank
        </button>
      </div>

      {tab === "students" && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3 className="font-bold text-[#0f2342]">Registered Students &amp; NIN/VIN Roster</h3>
            <div className="flex items-center gap-2">
              <input
                type="url"
                value={apiInput}
                onChange={(e) => setApiInput(e.target.value)}
                placeholder="Optional Live NIN/VIN API URL"
                className="px-3 py-1.5 rounded-lg border border-slate-300 text-xs w-64"
              />
              <button
                type="button"
                onClick={() => onUpdateApiUrl(apiInput.trim())}
                className="px-3 py-1.5 rounded-lg bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer"
              >
                Save API Hook
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-[#0f2342] border-b">
                  <th className="p-2.5">Candidate</th>
                  <th className="p-2.5">ID Type &amp; Number</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">PIN</th>
                  <th className="p-2.5">Admin Action</th>
                </tr>
              </thead>
              <tbody>
                {students.map((st) => (
                  <tr key={st.id} className="border-b">
                    <td className="p-2.5 font-bold text-slate-900">{st.fullName}</td>
                    <td className="p-2.5 font-mono">
                      {st.idType}: {maskIdNumber(st.idNumber)}
                    </td>
                    <td className="p-2.5">
                      <span
                        className={`px-2 py-0.5 rounded-full font-bold ${
                          st.verificationStatus === "Verified"
                            ? "bg-emerald-100 text-emerald-800"
                            : st.verificationStatus === "Pending Verification"
                            ? "bg-amber-100 text-amber-900"
                            : "bg-rose-100 text-rose-800"
                        }`}
                      >
                        {st.verificationStatus}
                      </span>
                    </td>
                    <td className="p-2.5 font-mono">{st.accessPin || "Ã¢â‚¬â€"}</td>
                    <td className="p-2.5 flex gap-1.5">
                      <button
                        type="button"
                        onClick={() => onUpdateStudentStatus(st.id, "Verified")}
                        className="px-2.5 py-1 rounded bg-emerald-600 text-white font-bold cursor-pointer"
                      >
                        Verify
                      </button>
                      <button
                        type="button"
                        onClick={() => onUpdateStudentStatus(st.id, "Verification Failed / Flagged")}
                        className="px-2.5 py-1 rounded bg-rose-600 text-white font-bold cursor-pointer"
                      >
                        Flag
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "pins" && (
        <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-bold text-[#0f2342]">Access PIN Batch Generator &amp; Controls</h3>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-bold cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Print PINs
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 bg-slate-50 p-3.5 rounded-xl border">
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Batch Size</label>
              <input
                type="number"
                min={1}
                max={50}
                value={batchCount}
                onChange={(e) => setBatchCount(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded border text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Max Uses</label>
              <input
                type="number"
                min={1}
                max={100}
                value={maxUses}
                onChange={(e) => setMaxUses(Number(e.target.value))}
                className="w-full px-2.5 py-1.5 rounded border text-xs"
              />
            </div>
            <div>
              <label className="block text-[11px] font-bold text-slate-600 mb-1">Expiry Date</label>
              <input
                type="date"
                value={expiresAt}
                onChange={(e) => setExpiresAt(e.target.value)}
                className="w-full px-2.5 py-1.5 rounded border text-xs"
              />
            </div>
            <div className="flex items-end">
              <button
                type="button"
                onClick={generatePins}
                className="w-full py-1.5 px-3 rounded-lg bg-[#eab308] text-[#0f2342] font-extrabold text-xs cursor-pointer"
              >
                Generate PINs
              </button>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-100 text-[#0f2342] border-b">
                  <th className="p-2.5">PIN Code</th>
                  <th className="p-2.5">Status</th>
                  <th className="p-2.5">Assign Candidate</th>
                  <th className="p-2.5">Expiry</th>
                  <th className="p-2.5">Actions</th>
                </tr>
              </thead>
              <tbody>
                {pins.map((p) => (
                  <tr key={p.pin} className="border-b">
                    <td className="p-2.5 font-mono font-bold text-[#0f2342]">{p.pin}</td>
                    <td className="p-2.5 font-semibold">{p.status}</td>
                    <td className="p-2.5">
                      <select
                        value={p.assignedToStudentId || ""}
                        onChange={(e) => onAssignPinToStudent(p.pin, e.target.value)}
                        className="px-2 py-1 rounded border text-xs"
                      >
                        <option value="">Unassigned</option>
                        {students.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.fullName}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="p-2.5">{p.expiresAt}</td>
                    <td className="p-2.5 flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopy(p.pin)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded bg-blue-50 text-[#1d4ed8] font-bold cursor-pointer"
                      >
                        {copiedPin === p.pin ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                        {copiedPin === p.pin ? "Copied" : "Copy"}
                      </button>
                      <button
                        type="button"
                        onClick={() => onTogglePinRevoke(p.pin)}
                        className="px-2.5 py-1 rounded bg-slate-100 text-slate-800 font-bold cursor-pointer"
                      >
                        {p.status === "Revoked" ? "Restore" : "Revoke"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === "bank" && (
        <div className="space-y-5">
          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-3">
            <h3 className="font-bold text-[#0f2342]">Add Subject &amp; Topics</h3>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
              <input
                type="text"
                value={newSubjName}
                onChange={(e) => setNewSubjName(e.target.value)}
                placeholder="Subject Name (e.g., Commerce)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <input
                type="text"
                value={newSubjTopics}
                onChange={(e) => setNewSubjTopics(e.target.value)}
                placeholder="Topics (comma-separated)"
                className="px-3 py-2 rounded-lg border border-slate-300 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubjName.trim()) return;
                  onAddSubject(
                    newSubjName.trim(),
                    newSubjTopics.split(",").map((t) => t.trim()).filter(Boolean)
                  );
                  setNewSubjName("");
                }}
                className="inline-flex items-center justify-center gap-1 px-4 py-2 rounded-lg bg-[#0f2342] text-white text-xs font-bold cursor-pointer"
              >
                <Plus className="w-4 h-4" />
                Add Subject
              </button>
            </div>
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-bold text-[#0f2342]">Bulk Excel Question Importer (.xlsx, .xls, .csv)</h3>
              <button
                type="button"
                onClick={downloadQuestionTemplate}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Excel Template (.xlsx)
              </button>
            </div>

            <label className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border-2 border-dashed border-[#1d4ed8] bg-blue-50/50 text-[#0f2342] text-xs font-bold cursor-pointer">
              <Upload className="w-4 h-4 text-[#1d4ed8]" />
              Choose Excel / CSV File
              <input type="file" accept=".xlsx,.xls,.csv" onChange={handleFileUpload} className="hidden" />
            </label>

            {importMsg && (
              <div className="p-2.5 rounded-lg bg-emerald-50 text-emerald-800 text-xs font-bold">{importMsg}</div>
            )}

            {parsedRows.length > 0 && (
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-700">
                    Preview ({parsedRows.filter((r) => r.errors.length === 0).length} valid / {parsedRows.length} rows)
                  </span>
                  <button
                    type="button"
                    onClick={commitValidImports}
                    className="px-4 py-1.5 rounded-lg bg-[#eab308] text-[#0f2342] text-xs font-extrabold cursor-pointer"
                  >
                    Import Valid Rows
                  </button>
                </div>
                <div className="max-h-56 overflow-y-auto border rounded-lg divide-y text-xs">
                  {parsedRows.map((r) => (
                    <div key={r.rowNumber} className="p-2.5 flex items-center justify-between gap-2">
                      <div>
                        <strong>Row {r.rowNumber}:</strong> {r.item?.question || "Malformed Row"}
                      </div>
                      {r.errors.length === 0 ? (
                        <span className="text-emerald-700 font-bold">Valid</span>
                      ) : (
                        <span className="text-rose-700 font-bold">{r.errors.join("; ")}</span>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-sm space-y-4">
            <h3 className="font-bold text-[#0f2342]">Add Single Question &amp; Manage Bank ({questions.length})</h3>
            <form onSubmit={handleCreateSingleQuestion} className="grid grid-cols-1 sm:grid-cols-4 gap-2">
              <select
                value={qSubj}
                onChange={(e) => setQSubj(e.target.value)}
                className="px-3 py-2 rounded border text-xs font-semibold"
              >
                {subjects.map((s) => (
                  <option key={s.name} value={s.name}>
                    {s.name}
                  </option>
                ))}
              </select>
              <input
                type="text"
                value={qTopic}
                onChange={(e) => setQTopic(e.target.value)}
                placeholder="Topic"
                className="px-3 py-2 rounded border text-xs"
              />
              <select
                value={ans}
                onChange={(e) => setAns(e.target.value as OptionKey)}
                className="px-3 py-2 rounded border text-xs font-bold"
              >
                <option value="A">Correct: A</option>
                <option value="B">Correct: B</option>
                <option value="C">Correct: C</option>
                <option value="D">Correct: D</option>
              </select>
              <input
                type="text"
                value={exp}
                onChange={(e) => setExp(e.target.value)}
                placeholder="Explanation"
                className="px-3 py-2 rounded border text-xs"
              />
              <input
                type="text"
                value={qText}
                onChange={(e) => setQText(e.target.value)}
                placeholder="Question stem..."
                className="sm:col-span-4 px-3 py-2 rounded border text-xs"
              />
              <input value={optA} onChange={(e) => setOptA(e.target.value)} placeholder="Option A" className="px-3 py-2 rounded border text-xs" />
              <input value={optB} onChange={(e) => setOptB(e.target.value)} placeholder="Option B" className="px-3 py-2 rounded border text-xs" />
              <input value={optC} onChange={(e) => setOptC(e.target.value)} placeholder="Option C" className="px-3 py-2 rounded border text-xs" />
              <div className="flex gap-2">
                <input value={optD} onChange={(e) => setOptD(e.target.value)} placeholder="Option D" className="flex-1 px-3 py-2 rounded border text-xs" />
                <button type="submit" className="px-3 py-2 rounded bg-[#1d4ed8] text-white text-xs font-bold cursor-pointer">
                  Save
                </button>
              </div>
            </form>

            <div className="divide-y max-h-72 overflow-y-auto border rounded-lg">
              {questions.map((q) => (
                <div key={q.id} className="p-3 flex items-center justify-between gap-3 text-xs">
                  <div>
                    <span className="font-bold text-[#1d4ed8]">[{q.subject} Ã¢â‚¬Â¢ {q.topic}]</span>{" "}
                    <span className="font-semibold text-slate-900">{q.question}</span>{" "}
                    <span className="text-emerald-700 font-bold">(Ans: {q.correctAnswer})</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => onDeleteQuestion(q.id)}
                    className="p-1.5 text-rose-600 hover:bg-rose-50 rounded cursor-pointer"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
