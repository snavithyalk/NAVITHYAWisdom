export type GradeCategory =
  | '1'
  | '2'
  | '3'
  | '4'
  | '5'
  | '6'
  | '7'
  | '8'
  | '9'
  | '10'
  | '11';

export type LegacyGradeCategory = GradeCategory | '0-5' | '6-9' | '10-11';

export type SubjectKey =
  | 'Buddhism'
  | 'Sinhala'
  | 'Mathematics'
  | 'Environment'
  | 'Science'
  | 'English'
  | 'History'
  | 'Geography'
  | 'Civics'
  | 'ICT'
  | 'Health'
  | 'Commerce'
  | 'General'
  | 'FreeGK';

export interface SubjectStat {
  total: number;
  correct: number;
}

export interface LockedSubject {
  grade: GradeCategory;
  subject: Exclude<SubjectKey, 'FreeGK'>;
  answered: number;
  correct?: number;
}

export interface GradeSubjectMasteryEntry {
  total: number;
  correct: number;
  pct: number;
}

export interface WrongQuestionReview {
  id: string;
  subjectLabel: string;
  q: string;
  selectedAnswer: string;
  correctAnswer: string;
}

export interface QuizSummary {
  label: string;
  score: number;
  totalQuestions: number;
  correctCount: number;
  wrongCount: number;
}

export interface SchoolPaperPart {
  id: string;
  subject: string;
  question: string;
  type: 'choice' | 'short';
  options?: string[];
  correctAnswer: string;
  modelExplanation: string;
  marks: number;
}

export interface SchoolPaperEssay {
  id: string;
  subject: string;
  prompt: string;
  guidelines: string[];
  modelAnswer: string;
  marks: number;
}

export interface SchoolExamPaper {
  grade: GradeCategory;
  title: string;
  durationMinutes: number;
  totalMarks: number;
  partA: SchoolPaperPart[];
  partB: SchoolPaperEssay[];
}

export interface Student {
  refNo: string;
  fullName: string;
  dob: string;
  gender: 'Male' | 'Female';
  nationality: string;
  contact: string;
  password: string;
  parentName: string;
  relationship: string;
  parentContact: string;
  emergency: string;
  school: string;
  grade: LegacyGradeCategory;
  gradDate?: string;
  hearAbout?: string;
  interest?: string;
  photo: string;
  signature: string;
  freeUsed: number;
  freeScore: number;
  paidCount: number;
  paidScore: number;
  finalMcqScore: number;
  finalSubmitted: boolean;
  seenIds: string[];
  seenTexts?: string[];
  completedSubjects?: string[];
  unlockedGrades?: GradeCategory[];
  completedGrades?: GradeCategory[];
  gradeSubjectMastery?: Record<string, Record<string, GradeSubjectMasteryEntry>>;
  currentQuizWrong?: WrongQuestionReview[];
  lastQuizWrong?: WrongQuestionReview[];
  lastQuizSummary?: QuizSummary | null;
  finalWrongReview?: WrongQuestionReview[];
  schoolPaperSubmitted?: boolean;
  schoolPaperScore?: number;
  schoolPaperAnswers?: Record<string, string>;
  lastCompletedSubjectKey?: Exclude<SubjectKey, 'FreeGK'> | null;
  schoolPapersBySubject?: Record<
    string,
    { submitted: boolean; score: number; answers: Record<string, string> }
  >;
  nextSubjectReadyAt?: number | null;
  subscriptionStatus: 'none' | 'approved';
  lockedSubject: LockedSubject | null;
  lastStoppedSubject: string;
  subjectStats: Record<string, SubjectStat>;
  ownerUid?: string;
}

export interface PaymentRecord {
  id: string;
  studentRef: string;
  studentName: string;
  parentName: string;
  pkg: string;
  note: string;
  slipImg: string;
  date: string;
  status: 'pending' | 'approved' | 'rejected';
  ownerUid?: string;
}

export interface Teacher {
  id: string;
  name: string;
  subject: Exclude<SubjectKey, 'FreeGK'>;
  district: string;
  province: string;
  qual: string;
  contact: string;
  rating: number;
  isBest: boolean;
  ownerUid?: string;
}

export interface QuestionItem {
  id: string;
  grade: GradeCategory | 'all';
  subject: SubjectKey;
  q: string;
  opts: string[];
  ans: number;
}

export interface FinalMCQItem {
  q: string;
  opts: string[];
  ans: number;
}
