export type IdType = "NIN" | "VIN";
export type VerificationStatus = "Verified" | "Pending Verification" | "Verification Failed / Flagged";
export type OptionKey = "A" | "B" | "C" | "D";

export interface StudentProfile {
  id: string;
  fullName: string;
  emailOrPhone: string;
  targetInstitution: string;
  targetCourse: string;
  passportDataUrl?: string;
  idType: IdType;
  idNumber: string;
  verificationStatus: VerificationStatus;
  verificationSource?: string;
  accessPin?: string;
  selectedSubjects: string[]; // Always 4 subjects; "Use of English" required
  createdAt: string;
}

export interface AccessPinRecord {
  pin: string;
  assignedToStudentId?: string;
  assignedToName?: string;
  status: "Active" | "Revoked" | "Used";
  expiresAt: string;
  maxUses: number;
  usesCount: number;
  createdAt: string;
}

export interface QuestionItem {
  id: string;
  serialNo: number;
  subject: string;
  topic: string;
  question: string;
  optionA: string;
  optionB: string;
  optionC: string;
  optionD: string;
  correctAnswer: OptionKey;
  explanation: string;
}

export interface SubjectConfig {
  name: string;
  required?: boolean;
  topics: string[];
}

export interface ExamAttempt {
  id: string;
  studentId: string;
  mode: "full-mock" | "single-subject";
  subjects: string[];
  takenAt: string;
  totalEstimatedScore400: number;
  accuracyPercent: number;
  subjectScores: { subject: string; correct: number; total: number; scaled100: number }[];
  topicBreakdown: { subject: string; topic: string; correct: number; total: number; accuracy: number }[];
  answers: Record<string, OptionKey>;
  questionIds: string[];
}

export interface ActiveExamSession {
  studentId: string;
  mode: "full-mock" | "single-subject";
  subjects: string[];
  questionIds: string[];
  answers: Record<string, OptionKey>;
  reviewed: string[];
  currentIndex: number;
  activeSubject: string;
  remainingSeconds: number;
  updatedAt: string;
}

export interface AppState {
  students: StudentProfile[];
  currentStudentId: string;
  pins: AccessPinRecord[];
  subjects: SubjectConfig[];
  questions: QuestionItem[];
  attempts: ExamAttempt[];
  activeSession: ActiveExamSession | null;
  verificationApiUrl: string;
}