import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  Award,
  BookOpen,
  CheckCircle2,
  Clock,
  CreditCard,
  ExternalLink,
  FileText,
  GraduationCap,
  Home,
  Lock,
  LogOut,
  MessageSquare,
  Play,
  RotateCcw,
  Send,
  Star,
  Trophy,
  Volume2,
  VolumeX,
  XCircle,
} from 'lucide-react';
import {
  FINAL_MCQS_BY_GRADE,
  GRADE_LABELS,
  SUBJECTS_BY_GRADE,
  SUBJECT_DISPLAY_NAMES,
  getEdupubBookRef,
  getFeePackageForGrade,
  getOnScreenLesson,
  getSchoolPaperForSubject,
  normalizeGrade,
  normalizeQuestionStem,
} from '../data/curriculum';
import { resizeImg } from '../services/storage';
import {
  playAnswerVoiceFeedback,
  playNoticeVoice,
  stopVoiceFeedback,
} from '../utils/voiceFeedback';
import {
  GradeCategory,
  PaymentRecord,
  QuestionItem,
  QuizSummary,
  Student,
  SubjectKey,
  Teacher,
  WrongQuestionReview,
} from '../types';
import { GoogleChatPanel, GoogleChatSessionProps } from './GoogleChatPanel';
import { NanasalaLogo } from './Logo';

type StuTab =
  | 'home'
  | 'learn'
  | 'school_paper'
  | 'final'
  | 'teachers'
  | 'ranks'
  | 'payment'
  | 'chat';
type LearnStage = 'gk_intro' | 'free_limit' | 'picker' | 'reading' | 'quiz' | 'quiz_review';

interface StudentWorkspaceProps {
  student: Student;
  allStudents: Student[];
  payments: PaymentRecord[];
  teachers: Teacher[];
  questions: QuestionItem[];
  chatSession: GoogleChatSessionProps;
  onSaveStudent: (updated: Student) => void;
  onAddPayment: (payment: PaymentRecord) => void;
  onLogout: () => void;
  onOpenImage: (src: string) => void;
  onOpenModal: (content: React.ReactNode) => void;
  onNotify: (msg: string, type?: 'error' | 'success') => void;
}

export const StudentWorkspace: React.FC<StudentWorkspaceProps> = ({
  student,
  allStudents,
  payments,
  teachers,
  questions,
  chatSession,
  onSaveStudent,
  onAddPayment,
  onLogout,
  onOpenImage,
  onOpenModal,
  onNotify,
}) => {
  const normGrade = normalizeGrade(student.grade);
  const normGradeNum = parseInt(normGrade, 10);
  const nextGradeNum = Math.min(11, normGradeNum + 1);
  const gradeSubjects = SUBJECTS_BY_GRADE[normGrade] || SUBJECTS_BY_GRADE['6'];
  const completedSubjects = student.completedSubjects || [];
  const remainingSubjects = useMemo(
    () => gradeSubjects.filter((s) => !completedSubjects.includes(s.value)),
    [gradeSubjects, completedSubjects]
  );

  const currentGradeMasteryMap = student.gradeSubjectMastery?.[normGrade] || {};
  const attemptedSubjectsCount = useMemo(
    () => gradeSubjects.filter((s) => Boolean(currentGradeMasteryMap[s.value])).length,
    [gradeSubjects, currentGradeMasteryMap]
  );
  const gradeMasteryPct = useMemo(() => {
    if (gradeSubjects.length === 0) return 0;
    const sum = gradeSubjects.reduce(
      (acc, s) => acc + (currentGradeMasteryMap[s.value]?.pct || 0),
      0
    );
    return Math.round(sum / gradeSubjects.length);
  }, [gradeSubjects, currentGradeMasteryMap]);

  const [activeTab, setActiveTab] = useState<StuTab>('home');
  const [learnStage, setLearnStage] = useState<LearnStage>('gk_intro');
  const [selectedSubject, setSelectedSubject] = useState<Exclude<SubjectKey, 'FreeGK'>>(
    student.lockedSubject?.subject || remainingSubjects[0]?.value || gradeSubjects[0].value
  );
  const [readSeconds, setReadSeconds] = useState(600);
  const [quizSeconds, setQuizSeconds] = useState(1800);
  const [activeMode, setActiveMode] = useState<'gk' | 'subject'>('gk');
  const [activePool, setActivePool] = useState<QuestionItem[]>([]);
  const [activeIdx, setActiveIdx] = useState(0);
  const [sessionScore, setSessionScore] = useState(0);
  const [selectedOpt, setSelectedOpt] = useState<number | null>(null);
  const [autoNextDeciseconds, setAutoNextDeciseconds] = useState<number | null>(null);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [breakRemainingSec, setBreakRemainingSec] = useState<number>(() =>
    student.nextSubjectReadyAt
      ? Math.max(0, Math.ceil((student.nextSubjectReadyAt - Date.now()) / 1000))
      : 0
  );
  const [showWeakAfterQuiz, setShowWeakAfterQuiz] = useState(false);
  const [lastCompletedSubjectName, setLastCompletedSubjectName] = useState<string | null>(null);
  const [promotedToLabel, setPromotedToLabel] = useState<string | null>(null);
  const [gradeGateBlockedPct, setGradeGateBlockedPct] = useState<number | null>(null);

  const readTimerRef = useRef<number | null>(null);
  const quizTimerRef = useRef<number | null>(null);
  const autoNextTimerRef = useRef<number | null>(null);
  const autoNextIntervalRef = useRef<number | null>(null);
  const completionVoiceTimerRef = useRef<number | null>(null);
  const prevBreakSecRef = useRef<number>(breakRemainingSec);
  const activeTabRef = useRef<StuTab>(activeTab);
  activeTabRef.current = activeTab;
  const learnStageRef = useRef<LearnStage>(learnStage);
  learnStageRef.current = learnStage;
  const voiceMutedRef = useRef<boolean>(voiceMuted);
  voiceMutedRef.current = voiceMuted;
  const latestStudentRef = useRef<Student>(student);
  latestStudentRef.current = student;

  // Teachers filter
  const [filterSubj, setFilterSubj] = useState('all');
  const [filterDist, setFilterDist] = useState('all');

  // Final Syllabus MCQ Paper answers
  const [finalAnswers, setFinalAnswers] = useState<Record<number, number>>({});

  // Subject-specific School Student Exam Paper state
  const unlockedSchoolSubjects = useMemo(() => {
    const matched = gradeSubjects
      .map((s) => s.value)
      .filter(
        (val) =>
          completedSubjects.includes(val) ||
          Boolean(currentGradeMasteryMap[val]) ||
          (student.subjectStats?.[val]?.total || 0) >= 40 ||
          (student.lastCompletedSubjectKey === val && (student.paidCount || 0) >= 40)
      );
    if (matched.length === 0 && (student.paidCount || 0) >= 40) {
      return [gradeSubjects[0].value];
    }
    return matched;
  }, [
    gradeSubjects,
    completedSubjects,
    currentGradeMasteryMap,
    student.subjectStats,
    student.lastCompletedSubjectKey,
    student.paidCount,
  ]);

  const [selectedSchoolSubject, setSelectedSchoolSubject] = useState<Exclude<SubjectKey, 'FreeGK'>>(
    () =>
      student.lastCompletedSubjectKey &&
      gradeSubjects.some((s) => s.value === student.lastCompletedSubjectKey)
        ? student.lastCompletedSubjectKey
        : unlockedSchoolSubjects[0] || gradeSubjects[0].value
  );

  const schoolPaper = useMemo(
    () => getSchoolPaperForSubject(normGrade, selectedSchoolSubject),
    [normGrade, selectedSchoolSubject]
  );
  const currentSchoolPaperKey = `${normGrade}:${selectedSchoolSubject}`;
  const currentSchoolPaperRecord = student.schoolPapersBySubject?.[currentSchoolPaperKey];

  const [schoolAnswers, setSchoolAnswers] = useState<Record<string, string>>(
    () => currentSchoolPaperRecord?.answers || {}
  );

  // Payment form
  const feeInfo = getFeePackageForGrade(normGrade);
  const [payPkg, setPayPkg] = useState(feeInfo.pkgValue);
  const [payNote, setPayNote] = useState('');
  const [payFile, setPayFile] = useState<File | null>(null);
  const payFileInputRef = useRef<HTMLInputElement | null>(null);

  const clearAutoAdvance = () => {
    if (autoNextTimerRef.current) {
      window.clearTimeout(autoNextTimerRef.current);
      autoNextTimerRef.current = null;
    }
    if (autoNextIntervalRef.current) {
      window.clearInterval(autoNextIntervalRef.current);
      autoNextIntervalRef.current = null;
    }
    setAutoNextDeciseconds(null);
  };

  const clearTimers = () => {
    if (readTimerRef.current) {
      window.clearInterval(readTimerRef.current);
      readTimerRef.current = null;
    }
    if (quizTimerRef.current) {
      window.clearInterval(quizTimerRef.current);
      quizTimerRef.current = null;
    }
    clearAutoAdvance();
  };

  useEffect(() => {
    return () => {
      clearTimers();
      if (completionVoiceTimerRef.current) {
        window.clearTimeout(completionVoiceTimerRef.current);
      }
      stopVoiceFeedback();
    };
  }, []);

  useEffect(() => {
    setFinalAnswers({});
    const subjs = SUBJECTS_BY_GRADE[normGrade] || SUBJECTS_BY_GRADE['6'];
    setSelectedSubject((prev) =>
      subjs.some((s) => s.value === prev) ? prev : subjs[0].value
    );
    setSelectedSchoolSubject((prev) => {
      if (
        latestStudentRef.current.lastCompletedSubjectKey &&
        subjs.some((s) => s.value === latestStudentRef.current.lastCompletedSubjectKey)
      ) {
        return latestStudentRef.current.lastCompletedSubjectKey;
      }
      return subjs.some((s) => s.value === prev) ? prev : subjs[0].value;
    });
  }, [normGrade]);

  useEffect(() => {
    if (
      student.lastCompletedSubjectKey &&
      gradeSubjects.some((s) => s.value === student.lastCompletedSubjectKey)
    ) {
      setSelectedSchoolSubject(student.lastCompletedSubjectKey);
    }
  }, [student.lastCompletedSubjectKey, gradeSubjects]);

  useEffect(() => {
    const rec = student.schoolPapersBySubject?.[currentSchoolPaperKey];
    setSchoolAnswers(rec?.answers || {});
  }, [currentSchoolPaperKey, student.schoolPapersBySubject]);

  useEffect(() => {
    if (student.subscriptionStatus === 'approved' && learnStage === 'free_limit') {
      const stuGrade = normalizeGrade(student.grade);
      const subjs = SUBJECTS_BY_GRADE[stuGrade] || SUBJECTS_BY_GRADE['6'];
      const comp = student.completedSubjects || [];
      const rem = subjs.filter((s) => !comp.includes(s.value));
      setSelectedSubject(rem[0]?.value || subjs[0].value);
      setLearnStage('picker');
    }
  }, [student.subscriptionStatus, student.grade, student.completedSubjects, learnStage]);

  // ½ hour (30 minute) preparation break timer & auto-start of next subject
  useEffect(() => {
    const readyAt = student.nextSubjectReadyAt;
    if (!readyAt) {
      setBreakRemainingSec(0);
      prevBreakSecRef.current = 0;
      return;
    }

    const handleBreakExpired = () => {
      const currentStu = latestStudentRef.current;
      const stuGrade = normalizeGrade(currentStu.grade);
      const subjs = SUBJECTS_BY_GRADE[stuGrade] || SUBJECTS_BY_GRADE['6'];
      const comp = currentStu.completedSubjects || [];
      const rem = subjs.filter((s) => !comp.includes(s.value));

      const clearedStu: Student = {
        ...currentStu,
        nextSubjectReadyAt: null,
      };
      latestStudentRef.current = clearedStu;
      onSaveStudent(clearedStu);

      const readyMsg = 'විනාඩි 30 සූදානම් වීමේ කාලය අවසන්! ඊළඟ විෂය දැන් ආරම්භ වේ.';
      onNotify(readyMsg, 'success');
      playNoticeVoice(readyMsg, voiceMutedRef.current);

      if (
        activeTabRef.current === 'learn' &&
        (learnStageRef.current === 'picker' || learnStageRef.current === 'quiz_review') &&
        rem.length > 0 &&
        !clearedStu.lockedSubject
      ) {
        setSelectedSubject(rem[0].value);
        startReadingForSubject(rem[0].value, clearedStu);
      }
    };

    const initialSec = Math.max(0, Math.ceil((readyAt - Date.now()) / 1000));
    setBreakRemainingSec(initialSec);
    prevBreakSecRef.current = initialSec;

    if (initialSec <= 0) {
      handleBreakExpired();
      return;
    }

    const timer = window.setInterval(() => {
      const remSec = Math.max(0, Math.ceil((readyAt - Date.now()) / 1000));
      setBreakRemainingSec(remSec);
      if (remSec <= 0 && prevBreakSecRef.current > 0) {
        prevBreakSecRef.current = 0;
        window.clearInterval(timer);
        handleBreakExpired();
      } else {
        prevBreakSecRef.current = remSec;
      }
    }, 1000);

    return () => window.clearInterval(timer);
  }, [student.nextSubjectReadyAt]);

  const syncLearnEntryStage = (stu: Student) => {
    setShowWeakAfterQuiz(false);
    setPromotedToLabel(null);
    setGradeGateBlockedPct(null);
    if ((stu.freeUsed || 0) < 10) {
      setLearnStage('gk_intro');
      return;
    }
    if (stu.subscriptionStatus !== 'approved') {
      setLearnStage('free_limit');
      return;
    }
    const stuGrade = normalizeGrade(stu.grade);
    const subjs = SUBJECTS_BY_GRADE[stuGrade] || SUBJECTS_BY_GRADE['6'];
    const comp = stu.completedSubjects || [];
    const rem = subjs.filter((s) => !comp.includes(s.value));

    if (stu.lockedSubject && normalizeGrade(stu.lockedSubject.grade) === stuGrade) {
      setSelectedSubject(stu.lockedSubject.subject);
    } else if (rem.length > 0) {
      setSelectedSubject(rem[0].value);
    } else {
      setSelectedSubject(subjs[0].value);
    }
    setLearnStage('picker');
  };

  const handleTabSwitch = (tab: StuTab) => {
    clearTimers();
    setActiveTab(tab);
    if (tab === 'learn') {
      syncLearnEntryStage(student);
    }
    if (tab === 'school_paper') {
      const preferred =
        student.lastCompletedSubjectKey &&
        gradeSubjects.some((s) => s.value === student.lastCompletedSubjectKey)
          ? student.lastCompletedSubjectKey
          : unlockedSchoolSubjects[0] || gradeSubjects[0].value;
      setSelectedSchoolSubject(preferred);
      const pKey = `${normGrade}:${preferred}`;
      setSchoolAnswers(student.schoolPapersBySubject?.[pKey]?.answers || {});
    }
  };

  // Weak subject analysis
  const weakSubjects = useMemo(() => {
    const weak: Array<{ subject: Exclude<SubjectKey, 'FreeGK'>; pct: number }> = [];
    const stats = student.subjectStats || {};
    Object.keys(stats).forEach((subj) => {
      const st = stats[subj];
      if (st.total >= 3 && st.correct / st.total < 0.6) {
        weak.push({
          subject: subj as Exclude<SubjectKey, 'FreeGK'>,
          pct: Math.round((st.correct / st.total) * 100),
        });
      }
    });
    if (
      (student.freeUsed || 0) >= 5 &&
      (student.freeScore || 0) / ((student.freeUsed || 1) * 10) < 0.6
    ) {
      if (!weak.some((w) => w.subject === 'General')) {
        weak.push({
          subject: 'General',
          pct: Math.round(((student.freeScore || 0) / (student.freeUsed * 10)) * 100),
        });
      }
    }
    return weak;
  }, [student]);

  const findBestTeacherFor = (subj: Exclude<SubjectKey, 'FreeGK'>): Teacher | undefined => {
    const matches = teachers
      .filter((t) => t.subject === subj)
      .sort((a, b) => (b.rating || 0) - (a.rating || 0));
    return matches[0] || teachers[0];
  };

  const renderWeakRecommendations = () => {
    if (weakSubjects.length === 0) return null;
    return (
      <div className="space-y-3 mb-5">
        {weakSubjects.map((w) => {
          const t = findBestTeacherFor(w.subject);
          if (!t) return null;
          return (
            <div
              key={w.subject}
              className="bg-amber-50/70 border border-amber-300 rounded-xl p-5"
            >
              <div className="flex flex-wrap justify-between items-center gap-4">
                <div>
                  <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 mb-1">
                    <AlertTriangle className="w-4 h-4 text-red-600" />
                    <span>
                      වැඩි දියුණු කළ යුතු විෂය: {SUBJECT_DISPLAY_NAMES[w.subject] || w.subject} ({w.pct}%)
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-slate-900 mb-1">
                    නිර්දේශිත ගුරුවරයා: {t.name}
                  </h3>
                  <p className="text-sm text-slate-700">
                    {t.district} ({t.province || 'Sri Lanka'}) · Rating: {t.rating}/5.0 ·{' '}
                    <span className="font-medium text-slate-900">{t.contact}</span>
                  </p>
                  <p className="text-xs text-slate-600 mt-0.5">{t.qual}</p>
                </div>
                <button
                  type="button"
                  onClick={() => handleTabSwitch('teachers')}
                  className="bg-slate-900 hover:bg-slate-800 text-white font-semibold px-4 py-2.5 rounded-lg text-xs sm:text-sm transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  සියලුම ගුරුවරු බලන්න →
                </button>
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  const isQuestionUnseen = (q: QuestionItem, stu: Student) => {
    const seenIds = stu.seenIds || [];
    const seenTexts = stu.seenTexts || [];
    return !seenIds.includes(q.id) && !seenTexts.includes(normalizeQuestionStem(q.q));
  };

  const dedupePoolByStem = (pool: QuestionItem[]): QuestionItem[] => {
    const used = new Set<string>();
    return pool.filter((q) => {
      const stem = normalizeQuestionStem(q.q);
      if (used.has(stem)) return false;
      used.add(stem);
      return true;
    });
  };

  // Used EXCLUSIVELY inside Syllabus MCQ Paper (final tab)
  const renderSyllabusWrongReview = (
    title: string,
    wrongList: WrongQuestionReview[] | undefined,
    summary?: QuizSummary | null
  ) => {
    const items = wrongList || [];
    return (
      <div className="bg-white border border-slate-200 rounded-xl p-6 text-left space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <h3 className="text-lg font-bold text-slate-900">{title}</h3>
            {summary && (
              <p className="text-xs sm:text-sm text-slate-600 mt-0.5">
                {summary.label} · ලකුණු:{' '}
                <strong className="font-mono-num text-slate-900">{summary.score}</strong> · නිවැරදි:{' '}
                <strong className="font-mono-num text-emerald-700">{summary.correctCount}</strong> ·
                වැරදි:{' '}
                <strong className="font-mono-num text-red-600">{summary.wrongCount}</strong>
              </p>
            )}
          </div>
          {items.length > 0 && (
            <span className="text-xs font-bold text-red-700 font-mono-num">
              වැරදි ප්‍රශ්න {items.length}
            </span>
          )}
        </div>

        {items.length === 0 ? (
          <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-4 text-sm font-semibold text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>සුබ පැතුම්! මෙම Syllabus MCQ පරීක්ෂණයේදී ඔබට වැරදුණු ප්‍රශ්න කිසිවක් නැත.</span>
          </div>
        ) : (
          <div className="space-y-3">
            {items.map((w, idx) => (
              <div
                key={`${w.id}-${idx}`}
                className="bg-slate-50 border border-slate-200 rounded-xl p-4 space-y-2"
              >
                <div className="text-xs font-semibold text-slate-500">
                  ප්‍රශ්නය #{idx + 1} · {w.subjectLabel}
                </div>
                <div className="text-sm font-bold text-slate-900">{w.q}</div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm">
                  <div className="bg-red-50 border border-red-200 rounded-lg px-3 py-2 text-red-900">
                    <span className="text-[11px] font-bold uppercase text-red-700 block">
                      ඔබ තෝරාගත් වැරදි පිළිතුර
                    </span>
                    <span className="font-semibold">{w.selectedAnswer}</span>
                  </div>
                  <div className="bg-emerald-50 border border-emerald-200 rounded-lg px-3 py-2 text-emerald-950">
                    <span className="text-[11px] font-bold uppercase text-emerald-700 block">
                      නිවැරදි පිළිතුර (Correct Answer)
                    </span>
                    <span className="font-bold">{w.correctAnswer}</span>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  // Start Strict Grade-Only Free 10 Syllabus Trial (zero out-of-syllabus questions)
  const startFree10GK = () => {
    const gradeFreePool = dedupePoolByStem(
      questions.filter(
        (q) =>
          q.subject === 'FreeGK' &&
          q.grade !== 'all' &&
          normalizeGrade(q.grade) === normGrade &&
          isQuestionUnseen(q, student)
      )
    );
    if (gradeFreePool.length === 0 || (student.freeUsed || 0) >= 10) {
      syncLearnEntryStage(student);
      return;
    }
    clearTimers();
    setActiveMode('gk');
    setActivePool(gradeFreePool);
    setActiveIdx(0);
    setSessionScore(0);
    setSelectedOpt(null);
    setLearnStage('quiz');
  };

  const startReadingForSubject = (
    targetSubj: Exclude<SubjectKey, 'FreeGK'>,
    baseStu: Student
  ) => {
    let currentStu = baseStu;
    const stuGrade = normalizeGrade(currentStu.grade);
    const subjs = SUBJECTS_BY_GRADE[stuGrade] || SUBJECTS_BY_GRADE['6'];
    const comp = currentStu.completedSubjects || [];
    const rem = subjs.filter((s) => !comp.includes(s.value));

    if (
      !currentStu.lockedSubject ||
      normalizeGrade(currentStu.lockedSubject.grade) !== stuGrade
    ) {
      if (comp.includes(targetSubj) && rem.length > 0) {
        onNotify(
          `මෙම විෂය දැනටමත් අවසන් කර ඇත. ${stuGrade} ශ්‍රේණියේ ඉතිරි විෂයන් (${rem.length}) අවසන් කළ පසු නැවත විවෘත වේ!`,
          'error'
        );
        return;
      }

      const updated: Student = {
        ...currentStu,
        nextSubjectReadyAt: null,
        lockedSubject: { grade: stuGrade, subject: targetSubj, answered: 0, correct: 0 },
        lastStoppedSubject: `${SUBJECT_DISPLAY_NAMES[targetSubj] || targetSubj} (0/40)`,
      };
      latestStudentRef.current = updated;
      onSaveStudent(updated);
      currentStu = updated;
    }

    setReadSeconds(600);
    setLearnStage('reading');
    clearTimers();
    readTimerRef.current = window.setInterval(() => {
      setReadSeconds((prev) => {
        if (prev <= 1) {
          clearTimers();
          startQuizSession(currentStu);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  // Start 10-min reading (with 30-min break guard, subject cooldown guard & strict current-grade isolation)
  const beginStudyNotice = () => {
    const currentStu = latestStudentRef.current;
    const isLockedHere =
      currentStu.lockedSubject && normalizeGrade(currentStu.lockedSubject.grade) === normGrade;
    if (!isLockedHere && breakRemainingSec > 0) {
      onNotify(
        `ඊළඟ විෂය ආරම්භ වීමට තව ${formatClock(breakRemainingSec)} ක් රැඳී සිටින්න — එතෙක් පාසල් ප්‍රශ්න පත්‍රය ලියන්න!`,
        'error'
      );
      return;
    }
    startReadingForSubject(selectedSubject, currentStu);
  };

  const finalizeSubjectCompletion = (
    stu: Student,
    subj: Exclude<SubjectKey, 'FreeGK'>,
    answeredCount: number,
    runCorrectCount: number
  ): Student => {
    const stuGrade = normalizeGrade(stu.grade);
    const stuGradeNum = parseInt(stuGrade, 10);
    const gradeSubjs = SUBJECTS_BY_GRADE[stuGrade] || SUBJECTS_BY_GRADE['6'];
    const subjPct = Math.round((runCorrectCount / Math.max(1, answeredCount)) * 100);

    const prevGradeMastery = stu.gradeSubjectMastery || {};
    const currGradeMap = {
      ...(prevGradeMastery[stuGrade] || {}),
      [subj]: {
        total: answeredCount,
        correct: runCorrectCount,
        pct: subjPct,
      },
    };
    const nextGradeMastery = {
      ...prevGradeMastery,
      [stuGrade]: currGradeMap,
    };

    const prevComp = stu.completedSubjects || [];
    const nextComp = prevComp.includes(subj) ? [...prevComp] : [...prevComp, subj];
    const allFinishedNow = gradeSubjs.every((s) => nextComp.includes(s.value));

    const overallPct = Math.round(
      gradeSubjs.reduce((sum, s) => sum + (currGradeMap[s.value]?.pct || 0), 0) /
        Math.max(1, gradeSubjs.length)
    );

    setLastCompletedSubjectName(SUBJECT_DISPLAY_NAMES[subj] || subj);

    const summary: QuizSummary = {
      label: `${SUBJECT_DISPLAY_NAMES[subj] || subj} (${stuGrade} ශ්‍රේණිය · ${subjPct}%)`,
      score: runCorrectCount * 10,
      totalQuestions: answeredCount,
      correctCount: runCorrectCount,
      wrongCount: Math.max(0, answeredCount - runCorrectCount),
    };

    if (allFinishedNow) {
      if (overallPct >= 95) {
        const prevUnlocked =
          stu.unlockedGrades && stu.unlockedGrades.length > 0 ? stu.unlockedGrades : [stuGrade];
        const prevCompletedGrades = stu.completedGrades || [];
        const nextCompletedGrades = prevCompletedGrades.includes(stuGrade)
          ? prevCompletedGrades
          : [...prevCompletedGrades, stuGrade];

        if (stuGradeNum < 11) {
          const nextGrade = String(stuGradeNum + 1) as GradeCategory;
          const nextUnlocked = prevUnlocked.includes(nextGrade)
            ? prevUnlocked
            : [...prevUnlocked, nextGrade];

          setPromotedToLabel(GRADE_LABELS[nextGrade]);
          setGradeGateBlockedPct(null);

          return {
            ...stu,
            grade: nextGrade,
            unlockedGrades: nextUnlocked,
            completedGrades: nextCompletedGrades,
            gradeSubjectMastery: nextGradeMastery,
            completedSubjects: [],
            lockedSubject: null,
            lastCompletedSubjectKey: subj,
            nextSubjectReadyAt: null,
            finalSubmitted: false,
            finalMcqScore: 0,
            finalWrongReview: [],
            schoolPaperSubmitted: false,
            schoolPaperScore: 0,
            schoolPaperAnswers: {},
            lastStoppedSubject: `${GRADE_LABELS[nextGrade]} ආරම්භ විය (${stuGrade} ශ්‍රේණිය ${overallPct}% සමත්!)`,
            lastQuizSummary: summary,
            currentQuizWrong: [],
          };
        }

        // Grade 11 final mastery completed (>= 95%)
        setPromotedToLabel('11 ශ්‍රේණිය (G.C.E. O/L) 95%+ සම්පූර්ණයි!');
        setGradeGateBlockedPct(null);
        return {
          ...stu,
          completedGrades: nextCompletedGrades,
          gradeSubjectMastery: nextGradeMastery,
          completedSubjects: [],
          lockedSubject: null,
          lastCompletedSubjectKey: subj,
          nextSubjectReadyAt: null,
          lastStoppedSubject: `11 O/L සියලු විෂයන් ${overallPct}% සමග සම්පූර්ණයි!`,
          lastQuizSummary: summary,
          currentQuizWrong: [],
        };
      }

      // All subjects attempted, but overall grade score < 95%: NEXT GRADE REMAINS STRICTLY LOCKED
      // Keep subjects that already reached >= 95% complete, and open ONLY subjects < 95% for unseen mastery retakes
      const masterPassedSubjs = gradeSubjs
        .filter((s) => (currGradeMap[s.value]?.pct || 0) >= 95)
        .map((s) => s.value);
      const reopenTargets =
        masterPassedSubjs.length < gradeSubjs.length ? masterPassedSubjs : [];

      setPromotedToLabel(null);
      setGradeGateBlockedPct(overallPct);

      return {
        ...stu,
        gradeSubjectMastery: nextGradeMastery,
        completedSubjects: reopenTargets,
        lockedSubject: null,
        lastCompletedSubjectKey: subj,
        nextSubjectReadyAt: Date.now() + 30 * 60 * 1000,
        lastStoppedSubject: `${stuGrade} ශ්‍රේණිය (${overallPct}% — ඊළඟ වසර සඳහා 95% අවශ්‍යයි)`,
        lastQuizSummary: summary,
        currentQuizWrong: [],
      };
    }

    // Still more subjects left in current grade -> schedule ½ hour (30-min) preparation break before next subject
    setPromotedToLabel(null);
    setGradeGateBlockedPct(null);

    return {
      ...stu,
      gradeSubjectMastery: nextGradeMastery,
      completedSubjects: nextComp,
      lockedSubject: null,
      lastCompletedSubjectKey: subj,
      nextSubjectReadyAt: Date.now() + 30 * 60 * 1000,
      lastStoppedSubject: `${SUBJECT_DISPLAY_NAMES[subj] || subj} (${answeredCount}/40 · ${subjPct}%)`,
      lastQuizSummary: summary,
      currentQuizWrong: [],
    };
  };

  const startQuizSession = (overrideStu?: Student) => {
    clearTimers();
    const stu = overrideStu || student;
    const lock = stu.lockedSubject;
    if (!lock) return;

    const lockGrade = normalizeGrade(lock.grade);
    const remainingNeeded = 40 - lock.answered;
    // Strictly pull ONLY from lockGrade's syllabus — zero out-of-syllabus questions
    const allGradeSubjQuestions = dedupePoolByStem(
      questions.filter(
        (q) => q.grade !== 'all' && normalizeGrade(q.grade) === lockGrade && q.subject === lock.subject
      )
    );
    const unseen = allGradeSubjQuestions.filter((q) => isQuestionUnseen(q, stu));

    // Strictly avoid repeats while unseen syllabus questions exist; fall back to revision only if all 80 unseen are exhausted & student still needs <95% improvement
    const poolSource =
      unseen.length > 0
        ? unseen
        : !(stu.completedSubjects || []).includes(lock.subject) && allGradeSubjQuestions.length > 0
        ? allGradeSubjQuestions
        : [];

    if (poolSource.length === 0) {
      const finished = finalizeSubjectCompletion(
        stu,
        lock.subject,
        lock.answered,
        lock.correct || 0
      );
      onSaveStudent(finished);
      onNotify('මෙම විෂයයේ සියලුම ප්‍රශ්න අවසන්!', 'success');
      setShowWeakAfterQuiz(true);
      setLearnStage('quiz_review');
      return;
    }

    const picked = [...poolSource].sort(() => Math.random() - 0.5).slice(0, remainingNeeded);
    setActiveMode('subject');
    setActivePool(picked);
    setActiveIdx(0);
    setSessionScore(0);
    setSelectedOpt(null);
    setQuizSeconds(1800);
    setLearnStage('quiz');

    quizTimerRef.current = window.setInterval(() => {
      setQuizSeconds((prev) => {
        if (prev <= 1) {
          clearTimers();
          const current = latestStudentRef.current;
          const lockInfo = current.lockedSubject;
          const answeredCount = lockInfo?.answered || 0;
          const correctCount = lockInfo?.correct || 0;
          onSaveStudent({
            ...current,
            lastQuizSummary: {
              label: `${lockInfo?.subject || 'Subject'} (${normalizeGrade(current.grade)} ශ්‍රේණිය - කාලය අවසන්)`,
              score: correctCount * 10,
              totalQuestions: answeredCount,
              correctCount,
              wrongCount: Math.max(0, answeredCount - correctCount),
            },
            currentQuizWrong: [],
          });
          onNotify('විනාඩි 30 කාලය අවසන්!', 'error');
          setShowWeakAfterQuiz(true);
          setLearnStage('quiz_review');
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  };

  const advanceAfterAnswer = (latestStu: Student, nextIdx: number) => {
    clearAutoAdvance();
    setSelectedOpt(null);

    if (activeMode === 'gk') {
      if ((latestStu.freeUsed || 0) >= 10 || nextIdx >= activePool.length) {
        clearTimers();
        setShowWeakAfterQuiz(true);
        setLearnStage('free_limit');
        return;
      }
      setActiveIdx(nextIdx);
    } else {
      const lock = latestStu.lockedSubject;
      if (!lock || lock.answered >= 40 || nextIdx >= activePool.length) {
        clearTimers();
        setShowWeakAfterQuiz(true);
        if (promotedToLabel) {
          const promoMsg = `සුබ පැතුම්! 95% ඉක්මවූ බැවින් ${promotedToLabel} විවෘත විය!`;
          onNotify(promoMsg, 'success');
          if (completionVoiceTimerRef.current) {
            window.clearTimeout(completionVoiceTimerRef.current);
          }
          completionVoiceTimerRef.current = window.setTimeout(() => {
            playNoticeVoice(promoMsg, voiceMutedRef.current);
          }, 1400);
        } else {
          const breakNoticeMsg =
            'ඔබ සාර්ථකව මෙම විශය අවසන් කර ඇත. ඊළඟ විෂයට යෑමට සූදානම් වන්න';
          if (gradeGateBlockedPct !== null) {
            onNotify(
              `සමස්ත ප්‍රතිඵලය ${gradeGateBlockedPct}% කි. 95% සපුරන තුරු ${nextGradeNum} ශ්‍රේණිය අගුළු දමා ඇත! විනාඩි 30 කින් නැවත උත්සාහ කරන්න.`,
              'error'
            );
          } else {
            onNotify(
              `${breakNoticeMsg} (විනාඩි 30 කින් ඊළඟ විෂය ආරම්භ වේ — එතෙක් පාසල් ප්‍රශ්න පත්‍රය ලියන්න).`,
              'success'
            );
          }
          if (completionVoiceTimerRef.current) {
            window.clearTimeout(completionVoiceTimerRef.current);
          }
          completionVoiceTimerRef.current = window.setTimeout(() => {
            playNoticeVoice(breakNoticeMsg, voiceMutedRef.current);
          }, 1400);
        }
        setLearnStage('quiz_review');
        return;
      }
      setActiveIdx(nextIdx);
    }
  };

  const handleAnswer = (optIdx: number) => {
    if (selectedOpt !== null) return;
    const q = activePool[activeIdx];
    if (!q) return;

    setSelectedOpt(optIdx);
    const ok = optIdx === q.ans;
    if (ok) {
      setSessionScore((s) => s + 10);
    }

    // Play Sinhala voice clip ("ලකුණු 10 හිමිවේ" or "ලකුණු නොලැබේ") + tone chime
    playAnswerVoiceFeedback(ok, voiceMutedRef.current);

    const baseStu = latestStudentRef.current;
    const nextSeen = baseStu.seenIds?.includes(q.id)
      ? [...baseStu.seenIds]
      : [...(baseStu.seenIds || []), q.id];
    const qStem = normalizeQuestionStem(q.q);
    const nextSeenTexts = baseStu.seenTexts?.includes(qStem)
      ? [...(baseStu.seenTexts || [])]
      : [...(baseStu.seenTexts || []), qStem];

    const nextStats = { ...(baseStu.subjectStats || {}) };
    let updated: Student = baseStu;

    if (activeMode === 'gk') {
      const nextFreeUsed = (baseStu.freeUsed || 0) + 1;
      const nextFreeScore = ok ? (baseStu.freeScore || 0) + 10 : baseStu.freeScore || 0;
      const isLastGk = nextFreeUsed >= 10 || activeIdx + 1 >= activePool.length;
      updated = {
        ...baseStu,
        seenIds: nextSeen,
        seenTexts: nextSeenTexts,
        freeUsed: nextFreeUsed,
        freeScore: nextFreeScore,
        lastStoppedSubject: `${normGrade} ශ්‍රේණිය නොමිලේ සිලබස් MCQ (${nextFreeUsed}/10)`,
        currentQuizWrong: [],
        lastQuizSummary: isLastGk
          ? {
              label: `${normGrade} ශ්‍රේණිය නොමිලේ සිලබස් MCQ 10`,
              score: nextFreeScore,
              totalQuestions: nextFreeUsed,
              correctCount: Math.round(nextFreeScore / 10),
              wrongCount: Math.max(0, nextFreeUsed - Math.round(nextFreeScore / 10)),
            }
          : baseStu.lastQuizSummary,
      };
      latestStudentRef.current = updated;
      onSaveStudent(updated);
    } else if (baseStu.lockedSubject) {
      const subj = baseStu.lockedSubject.subject;
      const nextAnswered = baseStu.lockedSubject.answered + 1;
      const runCorrect = (baseStu.lockedSubject.correct || 0) + (ok ? 1 : 0);
      const prevStat = nextStats[subj] || { total: 0, correct: 0 };
      nextStats[subj] = {
        total: prevStat.total + 1,
        correct: ok ? prevStat.correct + 1 : prevStat.correct,
      };
      const isLastSubj = nextAnswered >= 40 || activeIdx + 1 >= activePool.length;
      const nextPaidScore = ok ? (baseStu.paidScore || 0) + 10 : baseStu.paidScore || 0;

      updated = {
        ...baseStu,
        seenIds: nextSeen,
        seenTexts: nextSeenTexts,
        subjectStats: nextStats,
        lockedSubject: isLastSubj
          ? null
          : { ...baseStu.lockedSubject, answered: nextAnswered, correct: runCorrect },
        paidCount: (baseStu.paidCount || 0) + 1,
        paidScore: nextPaidScore,
        lastStoppedSubject: `${SUBJECT_DISPLAY_NAMES[subj] || subj} (${nextAnswered}/40)`,
        currentQuizWrong: [],
      };

      if (isLastSubj) {
        updated = finalizeSubjectCompletion(updated, subj, nextAnswered, runCorrect);
      }

      latestStudentRef.current = updated;
      onSaveStudent(updated);
    }

    // 0.5s (500ms) automatic countdown to next question
    clearAutoAdvance();
    setAutoNextDeciseconds(5);
    autoNextIntervalRef.current = window.setInterval(() => {
      setAutoNextDeciseconds((prev) => (prev !== null && prev > 1 ? prev - 1 : 0));
    }, 100);
    const nextIdx = activeIdx + 1;
    autoNextTimerRef.current = window.setTimeout(() => {
      advanceAfterAnswer(updated, nextIdx);
    }, 500);
  };

  const handleNextQuestion = () => {
    advanceAfterAnswer(latestStudentRef.current, activeIdx + 1);
  };

  const formatClock = (sec: number) =>
    `${String(Math.floor(sec / 60)).padStart(2, '0')}:${String(sec % 60).padStart(2, '0')}`;

  // Final Syllabus MCQ Paper Submit (Wrong answers review shown ONLY here)
  const finalQuestions = FINAL_MCQS_BY_GRADE[normGrade] || FINAL_MCQS_BY_GRADE['6'];
  const handleFinalSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let mcqScore = 0;
    const wrongList: WrongQuestionReview[] = [];
    const seenTexts = [...(student.seenTexts || [])];

    finalQuestions.forEach((m, idx) => {
      const chosenIdx = finalAnswers[idx];
      const stem = normalizeQuestionStem(m.q);
      if (!seenTexts.includes(stem)) seenTexts.push(stem);
      if (chosenIdx === m.ans) {
        mcqScore += 10;
      } else {
        wrongList.push({
          id: `final-${normGrade}-${idx}`,
          subjectLabel: `${normGrade} ශ්‍රේණිය Syllabus MCQ Paper`,
          q: m.q,
          selectedAnswer: chosenIdx !== undefined ? m.opts[chosenIdx] : '-',
          correctAnswer: m.opts[m.ans],
        });
      }
    });

    const updated: Student = {
      ...student,
      seenTexts,
      finalMcqScore: mcqScore,
      finalSubmitted: true,
      finalWrongReview: wrongList,
    };
    onSaveStudent(updated);
    onNotify('Syllabus MCQ Paper Submit විය — වැරදි ප්‍රශ්න පහතින් පරීක්ෂා කරන්න!', 'success');
  };

  // Subject-specific School Student Exam Paper Submit (Part I structured + Part II written)
  const handleSchoolPaperSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    let score = 0;

    schoolPaper.partA.forEach((q) => {
      const userVal = (schoolAnswers[q.id] || '').trim().toLowerCase();
      const target = q.correctAnswer.trim().toLowerCase();
      if (q.type === 'choice') {
        if (userVal === target) score += q.marks;
      } else {
        if (userVal === target || userVal.replace(/\s+/g, '') === target.replace(/\s+/g, '')) {
          score += q.marks;
        }
      }
    });

    schoolPaper.partB.forEach((essay) => {
      const written = (schoolAnswers[essay.id] || '').trim();
      if (written.length >= 25) {
        score += essay.marks;
      } else if (written.length >= 8) {
        score += Math.round(essay.marks * 0.6);
      }
    });

    const nextPapersMap = {
      ...(student.schoolPapersBySubject || {}),
      [currentSchoolPaperKey]: {
        submitted: true,
        score,
        answers: { ...schoolAnswers },
      },
    };

    const updated: Student = {
      ...student,
      schoolPapersBySubject: nextPapersMap,
      schoolPaperSubmitted: true,
      schoolPaperScore: score,
      schoolPaperAnswers: { ...schoolAnswers },
    };
    onSaveStudent(updated);
    onNotify(
      `${SUBJECT_DISPLAY_NAMES[selectedSchoolSubject] || selectedSchoolSubject} පාසල් ප්‍රශ්න පත්‍රය සම්පූර්ණයි! ලකුණු: ${score}/100`,
      'success'
    );
  };

  const handleRetakeSchoolPaper = () => {
    setSchoolAnswers({});
    const nextPapersMap = {
      ...(student.schoolPapersBySubject || {}),
      [currentSchoolPaperKey]: {
        submitted: false,
        score: 0,
        answers: {},
      },
    };
    onSaveStudent({
      ...student,
      schoolPapersBySubject: nextPapersMap,
      schoolPaperSubmitted: false,
      schoolPaperScore: 0,
      schoolPaperAnswers: {},
    });
  };

  // Payment Slip Upload
  const handlePaymentSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!payFile) {
      onNotify('කරුණාකර Payment Slip Image එක තෝරන්න.', 'error');
      return;
    }
    const slipImg = await resizeImg(payFile, 650);
    const payObj: PaymentRecord = {
      id: 'PAY-' + Date.now(),
      studentRef: student.refNo,
      studentName: student.fullName,
      parentName: student.parentName || '-',
      pkg: payPkg,
      note: payNote.trim(),
      slipImg,
      date: new Date().toLocaleDateString('en-GB'),
      status: 'pending',
    };
    onAddPayment(payObj);

    const waText =
      `*NAVITHYA NANASALA (නවිත්‍යා නැනසල) - Payment Confirmation*\n\n` +
      `👨‍🎓 සිසුවාගේ නම: ${student.fullName}\n` +
      `👪 දෙමාපියන්ගේ නම: ${student.parentName || '-'}\n` +
      `🆔 Ref No: ${student.refNo}\n` +
      `🎓 ශ්‍රේණිය: ${GRADE_LABELS[normGrade]}\n` +
      `💳 පැකේජය: ${payPkg}\n` +
      `🧾 Reference / Note: ${payNote.trim()}\n\n` +
      `කරුණාකර මාගේ ගෙවීම Approve කරන්න.`;

    const waUrl = `https://wa.me/94719929453?text=${encodeURIComponent(waText)}`;

    onOpenModal(
      <div>
        <h3 className="text-lg font-bold text-emerald-700 mb-2">
          Payment Slip Upload සාර්ථකයි!
        </h3>
        <p className="text-sm text-slate-700 mb-4 leading-relaxed">
          සිසුවාගේ නම (<strong>{student.fullName}</strong>) සහ දෙමාපියන්ගේ නම (
          <strong>{student.parentName || '-'}</strong>) සමඟ WhatsApp පණිවිඩය{' '}
          <strong>0719929453</strong> වෙත යොමු කරන්න:
        </p>
        <a
          href={waUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-center gap-2 w-full bg-emerald-600 hover:bg-emerald-700 text-white font-bold py-3 px-4 rounded-xl transition-colors"
        >
          <Send className="w-4 h-4" />
          Send WhatsApp Message to 0719929453
        </a>
      </div>
    );

    setPayNote('');
    setPayFile(null);
    if (payFileInputRef.current) payFileInputRef.current.value = '';
  };

  // Filtered Teachers
  const filteredTeachers = useMemo(() => {
    return teachers.filter(
      (t) =>
        (filterSubj === 'all' || t.subject === filterSubj) &&
        (filterDist === 'all' || t.district === filterDist)
    );
  }, [teachers, filterSubj, filterDist]);

  // Student's own payments
  const myPayments = useMemo(
    () => payments.filter((p) => p.studentRef === student.refNo),
    [payments, student.refNo]
  );

  // Leaderboards
  const rankFree = useMemo(
    () => [...allStudents].sort((a, b) => (b.freeScore || 0) - (a.freeScore || 0)),
    [allStudents]
  );
  const rankPaid = useMemo(
    () => [...allStudents].sort((a, b) => (b.paidScore || 0) - (a.paidScore || 0)),
    [allStudents]
  );
  const rankFinal = useMemo(
    () => [...allStudents].sort((a, b) => (b.finalMcqScore || 0) - (a.finalMcqScore || 0)),
    [allStudents]
  );

  const totalScore =
    (student.freeScore || 0) + (student.paidScore || 0) + (student.finalMcqScore || 0);
  const activeReadingSubj = student.lockedSubject?.subject || selectedSubject;
  const activeLesson = getOnScreenLesson(normGrade, activeReadingSubj);
  const currentQ = activePool[activeIdx];
  const canAccessExamPapers =
    student.subscriptionStatus === 'approved' && (student.paidCount || 0) >= 40;

  const tabItems: Array<{ id: StuTab; label: string; icon: React.ReactNode }> = [
    { id: 'home', label: 'Home', icon: <Home className="w-4 h-4" /> },
    { id: 'learn', label: 'පාඩම් & MCQ', icon: <BookOpen className="w-4 h-4" /> },
    { id: 'school_paper', label: 'පාසල් ප්‍රශ්න පත්‍රය', icon: <FileText className="w-4 h-4" /> },
    { id: 'final', label: 'Syllabus MCQ Paper', icon: <Award className="w-4 h-4" /> },
    { id: 'teachers', label: 'ගුරුවරුන්', icon: <GraduationCap className="w-4 h-4" /> },
    { id: 'ranks', label: 'Ranks', icon: <Trophy className="w-4 h-4" /> },
    { id: 'payment', label: 'ගෙවීම්', icon: <CreditCard className="w-4 h-4" /> },
    { id: 'chat', label: 'Google Chat', icon: <MessageSquare className="w-4 h-4" /> },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Clean Sticky 3-Zone Workspace Navigation */}
      <nav className="sticky top-0 z-40 bg-slate-900 text-white px-4 lg:px-6 py-3 border-b border-slate-800">
        <div className="max-w-7xl mx-auto flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => handleTabSwitch('home')}
            className="flex items-center gap-3 text-left cursor-pointer shrink-0"
          >
            <NanasalaLogo className="w-10 h-10" />
            <div>
              <span className="font-display font-bold text-base tracking-tight block whitespace-nowrap">
                NAVITHYA NANASALA
              </span>
              <span className="text-xs text-amber-300 block whitespace-nowrap">
                නවිත්‍යා නැනසල · Galle rd, Galle
              </span>
            </div>
          </button>

          <div className="flex flex-wrap items-center gap-1.5">
            {tabItems.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleTabSwitch(tab.id)}
                className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-amber-500 text-slate-950 font-bold'
                    : 'text-slate-200 hover:bg-white/10'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
            <button
              type="button"
              onClick={onLogout}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs sm:text-sm font-semibold bg-red-600 hover:bg-red-700 text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer ml-1"
            >
              <LogOut className="w-4 h-4" />
              <span>Logout</span>
            </button>
          </div>
        </div>
      </nav>

      <div className="max-w-6xl mx-auto px-4 pt-6 pb-24">
        {/* TAB 0: HOME (Clean overview — NO wrong answers review block here) */}
        {activeTab === 'home' && (
          <div className="space-y-6">
            <div className="bg-slate-900 text-white rounded-2xl p-6 border border-slate-800">
              <div className="flex flex-wrap justify-between items-center gap-5">
                <div>
                  <h2 className="text-2xl font-bold tracking-tight">
                    ආයුබෝවන්, {student.fullName}
                  </h2>
                  <p className="text-slate-300 text-sm mt-1.5">
                    ශ්‍රේණිය: <strong className="text-white">{GRADE_LABELS[normGrade]}</strong>
                    <span className="mx-2 text-slate-500" aria-hidden="true">
                      ·
                    </span>
                    <span
                      className={
                        student.subscriptionStatus === 'approved'
                          ? 'text-emerald-400 font-semibold'
                          : 'text-amber-300 font-semibold'
                      }
                    >
                      {student.subscriptionStatus === 'approved'
                        ? `මාසික පැකේජය සක්‍රීයයි · අවසන් කළ විෂයන් ${completedSubjects.length}/${gradeSubjects.length}`
                        : `නොමිලේ ප්‍රශ්න (${student.freeUsed || 0}/10)`}
                    </span>
                  </p>
                </div>

                <div className="bg-slate-800 border border-slate-700 px-6 py-3.5 rounded-xl text-center">
                  <span className="text-xs text-amber-300 block">මුළු MCQ ලකුණු (Total Score)</span>
                  <div className="text-3xl font-extrabold font-mono-num text-white mt-0.5">
                    {totalScore}
                  </div>
                </div>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <span className="text-xs font-medium text-slate-500">
                  {normGrade} ශ්‍රේණිය නොමිලේ සිලබස් MCQ (Free 10)
                </span>
                <div className="text-3xl font-extrabold font-mono-num text-amber-600 my-2">
                  {student.freeScore || 0} / 100
                </div>
                <span className="text-xs text-slate-600 font-mono-num">
                  {student.freeUsed || 0} / 10 MCQ අවසන්
                </span>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-5">
                <span className="text-xs font-medium text-slate-500">
                  {normGrade} ශ්‍රේණිය දක්ෂතාව (95% ඊළඟ වසර විවෘත කිරීම)
                </span>
                <div
                  className={`text-3xl font-extrabold font-mono-num my-2 ${
                    gradeMasteryPct >= 95 ? 'text-emerald-700' : 'text-slate-900'
                  }`}
                >
                  {gradeMasteryPct}%{' '}
                  <span className="text-sm font-semibold text-slate-500">/ 95%</span>
                </div>
                <span className="text-xs text-slate-600">
                  {normGradeNum < 11 ? (
                    <span className="inline-flex items-center gap-1 font-semibold text-amber-800">
                      <Lock className="w-3.5 h-3.5" />
                      {nextGradeNum} ශ්‍රේණිය අගුළු දමා ඇත (95% අවශ්‍යයි)
                    </span>
                  ) : (
                    <span>O/L අවසන් වසර · පාසල් පත්‍රය: {student.schoolPaperSubmitted ? `${student.schoolPaperScore || 0}/100` : '-'}</span>
                  )}
                </span>
              </div>

              <div className="bg-white border border-amber-300 rounded-xl p-5 flex flex-col justify-between">
                <div>
                  <span className="text-xs font-semibold text-amber-800">
                    අවසාන කළ කටයුත්ත (Current Status)
                  </span>
                  <div className="text-base font-bold text-slate-900 my-2 leading-snug">
                    {student.lockedSubject
                      ? `${SUBJECT_DISPLAY_NAMES[student.lockedSubject.subject] || student.lockedSubject.subject} (${student.lockedSubject.answered}/40)`
                      : student.lastStoppedSubject || `${normGrade} ශ්‍රේණිය නොමිලේ ප්‍රශ්න 10`}
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('learn')}
                    className="inline-flex items-center gap-1.5 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-3.5 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer"
                  >
                    <Play className="w-3.5 h-3.5" />
                    පාඩම් & MCQ වෙත
                  </button>
                  {canAccessExamPapers && (
                    <button
                      type="button"
                      onClick={() => handleTabSwitch('school_paper')}
                      className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white font-semibold px-3.5 py-2 rounded-lg text-xs transition-colors whitespace-nowrap cursor-pointer"
                    >
                      <FileText className="w-3.5 h-3.5" />
                      පාසල් ප්‍රශ්න පත්‍රය
                    </button>
                  )}
                </div>
              </div>
            </div>

            {renderWeakRecommendations()}

            {/* Official EduPub Quick Reference */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  අධ්‍යාපන ප්‍රකාශන දෙපාර්තමේන්තු විෂය නිර්දේශය ({GRADE_LABELS[normGrade]})
                </h3>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  ඔබේ ශ්‍රේණියේ පාසල් පෙළපොත් (edupub.gov.lk) විෂය නිර්දේශයෙන් පමණක් ප්‍රශ්න අසනු ලබන අතර 95% සම්පූර්ණ වූ පසු ඊළඟ ශ්‍රේණිය විවෘත වේ.
                </p>
              </div>
              <a
                href={getEdupubBookRef(normGrade, gradeSubjects[0].value).pdfUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs sm:text-sm font-semibold whitespace-nowrap"
              >
                <ExternalLink className="w-4 h-4" />
                EduPub පෙළපොත් පිටුව
              </a>
            </div>
          </div>
        )}

        {/* TAB 1: LEARN & MCQ (IMMEDIATE feedback right/wrong on click; Cooldown enforced; NO review table here) */}
        {activeTab === 'learn' && (
          <div className="space-y-5">
            {learnStage === 'gk_intro' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <span className="text-xs font-bold text-amber-700 uppercase tracking-wide">
                  පළමු පියවර · නොමිලේ ({GRADE_LABELS[normGrade]} සිලබස් පමණි)
                </span>
                <h2 className="text-2xl font-bold text-slate-900 mt-1 mb-2">
                  {normGrade} ශ්‍රේණියේ නොමිලේ සිලබස් MCQ ප්‍රශ්න 10
                </h2>
                <p className="text-slate-600 text-sm mb-4 leading-relaxed">
                  ඔබ ලියාපදිංචි වූ {GRADE_LABELS[normGrade]} විෂය නිර්දේශයට අදාළ ප්‍රශ්න 10ක් පමණක්
                  මෙහිදී ලැබේ (පිටස්තර ප්‍රශ්න නොමැත). පිළිතුර තේරූ සැනින් නිවැරදි හෝ වැරදි බව
                  එවෙලේම තිරයේ පෙන්වනු ලැබේ.
                </p>
                <p className="text-sm mb-5">
                  දැනට පිළිතුරු දුන් ප්‍රශ්න:{' '}
                  <strong className="font-mono-num">{student.freeUsed || 0} / 10</strong>
                </p>
                <button
                  type="button"
                  onClick={startFree10GK}
                  className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
                >
                  <Play className="w-4 h-4" />
                  {normGrade} ශ්‍රේණියේ නොමිලේ ප්‍රශ්න 10 අරඹන්න
                </button>
              </div>
            )}

            {learnStage === 'picker' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="text-lg font-bold text-slate-900">
                      {GRADE_LABELS[normGrade]} — විෂය තෝරාගැනීම (EduPub විෂය නිර්දේශය)
                    </h3>
                    <p className="text-xs sm:text-sm text-slate-600 mt-1">
                      මෙම චක්‍රයේ අවසන් කළ විෂයන්:{' '}
                      <strong className="font-mono-num text-slate-900">
                        {completedSubjects.length} / {gradeSubjects.length}
                      </strong>
                    </p>
                  </div>
                  <a
                    href={getEdupubBookRef(normGrade, selectedSubject).pdfUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    {normGrade === '1' && selectedSubject === 'Buddhism'
                      ? '1 ශ්‍රේණිය බුද්ධ ධර්මය PDF (EduPub)'
                      : 'EduPub පෙළපොත් බලන්න'}
                  </a>
                </div>

                {/* Strict 95% Mastery Promotion Banner */}
                <div className="bg-slate-900 text-white p-4 rounded-xl flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <div className="text-xs font-bold text-amber-300">
                      95% ඊළඟ ශ්‍රේණිය විවෘත කිරීමේ නීතිය ({GRADE_LABELS[normGrade]})
                    </div>
                    <p className="text-xs sm:text-sm text-slate-200 mt-1">
                      මෙම වසරේ සියලු විෂයන් අවසන් කර <strong>සමස්ත 95% ක්</strong> ලබා ගන්නා තුරු{' '}
                      {normGradeNum < 11 ? `${nextGradeNum} ශ්‍රේණිය සිලබස් අගුළු දමා ඇත.` : 'සම්පූර්ණ කරන්න.'}
                    </p>
                  </div>
                  <div className="text-right font-mono-num">
                    <div className="text-xl font-extrabold text-amber-300">
                      {gradeMasteryPct}% <span className="text-xs text-slate-400">/ 95%</span>
                    </div>
                    <div className="text-[11px] text-slate-300">
                      {normGradeNum < 11 ? `${nextGradeNum} ශ්‍රේණිය: Locked` : 'O/L Final'}
                    </div>
                  </div>
                </div>

                {attemptedSubjectsCount === gradeSubjects.length &&
                  remainingSubjects.length > 0 &&
                  gradeMasteryPct < 95 && (
                    <div className="bg-red-50 border border-red-300 text-red-900 p-4 rounded-xl text-xs sm:text-sm leading-relaxed">
                      <strong>95% සම්පූර්ණ නොවූ බැවින් {nextGradeNum} ශ්‍රේණිය අගුළු දමා ඇත:</strong>{' '}
                      ඔබේ දැනට සමස්ත ප්‍රතිශතය <strong>{gradeMasteryPct}%</strong> කි. 95% ට අඩු
                      විෂයන් පමණක් පහතින් <strong>අලුත් නොඇසූ ප්‍රශ්න</strong> වලින් නැවත සම්පූර්ණ
                      කරන්න (පෙර ඇසූ ප්‍රශ්න නැවත නොඅසනු ලැබේ).
                    </div>
                  )}

                {/* Clear Subject Completion Cooldown Notice */}
                <div className="bg-amber-50 border border-amber-300 text-amber-950 p-4 rounded-xl text-xs sm:text-sm leading-relaxed">
                  <strong>වැදගත් නීතිය (Subject Completion Rule):</strong> එක් විෂයයක MCQ ප්‍රශ්න 40
                  අවසන් කළ පසු, ඔබේ ශ්‍රේණියේ <strong>අනෙකුත් සියලුම විෂයන් අවසන් කරන තුරු</strong>{' '}
                  එම විෂය නැවත ලබා ගත නොහැක. කිසිදු ප්‍රශ්නයක් නැවත නොඅසනු ලැබේ.
                </div>

                {/* 30-Minute Break Banner Between Subjects */}
                {breakRemainingSec > 0 && !student.lockedSubject && (
                  <div className="bg-emerald-50 border border-emerald-300 rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div className="space-y-1">
                      <div className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-900">
                        <Clock className="w-4 h-4 text-emerald-700" />
                        <span>
                          ඔබ සාර්ථකව මෙම විශය අවසන් කර ඇත. ඊළඟ විෂයට යෑමට සූදානම් වන්න!
                        </span>
                      </div>
                      <p className="text-xs sm:text-sm text-emerald-800">
                        පැය භාගයක (විනාඩි 30) සූදානම් වීමේ කාලයෙන් පසු ඊළඟ විෂය ස්වයංක්‍රීයව
                        ආරම්භ වේ. එතෙක් ඔබ අවසන් කළ විෂයයේ පාසල් ප්‍රශ්න පත්‍රය සම්පූර්ණ කළ හැක.
                      </p>
                    </div>
                    <div className="flex items-center gap-3">
                      <div className="bg-slate-900 text-amber-300 font-mono-num font-extrabold text-xl px-4 py-2 rounded-lg border border-slate-700">
                        {formatClock(breakRemainingSec)}
                      </div>
                      <button
                        type="button"
                        onClick={() => handleTabSwitch('school_paper')}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2.5 rounded-lg text-xs sm:text-sm whitespace-nowrap cursor-pointer"
                      >
                        පාසල් ප්‍රශ්න පත්‍රය →
                      </button>
                    </div>
                  </div>
                )}

                {student.lockedSubject && normalizeGrade(student.lockedSubject.grade) === normGrade && (
                  <div className="bg-red-50 border border-red-300 text-red-900 p-4 rounded-xl text-sm flex items-start gap-2.5">
                    <Lock className="w-4 h-4 shrink-0 mt-0.5 text-red-700" />
                    <div>
                      <strong>විෂය අගුළු දමා ඇත:</strong> ඔබ දැනට{' '}
                      <strong>
                        {SUBJECT_DISPLAY_NAMES[student.lockedSubject.subject] ||
                          student.lockedSubject.subject}
                      </strong>{' '}
                      විෂය ආරම්භ කර ඇත ({student.lockedSubject.answered}/40). එම විෂය
                      සම්පූර්ණයෙන් අවසන් කරන තුරු වෙනත් විෂයයක් ආරම්භ කළ නොහැක.
                    </div>
                  </div>
                )}

                {/* Grade Subject Grid */}
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                  {gradeSubjects.map((sub) => {
                    const isActiveLock =
                      student.lockedSubject?.subject === sub.value &&
                      normalizeGrade(student.lockedSubject?.grade) === normGrade;
                    const isCooldownLocked =
                      !isActiveLock &&
                      completedSubjects.includes(sub.value) &&
                      remainingSubjects.length > 0;
                    const isSelected = selectedSubject === sub.value;
                    const mastery = currentGradeMasteryMap[sub.value];
                    const unseenForSubj = questions.filter(
                      (q) =>
                        q.grade !== 'all' &&
                        normalizeGrade(q.grade) === normGrade &&
                        q.subject === sub.value &&
                        isQuestionUnseen(q, student)
                    ).length;

                    return (
                      <button
                        key={sub.value}
                        type="button"
                        disabled={
                          Boolean(
                            student.lockedSubject &&
                              normalizeGrade(student.lockedSubject.grade) === normGrade &&
                              !isActiveLock
                          ) || isCooldownLocked
                        }
                        onClick={() => setSelectedSubject(sub.value)}
                        className={`text-left p-4 rounded-xl border transition-colors ${
                          isActiveLock
                            ? 'border-amber-500 bg-amber-50 cursor-pointer'
                            : isCooldownLocked
                            ? 'border-slate-200 bg-slate-100 text-slate-500 cursor-not-allowed'
                            : isSelected
                            ? 'border-slate-900 bg-slate-50 cursor-pointer'
                            : 'border-slate-200 bg-white hover:border-slate-400 cursor-pointer'
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2 mb-1.5">
                          <span className="text-sm font-bold text-slate-900">{sub.label}</span>
                          {isCooldownLocked && <Lock className="w-4 h-4 text-slate-400 shrink-0" />}
                          {isActiveLock && <Play className="w-4 h-4 text-amber-600 shrink-0" />}
                        </div>
                        <div className="text-xs leading-relaxed">
                          {isActiveLock ? (
                            <span className="font-semibold text-amber-800 font-mono-num">
                              දැනට ක්‍රියාත්මකයි · {student.lockedSubject?.answered}/40
                            </span>
                          ) : isCooldownLocked ? (
                            <span className="text-slate-600">
                              {mastery ? `නිමයි: ${mastery.pct}% · ` : 'සම්පූර්ණයි — '}
                              අනිත් විෂයන් ({remainingSubjects.length}) අවසන් වූ පසු විවෘත වේ
                            </span>
                          ) : (
                            <span className="text-emerald-700 font-medium">
                              ආරම්භ කළ හැක · අලුත් ප්‍රශ්න {unseenForSubj}/80
                              {mastery ? ` (පෙර: ${mastery.pct}%)` : ''}
                            </span>
                          )}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="pt-1">
                  <button
                    type="button"
                    disabled={breakRemainingSec > 0 && !student.lockedSubject}
                    onClick={beginStudyNotice}
                    className={`inline-flex items-center gap-2 font-bold px-5 py-2.5 rounded-lg text-sm transition-colors ${
                      breakRemainingSec > 0 && !student.lockedSubject
                        ? 'bg-slate-200 text-slate-500 cursor-not-allowed'
                        : 'bg-amber-500 hover:bg-amber-600 text-slate-950 cursor-pointer'
                    }`}
                  >
                    <BookOpen className="w-4 h-4" />
                    {student.lockedSubject
                      ? `අගුළු දැමූ ${SUBJECT_DISPLAY_NAMES[student.lockedSubject.subject] || student.lockedSubject.subject} ඉදිරියට කරන්න (${student.lockedSubject.answered}/40)`
                      : breakRemainingSec > 0
                      ? `ඊළඟ විෂය ආරම්භ වීමට: ${formatClock(breakRemainingSec)}`
                      : `${SUBJECT_DISPLAY_NAMES[selectedSubject] || selectedSubject} — පාඩම කියවන්න (10 Min)`}
                  </button>
                </div>
              </div>
            )}

            {learnStage === 'reading' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="bg-slate-900 text-white p-5 rounded-xl flex flex-wrap justify-between items-center gap-4 mb-5">
                  <div>
                    <h3 className="text-lg font-bold">{activeLesson.title}</h3>
                    <p className="text-xs text-slate-300 mt-1">
                      EduPub විෂය නිර්දේශ පාඩම තිරයේ කියවා MCQ ප්‍රශ්න 40ට සූදානම් වන්න (විනාඩි 10).
                    </p>
                  </div>
                  <div className="font-mono-num text-2xl font-extrabold bg-slate-800 text-amber-300 px-4 py-2 rounded-lg border border-slate-700">
                    {formatClock(readSeconds)}
                  </div>
                </div>

                <div className="bg-amber-50/40 border border-amber-200 rounded-xl p-6 mb-5 max-h-[460px] overflow-y-auto space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-amber-200/70 pb-3">
                    <p className="text-sm text-slate-700">{activeLesson.intro}</p>
                    <a
                      href={activeLesson.edupubRef.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700 hover:underline whitespace-nowrap"
                    >
                      <ExternalLink className="w-3.5 h-3.5" />
                      නිල EduPub පෙළපොත (PDF / Portal)
                    </a>
                  </div>

                  {activeLesson.groups.map((grp, idx) => (
                    <div key={idx}>
                      {grp.heading && (
                        <h5 className="font-bold text-slate-900 mb-1.5 text-sm">{grp.heading}</h5>
                      )}
                      <ul className="list-disc pl-5 space-y-1.5 text-sm text-slate-800 leading-relaxed">
                        {grp.points.map((pt, pi) => (
                          <li key={pi}>{pt}</li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>

                <div className="flex justify-end">
                  <button
                    type="button"
                    onClick={() => startQuizSession()}
                    className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
                  >
                    <Play className="w-4 h-4" />
                    පාඩම කියවා අවසන් — MCQ ප්‍රශ්න අරඹන්න
                  </button>
                </div>
              </div>
            )}

            {learnStage === 'quiz' && currentQ && (
              <div className="bg-white border border-slate-200 rounded-xl p-6">
                <div className="bg-slate-900 text-white p-5 rounded-xl flex flex-wrap justify-between items-center gap-4 mb-5">
                  <div>
                    <div className="flex items-center gap-2 text-xs text-amber-300 font-semibold">
                      <span>
                        {activeMode === 'gk'
                          ? `${normGrade} ශ්‍රේණිය නොමිලේ සිලබස් MCQ`
                          : `${SUBJECT_DISPLAY_NAMES[student.lockedSubject?.subject || 'General'] || ''} · ${normGrade} ශ්‍රේණිය`}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono-num text-white">
                        MCQ ප්‍රශ්නය{' '}
                        {activeMode === 'gk'
                          ? (student.freeUsed || 0) + (selectedOpt !== null ? 0 : 1)
                          : (student.lockedSubject?.answered || 0) + (selectedOpt !== null ? 0 : 1)}{' '}
                        / {activeMode === 'gk' ? 10 : 40}
                      </span>
                    </div>
                    <div className="text-xs text-slate-300 mt-1">
                      Session ලකුණු:{' '}
                      <strong className="font-mono-num text-white">{sessionScore}</strong> · පිළිතුර
                      තේරූ සැනින් නිවැරදි බව පෙන්වයි
                    </div>
                  </div>

                  <div className="flex items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => {
                        const nextMuted = !voiceMuted;
                        setVoiceMuted(nextMuted);
                        if (nextMuted) stopVoiceFeedback();
                      }}
                      title={voiceMuted ? 'Voice Unmute කරන්න' : 'Voice Mute කරන්න'}
                      className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-xs font-semibold text-slate-200 cursor-pointer"
                    >
                      {voiceMuted ? (
                        <>
                          <VolumeX className="w-4 h-4 text-slate-400" />
                          <span>නිහඬයි</span>
                        </>
                      ) : (
                        <>
                          <Volume2 className="w-4 h-4 text-amber-300" />
                          <span>Voice සක්‍රීයයි</span>
                        </>
                      )}
                    </button>
                    <div className="font-mono-num text-2xl font-extrabold bg-slate-800 text-amber-300 px-4 py-2 rounded-lg border border-slate-700">
                      {activeMode === 'gk' ? 'FREE' : formatClock(quizSeconds)}
                    </div>
                  </div>
                </div>

                <h3 className="text-lg font-bold text-slate-900 mb-4 leading-snug">
                  {currentQ.q}
                </h3>

                {/* Immediate Right/Wrong Highlighting + Voice Feedback in පාඩම් & MCQ */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
                  {currentQ.opts.map((opt, idx) => {
                    const isAnswered = selectedOpt !== null;
                    const isCorrectOpt = idx === currentQ.ans;
                    const isSelectedWrong = isAnswered && selectedOpt === idx && !isCorrectOpt;

                    let cls =
                      'text-left px-4 py-3.5 rounded-xl border text-sm font-medium transition-colors flex items-center justify-between gap-2 ';
                    if (!isAnswered) {
                      cls += 'border-slate-300 bg-white hover:border-amber-500 hover:bg-amber-50 cursor-pointer';
                    } else if (isCorrectOpt) {
                      cls += 'border-emerald-600 bg-emerald-50 text-emerald-950 font-bold';
                    } else if (isSelectedWrong) {
                      cls += 'border-red-500 bg-red-50 text-red-950 font-bold';
                    } else {
                      cls += 'border-slate-200 bg-slate-50 text-slate-400';
                    }

                    return (
                      <button
                        key={idx}
                        type="button"
                        disabled={isAnswered}
                        onClick={() => handleAnswer(idx)}
                        className={cls}
                      >
                        <span>{opt}</span>
                        {isAnswered && isCorrectOpt && (
                          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
                        )}
                        {isAnswered && isSelectedWrong && (
                          <XCircle className="w-4 h-4 text-red-600 shrink-0" />
                        )}
                      </button>
                    );
                  })}
                </div>

                {selectedOpt !== null && (
                  <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100">
                    {selectedOpt === currentQ.ans ? (
                      <div className="flex items-center gap-2 text-sm font-bold text-emerald-700 pt-2">
                        <CheckCircle2 className="w-4 h-4 shrink-0" />
                        <span>ලකුණු 10 හිමිවේ! (නිවැරදි පිළිතුරකි)</span>
                      </div>
                    ) : (
                      <div className="flex items-center gap-2 text-sm font-bold text-red-700 pt-2">
                        <XCircle className="w-4 h-4 shrink-0" />
                        <span>
                          ලකුණු නොලැබේ! · නිවැරදි පිළිතුර:{' '}
                          <span className="text-emerald-800">{currentQ.opts[currentQ.ans]}</span>
                        </span>
                      </div>
                    )}

                    <div className="flex items-center gap-2.5 mt-2">
                      {autoNextDeciseconds !== null && (
                        <span className="inline-flex items-center gap-1.5 text-xs font-bold font-mono-num bg-amber-100 text-amber-900 border border-amber-300 px-3 py-2 rounded-lg">
                          <Clock className="w-3.5 h-3.5" />
                          ඊළඟ ප්‍රශ්නය: {(autoNextDeciseconds / 10).toFixed(1)}s
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={handleNextQuestion}
                        className="bg-slate-900 hover:bg-slate-800 text-white font-semibold px-5 py-2.5 rounded-lg text-sm transition-colors whitespace-nowrap cursor-pointer"
                      >
                        {activeIdx + 1 >= activePool.length ? 'අවසන් කරන්න →' : 'ඊළඟ ප්‍රශ්නය →'}
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}

            {showWeakAfterQuiz && renderWeakRecommendations()}

            {/* Completion Screen for පාඩම් & MCQ — NO Wrong-Answers Review Table Here */}
            {learnStage === 'quiz_review' && (
              <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
                <div
                  className={`border rounded-xl p-5 ${
                    gradeGateBlockedPct !== null
                      ? 'bg-red-50 border-red-300'
                      : 'bg-emerald-50 border-emerald-200'
                  }`}
                >
                  <h3
                    className={`text-lg font-bold ${
                      gradeGateBlockedPct !== null ? 'text-red-900' : 'text-emerald-900'
                    }`}
                  >
                    {promotedToLabel
                      ? `සුබ පැතුම්! ${promotedToLabel} විවෘත විය!`
                      : gradeGateBlockedPct !== null
                      ? `${nextGradeNum} ශ්‍රේණිය තවම අගුළු දමා ඇත (95% අවශ්‍යයි)`
                      : 'ඔබ සාර්ථකව මෙම විශය අවසන් කර ඇත. ඊළඟ විෂයට යෑමට සූදානම් වන්න!'}
                  </h3>
                  {lastCompletedSubjectName && !promotedToLabel && (
                    <div className="text-xs sm:text-sm font-semibold text-emerald-800 mt-1">
                      අවසන් කළ විෂය: {lastCompletedSubjectName}
                    </div>
                  )}
                  {student.lastQuizSummary && (
                    <p
                      className={`text-sm mt-1.5 ${
                        gradeGateBlockedPct !== null ? 'text-red-950' : 'text-emerald-950'
                      }`}
                    >
                      ලකුණු:{' '}
                      <strong className="font-mono-num">{student.lastQuizSummary.score}</strong> ·
                      නිවැරදි:{' '}
                      <strong className="font-mono-num">
                        {student.lastQuizSummary.correctCount}
                      </strong>{' '}
                      / {student.lastQuizSummary.totalQuestions}
                    </p>
                  )}
                  <p
                    className={`text-xs sm:text-sm mt-2 leading-relaxed ${
                      gradeGateBlockedPct !== null ? 'text-red-900' : 'text-emerald-900'
                    }`}
                  >
                    {promotedToLabel
                      ? `ඔබ පෙර ශ්‍රේණියේ සියලු විෂයන් 95% ඉක්මවා සම්පූර්ණ කළ බැවින් දැන් ${promotedToLabel} සිලබස් හා පාඩම් විවෘත කරන ලදී!`
                      : gradeGateBlockedPct !== null
                      ? `ඔබ ලබා ගත් සමස්ත ප්‍රතිශතය ${gradeGateBlockedPct}% කි. 95% ලබා ගන්නා තුරු ${nextGradeNum} ශ්‍රේණිය කිසිදු ලෙසකින් විවෘත නොවේ. පැය භාගයකින් පසු අඩු ලකුණු ඇති විෂයන් අලුත් ප්‍රශ්න වලින් නැවත සම්පූර්ණ කර 95% ලබා ගන්න.`
                      : remainingSubjects.length > 0
                      ? `මෙම විෂය නැවත ලබා ගත හැක්කේ ඉතිරි විෂයන් (${remainingSubjects.length}) අවසන් කළ පසුවය. විනාඩි 30 ක සූදානම් වීමේ කාලයෙන් පසු ඊළඟ විෂය ස්වයංක්‍රීයව ආරම්භ වේ.`
                      : 'දැන් ඔබට අදාළ විෂයයේ පාසල් ප්‍රශ්න පත්‍රය හෝ Syllabus MCQ Paper සම්පූර්ණ කළ හැක.'}
                  </p>
                </div>

                {!promotedToLabel && breakRemainingSec > 0 && (
                  <div className="bg-slate-900 text-white rounded-xl p-5 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <div className="text-xs font-bold text-amber-300 uppercase tracking-wide">
                        ½ පැය (විනාඩි 30) සූදානම් වීමේ කාලය
                      </div>
                      <p className="text-xs sm:text-sm text-slate-200 mt-1">
                        ඊළඟ විෂය ස්වයංක්‍රීයව ආරම්භ වීමට ගතවන කාලය — මෙම කාලය තුළ පහතින්
                        අදාළ විෂයයේ <strong>පාසල් ප්‍රශ්න පත්‍රය</strong> ලියන්න!
                      </p>
                    </div>
                    <div className="font-mono-num text-3xl font-extrabold bg-slate-800 text-amber-300 px-5 py-2.5 rounded-xl border border-slate-700">
                      {formatClock(breakRemainingSec)}
                    </div>
                  </div>
                )}

                <div className="flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => syncLearnEntryStage(student)}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-4 py-2.5 rounded-lg text-sm whitespace-nowrap cursor-pointer"
                  >
                    {promotedToLabel
                      ? `${GRADE_LABELS[normGrade]} විෂයන් බලන්න`
                      : breakRemainingSec > 0
                      ? `විෂය ලැයිස්තුව (${formatClock(breakRemainingSec)})`
                      : 'වෙනත් විෂයයක් තෝරන්න'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('school_paper')}
                    className="bg-slate-900 hover:bg-slate-800 text-white font-bold px-4 py-2.5 rounded-lg text-sm whitespace-nowrap cursor-pointer"
                  >
                    අදාළ විෂයයේ පාසල් ප්‍රශ්න පත්‍රයට යන්න →
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('final')}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-4 py-2.5 rounded-lg text-sm whitespace-nowrap cursor-pointer"
                  >
                    Syllabus MCQ Paper →
                  </button>
                </div>
              </div>
            )}

            {learnStage === 'free_limit' && (
              <div className="bg-white border border-slate-200 rounded-xl p-7 text-center space-y-4">
                <h2 className="text-xl font-bold text-slate-900">
                  ඔබේ {GRADE_LABELS[normGrade]} නොමිලේ සිලබස් MCQ ප්‍රශ්න 10 සම්පූර්ණයි!
                </h2>
                <p className="text-sm text-slate-700">
                  ලබා ගත් ලකුණු:{' '}
                  <strong className="font-mono-num text-amber-700">
                    {student.freeScore || 0} / 100
                  </strong>{' '}
                  · ඔබේ Free 10 Rank එක සකස් කර ඇත.
                </p>
                <p className="text-sm text-slate-600 max-w-xl mx-auto">
                  {GRADE_LABELS[normGrade]} සියලු විෂයන්, පාසල් සිසුන්ගේ ප්‍රශ්න පත්‍රය සහ Syllabus
                  MCQ Paper විවෘත කරගැනීමට මාසික ගාස්තුව ගෙවා Slip එක Upload කරන්න.
                </p>
                <div className="flex flex-wrap justify-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('payment')}
                    className="bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold px-5 py-2.5 rounded-lg text-sm cursor-pointer"
                  >
                    ගාස්තු ගෙවීම් & Slip Upload
                  </button>
                  <button
                    type="button"
                    onClick={() => handleTabSwitch('ranks')}
                    className="border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 font-semibold px-5 py-2.5 rounded-lg text-sm cursor-pointer"
                  >
                    Free 10 Rank බලන්න
                  </button>
                </div>
              </div>
            )}
          </div>
        )}

        {/* TAB 2: SUBJECT-SPECIFIC SCHOOL STUDENT EXAM PAPER */}
        {activeTab === 'school_paper' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-100 pb-4">
              <div>
                <h2 className="text-xl font-bold text-slate-900">{schoolPaper.title}</h2>
                <p className="text-xs sm:text-sm text-slate-600 mt-1">
                  MCQ පරීක්ෂණ අවසන් කළ පාසල් සිසුන් සඳහා{' '}
                  <strong>{SUBJECT_DISPLAY_NAMES[selectedSchoolSubject] || selectedSchoolSubject}</strong>{' '}
                  විෂයට අදාළව සැකසූ I හා II කොටස් ප්‍රශ්න පත්‍රය (කාලය: මිනිත්තු{' '}
                  <span className="font-mono-num">{schoolPaper.durationMinutes}</span> · මුළු ලකුණු:{' '}
                  <span className="font-mono-num">{schoolPaper.totalMarks}</span>).
                </p>
              </div>
              {currentSchoolPaperRecord?.submitted && (
                <button
                  type="button"
                  onClick={handleRetakeSchoolPaper}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  නැවත පිළිතුරු ලියන්න
                </button>
              )}
            </div>

            {canAccessExamPapers && (
              <div className="space-y-2">
                <div className="text-xs font-bold text-slate-600">
                  අදාළ විෂය තෝරන්න ({GRADE_LABELS[normGrade]} — MCQ 40 අවසන් කළ විෂයන් විවෘතයි):
                </div>
                <div className="flex flex-wrap gap-2">
                  {gradeSubjects.map((sub) => {
                    const isUnlocked = unlockedSchoolSubjects.includes(sub.value);
                    const subPaperKey = `${normGrade}:${sub.value}`;
                    const subRecord = student.schoolPapersBySubject?.[subPaperKey];
                    const isActive = selectedSchoolSubject === sub.value;
                    return (
                      <button
                        key={sub.value}
                        type="button"
                        disabled={!isUnlocked}
                        onClick={() => {
                          setSelectedSchoolSubject(sub.value);
                          setSchoolAnswers(subRecord?.answers || {});
                        }}
                        className={`inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold border transition-colors ${
                          !isUnlocked
                            ? 'border-slate-200 bg-slate-100 text-slate-400 cursor-not-allowed'
                            : isActive
                            ? 'border-slate-900 bg-slate-900 text-white cursor-pointer'
                            : 'border-slate-300 bg-white text-slate-800 hover:bg-slate-50 cursor-pointer'
                        }`}
                      >
                        {!isUnlocked ? (
                          <Lock className="w-3.5 h-3.5" />
                        ) : subRecord?.submitted ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                        ) : null}
                        <span>{SUBJECT_DISPLAY_NAMES[sub.value] || sub.value}</span>
                        {subRecord?.submitted && (
                          <span className="font-mono-num">({subRecord.score}/100)</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {!canAccessExamPapers ? (
              <div className="bg-amber-50 border border-amber-200 p-6 rounded-xl text-sm text-slate-800">
                <strong>තවම විවෘත වී නැත:</strong> මෙම පාසල් ප්‍රශ්න පත්‍රය විවෘත වීමට මාසික ගෙවීම්
                සක්‍රීය කර අවම වශයෙන් එක් විෂයයක MCQ ප්‍රශ්න 40ම සම්පූර්ණ කර තිබිය යුතුය.
                <div className="mt-2 font-mono-num">
                  දැනට අවසන් කළ විෂය MCQ: <strong>{student.paidCount || 0} / 40</strong>
                </div>
              </div>
            ) : currentSchoolPaperRecord?.submitted ? (
              <div className="space-y-6">
                <div className="bg-emerald-50 border border-emerald-300 p-6 rounded-xl">
                  <h3 className="text-lg font-bold text-emerald-900">
                    {SUBJECT_DISPLAY_NAMES[selectedSchoolSubject] || selectedSchoolSubject} — පාසල්
                    ප්‍රශ්න පත්‍රය සම්පූර්ණ කරන ලදී!
                  </h3>
                  <p className="text-base text-emerald-950 mt-1.5">
                    ලබා ගත් මුළු ලකුණු:{' '}
                    <strong className="font-mono-num text-2xl">
                      {currentSchoolPaperRecord.score || 0}
                    </strong>{' '}
                    / 100
                  </p>
                </div>

                <div className="space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    I කොටස — ව්‍යුහගත පිළිතුරු සහ ලකුණු විග්‍රහය (Part I Review)
                  </h3>
                  {schoolPaper.partA.map((q, idx) => {
                    const userAns = (currentSchoolPaperRecord.answers?.[q.id] || '-').trim();
                    const isRight =
                      userAns.toLowerCase().replace(/\s+/g, '') ===
                      q.correctAnswer.trim().toLowerCase().replace(/\s+/g, '');
                    return (
                      <div
                        key={q.id}
                        className="border border-slate-200 rounded-xl p-4 bg-slate-50 space-y-2"
                      >
                        <div className="flex flex-wrap justify-between gap-2 text-xs font-semibold text-slate-500">
                          <span>
                            ප්‍රශ්නය {idx + 1} · {q.subject}
                          </span>
                          <span
                            className={`font-mono-num font-bold ${
                              isRight ? 'text-emerald-700' : 'text-red-700'
                            }`}
                          >
                            {isRight ? `+${q.marks} / ${q.marks}` : `0 / ${q.marks}`}
                          </span>
                        </div>
                        <div className="text-sm font-bold text-slate-900">{q.question}</div>
                        <div className="text-xs sm:text-sm text-slate-700">
                          ඔබේ පිළිතුර: <strong>{userAns}</strong> · ආදර්ශ පිළිතුර:{' '}
                          <strong className="text-emerald-800">{q.correctAnswer}</strong>
                        </div>
                        <p className="text-xs text-slate-600">{q.modelExplanation}</p>
                      </div>
                    );
                  })}
                </div>

                <div className="space-y-4">
                  <h3 className="text-base font-bold text-slate-900">
                    II කොටස — ලිඛිත රචනා ආදර්ශ පිළිතුරු (Part II Model Answers)
                  </h3>
                  {schoolPaper.partB.map((essay, idx) => (
                    <div
                      key={essay.id}
                      className="border border-slate-200 rounded-xl p-5 bg-white space-y-3"
                    >
                      <div className="text-xs font-semibold text-slate-500">
                        රචනා ප්‍රශ්නය {idx + 1} · {essay.subject} · ලකුණු {essay.marks}
                      </div>
                      <div className="text-sm font-bold text-slate-900">{essay.prompt}</div>
                      <div className="bg-slate-50 border border-slate-200 rounded-lg p-3 text-xs sm:text-sm text-slate-800">
                        <span className="font-semibold text-slate-500 block mb-1">
                          ඔබ ලියූ පිළිතුර:
                        </span>
                        {currentSchoolPaperRecord.answers?.[essay.id] || '-'}
                      </div>
                      <div className="bg-emerald-50 border border-emerald-200 rounded-lg p-3 text-xs sm:text-sm text-emerald-950">
                        <span className="font-bold text-emerald-800 block mb-1">
                          නිල ආදර්ශ පිළිතුර (Model Answer):
                        </span>
                        {essay.modelAnswer}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : (
              <form onSubmit={handleSchoolPaperSubmit} className="space-y-6">
                <div className="space-y-4">
                  <h3 className="text-base font-bold text-slate-900 bg-slate-100 px-4 py-2.5 rounded-lg">
                    I කොටස: ව්‍යුහගත හා කෙටි පිළිතුරු (ප්‍රශ්න 5 · ලකුණු 50)
                  </h3>

                  {schoolPaper.partA.map((q, idx) => (
                    <div key={q.id} className="p-4 border border-slate-200 rounded-xl bg-slate-50/70 space-y-3">
                      <div className="flex justify-between text-xs font-semibold text-slate-500">
                        <span>
                          {idx + 1}. {q.subject}
                        </span>
                        <span className="font-mono-num">ලකුණු {q.marks}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900">{q.question}</div>

                      {q.type === 'choice' && q.options ? (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                          {q.options.map((opt) => (
                            <label
                              key={opt}
                              className={`flex items-center gap-2 px-3 py-2 rounded-lg border text-sm cursor-pointer ${
                                schoolAnswers[q.id] === opt
                                  ? 'border-amber-500 bg-amber-50 font-semibold text-slate-900'
                                  : 'border-slate-200 bg-white text-slate-700'
                              }`}
                            >
                              <input
                                type="radio"
                                name={q.id}
                                required
                                checked={schoolAnswers[q.id] === opt}
                                onChange={() =>
                                  setSchoolAnswers((prev) => ({ ...prev, [q.id]: opt }))
                                }
                              />
                              <span>{opt}</span>
                            </label>
                          ))}
                        </div>
                      ) : (
                        <input
                          type="text"
                          required
                          placeholder="නිවැරදි පිළිතුර මෙහි ටයිප් කරන්න..."
                          value={schoolAnswers[q.id] || ''}
                          onChange={(e) =>
                            setSchoolAnswers((prev) => ({ ...prev, [q.id]: e.target.value }))
                          }
                          className="w-full max-w-md px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                        />
                      )}
                    </div>
                  ))}
                </div>

                <div className="space-y-4">
                  <h3 className="text-base font-bold text-slate-900 bg-slate-100 px-4 py-2.5 rounded-lg">
                    II කොටස: පාසල් විභාග රචනා / ලිඛිත ප්‍රශ්න (ප්‍රශ්න 2 · ලකුණු 50)
                  </h3>

                  {schoolPaper.partB.map((essay, idx) => (
                    <div key={essay.id} className="p-5 border border-slate-200 rounded-xl bg-white space-y-3">
                      <div className="flex justify-between text-xs font-semibold text-slate-500">
                        <span>
                          II-{idx + 1}. {essay.subject}
                        </span>
                        <span className="font-mono-num">ලකුණු {essay.marks}</span>
                      </div>
                      <div className="text-sm font-bold text-slate-900">{essay.prompt}</div>
                      <ul className="list-disc pl-5 text-xs text-slate-600 space-y-0.5">
                        {essay.guidelines.map((gItem, gi) => (
                          <li key={gi}>{gItem}</li>
                        ))}
                      </ul>
                      <textarea
                        rows={4}
                        required
                        placeholder="ඔබේ ලිඛිත පිළිතුර සවිස්තරාත්මකව මෙහි ලියන්න..."
                        value={schoolAnswers[essay.id] || ''}
                        onChange={(e) =>
                          setSchoolAnswers((prev) => ({ ...prev, [essay.id]: e.target.value }))
                        }
                        className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm bg-slate-50 focus:bg-white"
                      />
                    </div>
                  ))}
                </div>

                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-3 rounded-lg text-sm transition-colors cursor-pointer"
                >
                  පාසල් ප්‍රශ්න පත්‍රය Submit කරන්න & ආදර්ශ පිළිතුරු බලන්න
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 3: FINAL SYLLABUS MCQ PAPER (ONLY section that renders wrong-questions review table) */}
        {activeTab === 'final' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="text-xl font-bold text-slate-900 mb-2">
              {GRADE_LABELS[normGrade]} — Syllabus MCQ Paper
            </h2>
            <p className="text-sm text-slate-600 mb-5">
              ඔබේ ශ්‍රේණියේ මුළු EduPub විෂය නිර්දේශයෙන්ම සැකසූ MCQ ප්‍රශ්න 10ට පිළිතුරු සපයා{' '}
              <strong>Final Syllabus Rank</strong> ලබාගන්න. Submit කළ පසු වැරදි ප්‍රශ්න හා
              නිවැරදි පිළිතුරු මෙහිදී පමණක් පරීක්ෂා කළ හැක.
            </p>

            {student.finalSubmitted ? (
              <div className="space-y-5">
                <div className="bg-emerald-50 border border-emerald-300 p-6 rounded-xl">
                  <h3 className="text-lg font-bold text-emerald-900">
                    ඔබේ Syllabus MCQ Paper ප්‍රතිඵල!
                  </h3>
                  <p className="text-base text-emerald-950 mt-2">
                    මුළු MCQ ලකුණු:{' '}
                    <strong className="font-mono-num text-2xl">{student.finalMcqScore}</strong> / 100
                  </p>
                </div>

                {renderSyllabusWrongReview(
                  'Syllabus MCQ Paper — වැරදි වූ ප්‍රශ්න සහ නිවැරදි පිළිතුරු',
                  student.finalWrongReview,
                  {
                    label: `${GRADE_LABELS[normGrade]} Syllabus MCQ`,
                    score: student.finalMcqScore || 0,
                    totalQuestions: finalQuestions.length,
                    correctCount: Math.round((student.finalMcqScore || 0) / 10),
                    wrongCount: (student.finalWrongReview || []).length,
                  }
                )}
              </div>
            ) : !canAccessExamPapers ? (
              <div className="bg-amber-50 border border-amber-200 p-6 rounded-xl text-sm text-slate-800">
                <strong>තවම විවෘත වී නැත:</strong> මෙම Syllabus MCQ Paper විවෘත වීමට ගෙවීම්
                සක්‍රීය කර අවම වශයෙන් එක් විෂයයක MCQ ප්‍රශ්න 40ම සම්පූර්ණ කර තිබිය යුතුය.
                <div className="mt-2 font-mono-num">
                  දැනට අවසන් කළ විෂය MCQ: <strong>{student.paidCount || 0} / 40</strong>
                </div>
              </div>
            ) : (
              <form onSubmit={handleFinalSubmit} className="space-y-4">
                <div className="bg-slate-100 border border-slate-200 p-3.5 rounded-xl text-sm font-bold text-slate-900">
                  {GRADE_LABELS[normGrade]} සම්පූර්ණ විෂය නිර්දේශයෙන් සැකසූ MCQ ප්‍රශ්න 10 (මුළු ලකුණු 100)
                </div>

                {finalQuestions.map((m, idx) => (
                  <div key={idx} className="p-4 bg-slate-50 border border-slate-200 rounded-xl">
                    <div className="font-semibold text-sm text-slate-900 mb-2.5">{m.q}</div>
                    <div className="space-y-1.5">
                      {m.opts.map((o, oi) => (
                        <label
                          key={oi}
                          className="flex items-center gap-2 text-sm text-slate-700 cursor-pointer"
                        >
                          <input
                            type="radio"
                            name={`fmcq-${idx}`}
                            required
                            checked={finalAnswers[idx] === oi}
                            onChange={() =>
                              setFinalAnswers((prev) => ({ ...prev, [idx]: oi }))
                            }
                          />
                          <span>{o}</span>
                        </label>
                      ))}
                    </div>
                  </div>
                ))}

                <button
                  type="submit"
                  className="bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-6 py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
                >
                  Submit Syllabus MCQ Paper
                </button>
              </form>
            )}
          </div>
        )}

        {/* TAB 4: TEACHERS DIRECTORY */}
        {activeTab === 'teachers' && (
          <div className="space-y-5">
            {renderWeakRecommendations()}

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="text-xl font-bold text-slate-900 mb-1">
                ශ්‍රී ලංකාවේ ගුරුවරුන්ගේ නාමාවලිය (All Sri Lanka Teachers)
              </h2>
              <p className="text-sm text-slate-500 mb-5">
                දිවයින පුරා සිටින දක්ෂතම ගුරුවරුන් විෂය සහ දිස්ත්‍රික්කය අනුව සොයා ගන්න.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    විෂය අනුව පෙරන්න (Filter by Subject)
                  </label>
                  <select
                    value={filterSubj}
                    onChange={(e) => setFilterSubj(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="all">සියලුම විෂයන් (All Subjects)</option>
                    <option value="Buddhism">බුද්ධ ධර්මය (Buddhism)</option>
                    <option value="Sinhala">සිංහල (Sinhala)</option>
                    <option value="Mathematics">ගණිතය (Mathematics)</option>
                    <option value="Environment">පරිසරය (Environment)</option>
                    <option value="Science">විද්‍යාව (Science)</option>
                    <option value="English">ඉංග්‍රීසි (English)</option>
                    <option value="History">ඉතිහාසය (History)</option>
                    <option value="Geography">භූගෝල විද්‍යාව (Geography)</option>
                    <option value="Civics">පුරවැසි අධ්‍යාපනය (Civics)</option>
                    <option value="ICT">ICT</option>
                    <option value="Health">සෞඛ්‍යය (Health)</option>
                    <option value="Commerce">වාණිජ (Commerce)</option>
                    <option value="General">සාමාන්‍ය දැනීම (General)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1.5">
                    දිස්ත්‍රික්කය (District)
                  </label>
                  <select
                    value={filterDist}
                    onChange={(e) => setFilterDist(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="all">සියලුම දිස්ත්‍රික්ක (All Sri Lanka)</option>
                    {[
                      'Colombo',
                      'Gampaha',
                      'Kandy',
                      'Galle',
                      'Matara',
                      'Kurunegala',
                      'Kalutara',
                      'Ratnapura',
                      'Anuradhapura',
                      'Jaffna',
                      'Badulla',
                    ].map((d) => (
                      <option key={d} value={d}>
                        {d}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {filteredTeachers.length === 0 ? (
                <p className="text-sm text-slate-600">
                  තෝරාගත් දිස්ත්‍රික්කයේ/විෂයේ ගුරුවරුන් හමු නොවීය.
                </p>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {filteredTeachers.map((t) => (
                    <div
                      key={t.id}
                      className="border border-slate-200 hover:border-amber-400 rounded-xl p-5 bg-white flex flex-col justify-between gap-3 transition-colors"
                    >
                      <div>
                        <div className="flex items-center justify-between text-xs text-slate-500 mb-2">
                          <span className="font-semibold text-slate-800">{t.subject}</span>
                          <span className="inline-flex items-center gap-1 font-mono-num font-semibold text-amber-700">
                            <Star className="w-3.5 h-3.5 fill-amber-400 text-amber-500" />
                            {t.isBest ? `Best · ${t.rating}` : t.rating}
                          </span>
                        </div>
                        <h4 className="text-base font-bold text-slate-900 mb-1">{t.name}</h4>
                        <p className="text-xs text-slate-600 mb-1.5">
                          {t.district} ({t.province || 'Sri Lanka'})
                        </p>
                        <p className="text-xs text-slate-700 leading-relaxed">{t.qual}</p>
                      </div>
                      <div className="border-t border-slate-100 pt-2.5 text-xs font-semibold text-slate-900">
                        {t.contact}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 5: RANKS */}
        {activeTab === 'ranks' && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {[
              {
                title: '1. Free 10 GK Rank',
                color: 'text-amber-700',
                list: rankFree,
                getVal: (s: Student) => s.freeScore || 0,
              },
              {
                title: '2. Paid Subject MCQ Rank',
                color: 'text-emerald-700',
                list: rankPaid,
                getVal: (s: Student) => s.paidScore || 0,
              },
              {
                title: '3. Full Syllabus MCQ Rank',
                color: 'text-slate-900',
                list: rankFinal,
                getVal: (s: Student) => s.finalMcqScore || 0,
              },
            ].map((board) => (
              <div key={board.title} className="bg-white border border-slate-200 rounded-xl p-5">
                <h3 className={`text-base font-bold mb-3 ${board.color}`}>{board.title}</h3>
                <div className="overflow-x-auto">
                  <table className="w-full text-sm border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                        <th className="py-2.5 px-2">Rank</th>
                        <th className="py-2.5 px-2">Student</th>
                        <th className="py-2.5 px-2 text-right">Marks</th>
                      </tr>
                    </thead>
                    <tbody>
                      {board.list.length === 0 ? (
                        <tr>
                          <td colSpan={3} className="py-4 px-2 text-slate-500 text-xs">
                            තවම සිසුන් ලියාපදිංචි වී නැත.
                          </td>
                        </tr>
                      ) : (
                        board.list.map((s, i) => (
                          <tr
                            key={s.refNo}
                            className={`border-b border-slate-100 ${
                              s.refNo === student.refNo ? 'bg-amber-50 font-bold' : ''
                            }`}
                          >
                            <td className="py-2.5 px-2 font-mono-num">#{i + 1}</td>
                            <td className="py-2.5 px-2">{s.fullName}</td>
                            <td className="py-2.5 px-2 text-right font-mono-num">
                              {board.getVal(s)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* TAB 6: PAYMENTS */}
        {activeTab === 'payment' && (
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-bold text-slate-900">මාසික ගාස්තු පැකේජ සහ ගෙවීම්</h2>
              <span
                className={`text-xs font-bold px-3 py-1.5 rounded-lg border ${
                  student.subscriptionStatus === 'approved'
                    ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                    : myPayments.some((p) => p.status === 'pending')
                    ? 'bg-amber-50 text-amber-800 border-amber-200'
                    : 'bg-slate-100 text-slate-700 border-slate-200'
                }`}
              >
                {student.subscriptionStatus === 'approved'
                  ? 'සක්‍රීයයි (Approved — සියලු විෂයන් විවෘතයි)'
                  : myPayments.some((p) => p.status === 'pending')
                  ? 'Admin අනුමැතිය බලාපොරොත්තුවෙන් (Pending)'
                  : 'නොමිලේ ගිණුම (Free 10)'}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div
                className={`border rounded-xl p-5 text-center ${
                  feeInfo.amount === 1000
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <h4 className="font-bold text-slate-800">1 - 5 ශ්‍රේණි</h4>
                <div className="text-2xl font-extrabold text-amber-700 font-mono-num mt-1">
                  රු. 1,000 / මාසය
                </div>
              </div>
              <div
                className={`border rounded-xl p-5 text-center ${
                  feeInfo.amount === 1500
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <h4 className="font-bold text-slate-900">6 - 9 ශ්‍රේණි</h4>
                <div className="text-2xl font-extrabold text-amber-700 font-mono-num mt-1">
                  රු. 1,500 / මාසය
                </div>
              </div>
              <div
                className={`border rounded-xl p-5 text-center ${
                  feeInfo.amount === 2000
                    ? 'border-amber-500 bg-amber-50/70'
                    : 'border-slate-200 bg-white'
                }`}
              >
                <h4 className="font-bold text-slate-800">10 - 11 ශ්‍රේණි (O/L)</h4>
                <div className="text-2xl font-extrabold text-amber-700 font-mono-num mt-1">
                  රු. 2,000 / මාසය
                </div>
              </div>
            </div>

            <div className="bg-slate-50 border border-slate-200 rounded-xl p-5">
              <h4 className="font-bold text-slate-900 mb-3">
                NAVITHYA NANASALA - බැංකු ගිණුම් විස්තර
              </h4>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-sm">
                <div>
                  <span className="text-xs text-slate-500 block">Account Number</span>
                  <strong className="font-mono-num">169-2-001-5-0082693</strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Account Branch</span>
                  <strong>Galle Main Street (169)</strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500 block">Account Status</span>
                  <strong className="text-emerald-700">Active</strong>
                </div>
              </div>
            </div>

            <form onSubmit={handlePaymentSubmit} className="space-y-4">
              <h4 className="font-bold text-slate-900">
                Payment Slip Upload කරන්න (Submit කළ පසු 0719929453 WhatsApp වෙත යොමු කෙරේ)
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    පැකේජය
                  </label>
                  <select
                    required
                    value={payPkg}
                    onChange={(e) => setPayPkg(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm bg-white"
                  >
                    <option value="0 - 5 වසර (Rs. 1,000)">1 - 5 ශ්‍රේණි (රු. 1,000)</option>
                    <option value="6 - 9 වසර (Rs. 1,500)">6 - 9 ශ්‍රේණි (රු. 1,500)</option>
                    <option value="10 - 11 වසර (Rs. 2,000)">10 - 11 ශ්‍රේණි (රු. 2,000)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Reference / Note
                  </label>
                  <input
                    type="text"
                    required
                    placeholder="Bank / Online Ref"
                    value={payNote}
                    onChange={(e) => setPayNote(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-300 rounded-lg text-sm"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                    Slip Image
                  </label>
                  <input
                    ref={payFileInputRef}
                    type="file"
                    accept="image/*"
                    required
                    onChange={(e) => setPayFile(e.target.files?.[0] || null)}
                    className="w-full px-3 py-1.5 border border-slate-300 rounded-lg text-sm bg-white"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 bg-emerald-600 hover:bg-emerald-700 text-white font-bold px-5 py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
              >
                <Send className="w-4 h-4" />
                Submit Payment & Send WhatsApp (0719929453)
              </button>
            </form>

            <div className="overflow-x-auto pt-2">
              <table className="w-full text-sm border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-left text-xs text-slate-600">
                    <th className="py-2.5 px-3">දිනය</th>
                    <th className="py-2.5 px-3">පැකේජය</th>
                    <th className="py-2.5 px-3">Reference</th>
                    <th className="py-2.5 px-3">Slip</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {myPayments.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-4 px-3 text-slate-500">
                        තවම ගෙවීම් නැත.
                      </td>
                    </tr>
                  ) : (
                    myPayments.map((p) => (
                      <tr key={p.id} className="border-b border-slate-100">
                        <td className="py-2.5 px-3 font-mono-num">{p.date}</td>
                        <td className="py-2.5 px-3">{p.pkg}</td>
                        <td className="py-2.5 px-3">{p.note}</td>
                        <td className="py-2.5 px-3">
                          <img
                            src={p.slipImg}
                            alt="Payment Slip"
                            onClick={() => onOpenImage(p.slipImg)}
                            className="w-16 h-11 object-cover rounded border border-slate-300 cursor-pointer"
                          />
                        </td>
                        <td className="py-2.5 px-3 text-xs font-bold">
                          {p.status === 'approved' ? (
                            <span className="text-emerald-700">Approved</span>
                          ) : p.status === 'rejected' ? (
                            <span className="text-red-600">Rejected</span>
                          ) : (
                            <span className="text-amber-700">Pending</span>
                          )}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* TAB 7: GOOGLE CHAT */}
        {activeTab === 'chat' && (
          <div className="space-y-4">
            <GoogleChatPanel {...chatSession} />
          </div>
        )}
      </div>
    </div>
  );
};
