import React, { useCallback, useEffect, useState } from 'react';
import { User } from 'firebase/auth';
import {
  ArrowLeft,
  Award,
  BookOpen,
  GraduationCap,
  Lock,
  LogIn,
  MessageSquare,
  UserPlus,
  X,
} from 'lucide-react';
import { AdminWorkspace } from './components/AdminWorkspace';
import { ExplainerVideo } from './components/ExplainerVideo';
import { FloatingSupport } from './components/FloatingSupport';
import { GoogleChatPanel, GoogleChatSessionProps } from './components/GoogleChatPanel';
import { GoogleSignInButton } from './components/GoogleSignInButton';
import { NanasalaLogo } from './components/Logo';
import { RegistrationForm } from './components/RegistrationForm';
import { StudentWorkspace } from './components/StudentWorkspace';
import { DEFAULT_TEACHERS, buildQuestionBank } from './data/curriculum';
import {
  clearAccessToken,
  googleSignIn,
  googleSignOut,
  initAuth,
  isGoogleAdminUser,
} from './services/firebaseClient';
import {
  STORAGE_KEYS,
  ensureSeedData,
  fbDelete,
  fbSave,
  fbSyncPull,
  getDB,
  reconcileStudentApprovals,
  setDB,
  sortPaymentsNewestFirst,
  subscribeToCloudSync,
} from './services/storage';
import { PaymentRecord, QuestionItem, Student, Teacher } from './types';

type PublicPage = 'landing' | 'register' | 'login' | 'chat';

interface ToastState {
  msg: string;
  type: 'error' | 'success';
}

export default function App() {
  const [students, setStudents] = useState<Student[]>(() => {
    ensureSeedData();
    return getDB<Student[]>(STORAGE_KEYS.students, []);
  });
  const [payments, setPayments] = useState<PaymentRecord[]>(() =>
    getDB<PaymentRecord[]>(STORAGE_KEYS.payments, [])
  );
  const [teachers, setTeachers] = useState<Teacher[]>(() =>
    getDB<Teacher[]>(STORAGE_KEYS.teachers, DEFAULT_TEACHERS)
  );
  const [questions] = useState<QuestionItem[]>(() => buildQuestionBank());

  const [sessionRole, setSessionRole] = useState<'admin' | 'student' | null>(() => {
    const saved = localStorage.getItem(STORAGE_KEYS.role);
    return saved === 'admin' || saved === 'student' ? saved : null;
  });
  const [currentRef, setCurrentRef] = useState<string | null>(() =>
    localStorage.getItem(STORAGE_KEYS.ref)
  );
  const [publicPage, setPublicPage] = useState<PublicPage>('landing');
  const [syncStatus, setSyncStatus] = useState<'syncing' | 'synced' | 'local'>('local');

  // Firebase Auth & in-memory Google Chat OAuth state
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [chatToken, setChatToken] = useState<string | null>(null);
  const [isCheckingAuth, setIsCheckingAuth] = useState(true);
  const [needsAuth, setNeedsAuth] = useState(true);
  const [isLoggingIn, setIsLoggingIn] = useState(false);
  const [authNotice, setAuthNotice] = useState<string | null>(null);

  // Login form state
  const [loginUsername, setLoginUsername] = useState('');
  const [loginPassword, setLoginPassword] = useState('');

  // Modal & Toast state
  const [modalContent, setModalContent] = useState<React.ReactNode | null>(null);
  const [toast, setToast] = useState<ToastState | null>(null);

  const notify = useCallback((msg: string, type: 'error' | 'success' = 'success') => {
    setToast({ msg, type });
    window.setTimeout(() => {
      setToast((curr) => (curr?.msg === msg ? null : curr));
    }, 4000);
  }, []);

  useEffect(() => {
    const unsubscribe = initAuth(
      (signedInUser, accessToken) => {
        setFirebaseUser(signedInUser);
        setChatToken(accessToken);
        setNeedsAuth(false);
        setIsCheckingAuth(false);
      },
      (signedInUser) => {
        setFirebaseUser(signedInUser);
        setChatToken(null);
        setNeedsAuth(true);
        setIsCheckingAuth(false);
      }
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    let unsubCloud = () => {};

    if (firebaseUser && firebaseUser.emailVerified) {
      setSyncStatus('syncing');
      void fbSyncPull().then((status) => {
        setSyncStatus(status);
        const syncedPays = sortPaymentsNewestFirst(
          getDB<PaymentRecord[]>(STORAGE_KEYS.payments, [])
        );
        const syncedStus = reconcileStudentApprovals(
          getDB<Student[]>(STORAGE_KEYS.students, []),
          syncedPays
        );
        setPayments(syncedPays);
        setStudents(syncedStus);
      });

      unsubCloud = subscribeToCloudSync((cloudStudents, cloudPayments) => {
        setSyncStatus('synced');
        setStudents(cloudStudents);
        setPayments(cloudPayments);
      });
    } else {
      setSyncStatus('local');
    }

    const handleStorageChange = (ev: StorageEvent) => {
      if (
        ev.key === STORAGE_KEYS.students ||
        ev.key === STORAGE_KEYS.payments ||
        ev.key === STORAGE_KEYS.teachers
      ) {
        const latestPays = sortPaymentsNewestFirst(
          getDB<PaymentRecord[]>(STORAGE_KEYS.payments, [])
        );
        const latestStus = reconcileStudentApprovals(
          getDB<Student[]>(STORAGE_KEYS.students, []),
          latestPays
        );
        setPayments(latestPays);
        setStudents(latestStus);
        setTeachers(getDB<Teacher[]>(STORAGE_KEYS.teachers, DEFAULT_TEACHERS));
      }
    };

    window.addEventListener('storage', handleStorageChange);
    return () => {
      unsubCloud();
      window.removeEventListener('storage', handleStorageChange);
    };
  }, [firebaseUser?.uid, firebaseUser?.emailVerified]);

  const handleGoogleSignIn = useCallback(async () => {
    setIsLoggingIn(true);
    setAuthNotice(null);
    try {
      const result = await googleSignIn();
      if (result) {
        setFirebaseUser(result.user);
        setChatToken(result.accessToken);
        setNeedsAuth(false);
        if (isGoogleAdminUser(result.user) && !sessionRole) {
          setSessionRole('admin');
          localStorage.setItem(STORAGE_KEYS.role, 'admin');
        }
        notify(`Google connected: ${result.user.email || result.user.uid}`, 'success');
      }
    } catch {
      setAuthNotice('Sign-in was cancelled or blocked. Please allow pop-ups and try again.');
    } finally {
      setIsLoggingIn(false);
    }
  }, [sessionRole, notify]);

  const handleGoogleSignOut = useCallback(async () => {
    await googleSignOut();
    setChatToken(null);
    setNeedsAuth(true);
  }, []);

  const handleAuthExpired = useCallback(() => {
    clearAccessToken();
    setChatToken(null);
    setNeedsAuth(true);
    setAuthNotice('Google authorization expired. Please sign in again.');
  }, []);

  const chatSession: GoogleChatSessionProps = {
    user: firebaseUser,
    token: chatToken,
    isCheckingAuth,
    needsAuth,
    isLoggingIn,
    authNotice,
    onSignIn: handleGoogleSignIn,
    onSignOut: handleGoogleSignOut,
    onAuthExpired: handleAuthExpired,
  };

  const currentStudent =
    sessionRole === 'student' && currentRef
      ? students.find((s) => s.refNo === currentRef) || null
      : null;

  const handleSaveStudent = (updated: Student) => {
    setStudents((prev) => {
      const next = prev.map((s) => (s.refNo === updated.refNo ? updated : s));
      setDB(STORAGE_KEYS.students, next);
      return next;
    });
    void fbSave('students', updated.refNo, updated);
  };

  const handleRegisterSuccess = (newStudent: Student) => {
    setStudents((prev) => {
      const next = [...prev, newStudent];
      setDB(STORAGE_KEYS.students, next);
      return next;
    });
    void fbSave('students', newStudent.refNo, newStudent);

    setSessionRole('student');
    setCurrentRef(newStudent.refNo);
    localStorage.setItem(STORAGE_KEYS.role, 'student');
    localStorage.setItem(STORAGE_KEYS.ref, newStudent.refNo);
    notify(`ලියාපදිංචිය සාර්ථකයි! ඔබේ Ref No: ${newStudent.refNo}`, 'success');
  };

  const handleUnifiedLogin = (e: React.FormEvent) => {
    e.preventDefault();
    const u = loginUsername.trim();
    const p = loginPassword;
    if (u === 'admin' && p === 'admin') {
      setSessionRole('admin');
      localStorage.setItem(STORAGE_KEYS.role, 'admin');
      setLoginUsername('');
      setLoginPassword('');
      return;
    }

    const stu = students.find(
      (s) => (s.contact.toLowerCase() === u.toLowerCase() || s.refNo === u) && s.password === p
    );
    if (!stu) {
      notify('වැරදි Login තොරතුරු!', 'error');
      return;
    }

    setSessionRole('student');
    setCurrentRef(stu.refNo);
    localStorage.setItem(STORAGE_KEYS.role, 'student');
    localStorage.setItem(STORAGE_KEYS.ref, stu.refNo);
    setLoginUsername('');
    setLoginPassword('');
  };

  const handleLogout = () => {
    setSessionRole(null);
    setCurrentRef(null);
    localStorage.removeItem(STORAGE_KEYS.role);
    localStorage.removeItem(STORAGE_KEYS.ref);
    setPublicPage('landing');
  };

  const handleAddPayment = (payObj: PaymentRecord) => {
    setPayments((prev) => {
      const next = [payObj, ...prev];
      setDB(STORAGE_KEYS.payments, next);
      return next;
    });
    void fbSave('payments', payObj.id, payObj);
  };

  const handleApprovePayment = (payId: string, status: 'approved' | 'rejected') => {
    const currentPayments =
      payments.length > 0 ? payments : getDB<PaymentRecord[]>(STORAGE_KEYS.payments, []);
    const targetPay = currentPayments.find((p) => String(p.id) === String(payId));
    if (!targetPay) return;

    const updatedPay: PaymentRecord = { ...targetPay, status };
    const nextPayments = sortPaymentsNewestFirst(
      currentPayments.map((p) => (String(p.id) === String(payId) ? updatedPay : p))
    );
    setPayments(nextPayments);
    setDB(STORAGE_KEYS.payments, nextPayments);
    void fbSave('payments', updatedPay.id, updatedPay);

    const targetRef = String(targetPay.studentRef).trim();
    const currentStudents =
      students.length > 0 ? students : getDB<Student[]>(STORAGE_KEYS.students, []);
    const targetStudent = currentStudents.find((s) => String(s.refNo).trim() === targetRef);

    if (targetStudent) {
      const updatedStudent: Student = {
        ...targetStudent,
        subscriptionStatus: status === 'approved' ? 'approved' : 'none',
      };
      const nextStudents = currentStudents.map((s) =>
        String(s.refNo).trim() === targetRef ? updatedStudent : s
      );
      setStudents(nextStudents);
      setDB(STORAGE_KEYS.students, nextStudents);
      void fbSave('students', updatedStudent.refNo, updatedStudent);
    }

    notify(
      status === 'approved'
        ? `Payment Approved! (${targetPay.studentName} Active කරන ලදී)`
        : 'Payment Rejected.',
      'success'
    );
  };

  const handleDeleteStudent = (refNo: string) => {
    setStudents((prev) => {
      const next = prev.filter((s) => s.refNo !== refNo);
      setDB(STORAGE_KEYS.students, next);
      return next;
    });
    void fbDelete('students', refNo);

    setPayments((prev) => {
      prev.filter((p) => p.studentRef === refNo).forEach((p) => void fbDelete('payments', p.id));
      const next = prev.filter((p) => p.studentRef !== refNo);
      setDB(STORAGE_KEYS.payments, next);
      return next;
    });
    notify(`Ref No: ${refNo} සිසුවා Delete කරන ලදී.`, 'success');
  };

  const handleAddTeacher = (teacher: Teacher) => {
    setTeachers((prev) => {
      const next = [teacher, ...prev];
      setDB(STORAGE_KEYS.teachers, next);
      return next;
    });
    void fbSave('teachers', teacher.id, teacher);
    notify('නව ගුරුවරයා සාර්ථකව එක් කරන ලදී!', 'success');
  };

  const openImageModal = (src: string) => {
    setModalContent(
      <div>
        <h3 className="text-base font-bold text-slate-900 mb-3">Payment Slip</h3>
        <img
          src={src}
          alt="Payment slip full view"
          className="w-full rounded-lg border border-slate-200"
        />
      </div>
    );
  };

  return (
    <div className="min-h-screen flex flex-col">
      {sessionRole === 'admin' ? (
        <AdminWorkspace
          syncStatus={syncStatus}
          students={students}
          payments={payments}
          chatSession={chatSession}
          onApprovePayment={handleApprovePayment}
          onDeleteStudent={handleDeleteStudent}
          onAddTeacher={handleAddTeacher}
          onOpenImage={openImageModal}
          onLogout={handleLogout}
        />
      ) : sessionRole === 'student' && currentStudent ? (
        <StudentWorkspace
          student={currentStudent}
          allStudents={students}
          payments={payments}
          teachers={teachers}
          questions={questions}
          chatSession={chatSession}
          onSaveStudent={handleSaveStudent}
          onAddPayment={handleAddPayment}
          onLogout={handleLogout}
          onOpenImage={openImageModal}
          onOpenModal={setModalContent}
          onNotify={notify}
        />
      ) : (
        /* PUBLIC SHELL */
        <div className="min-h-screen flex flex-col">
          <header className="fixed top-0 left-0 right-0 z-40 px-4 sm:px-7 py-3 flex items-center justify-between gap-4 bg-slate-900/95 backdrop-blur-md text-white border-b border-white/10">
            <button
              type="button"
              onClick={() => setPublicPage('landing')}
              className="flex items-center gap-3 text-left cursor-pointer shrink-0"
            >
              <NanasalaLogo className="w-10 h-10" />
              <span className="font-display font-bold text-base sm:text-lg tracking-tight whitespace-nowrap">
                NAVITHYA NANASALA · නවිත්‍යා නැනසල
              </span>
            </button>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setPublicPage('chat')}
                className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs sm:text-sm font-semibold border transition-colors whitespace-nowrap cursor-pointer ${
                  publicPage === 'chat'
                    ? 'bg-emerald-500 border-emerald-400 text-slate-950'
                    : 'border-white/25 text-white hover:bg-white/10'
                }`}
              >
                <MessageSquare className="w-3.5 h-3.5" />
                Google Chat
              </button>
              <button
                type="button"
                onClick={() => setPublicPage('login')}
                className="px-4 py-2 rounded-lg text-xs sm:text-sm font-semibold border border-white/30 text-white hover:bg-white/10 transition-colors whitespace-nowrap cursor-pointer"
              >
                Login
              </button>
              <button
                type="button"
                onClick={() => setPublicPage('register')}
                className="px-4 py-2 rounded-lg text-xs sm:text-sm font-bold bg-amber-500 hover:bg-amber-400 text-slate-950 transition-colors whitespace-nowrap cursor-pointer"
              >
                Register
              </button>
            </div>
          </header>

          {publicPage === 'landing' && (
            <>
              <section className="flex-1 pt-28 pb-16 px-4 sm:px-6 bg-gradient-to-br from-slate-950 via-slate-900 to-indigo-950 text-white relative overflow-hidden flex flex-col items-center text-center">
                <div className="max-w-4xl relative z-10">
                  <p className="text-xs sm:text-sm font-semibold text-amber-300 mb-3 tracking-wide">
                    NAVITHYA NANASALA · Galle rd, Galle · 1 සිට 11 ශ්‍රේණිය දක්වා EduPub විෂය නිර්දේශ MCQ පන්ති කාමරය
                  </p>
                  <h2
                    className="font-display font-extrabold text-3xl sm:text-5xl leading-tight mb-4"
                    style={{ textWrap: 'balance' }}
                  >
                    ඔබේ දැනුම මැන බලා{' '}
                    <span className="text-amber-400">ජයග්‍රාහී Rank එකට</span> පිවිසෙන්න!
                  </h2>
                  <p className="text-slate-300 text-sm sm:text-base max-w-2xl mx-auto mb-7 leading-relaxed">
                    නවිත්‍යා නැනසල සමඟ ලියාපදිංචි වූ සැණින් ඔබේ ශ්‍රේණියට අදාළ පාසල් පෙළපොත්
                    (edupub.gov.lk) විෂය නිර්දේශයෙන් පමණක් නොමිලේ ප්‍රශ්න 10ක් ලබාගන්න. සෑම
                    විෂයකම අලුත් ප්‍රශ්න සම්පූර්ණ කර 95% දක්ෂතාවයෙන් ඊළඟ ශ්‍රේණිය විවෘත කරගන්න!
                  </p>

                  <div className="flex flex-wrap justify-center gap-4 mb-10">
                    <button
                      type="button"
                      onClick={() => setPublicPage('register')}
                      className="inline-flex items-center gap-2 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold px-7 py-3.5 rounded-xl text-sm sm:text-base shadow-lg shadow-amber-500/25 transition-transform hover:-translate-y-0.5 cursor-pointer"
                    >
                      <UserPlus className="w-4 h-4" />
                      දැන්ම ලියාපදිංචි වන්න (Register)
                    </button>
                    <button
                      type="button"
                      onClick={() => setPublicPage('login')}
                      className="inline-flex items-center gap-2 bg-white/10 hover:bg-white/20 border border-white/25 text-white font-semibold px-7 py-3.5 rounded-xl text-sm sm:text-base transition-transform hover:-translate-y-0.5 cursor-pointer"
                    >
                      <LogIn className="w-4 h-4" />
                      පද්ධතියට පිවිසෙන්න (Login)
                    </button>
                  </div>
                </div>

                <ExplainerVideo />

                <div className="grid grid-cols-1 md:grid-cols-3 gap-5 max-w-5xl w-full z-10 text-left">
                  <div className="bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl p-6 hover:border-amber-400/60 transition-colors">
                    <BookOpen className="w-7 h-7 text-amber-400 mb-3" />
                    <h4 className="text-base font-bold text-amber-300 mb-1.5">
                      1–11 EduPub පාඩම් හා ක්ෂණික MCQ
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      සෑම ශ්‍රේණියකටම අදාළ අධ්‍යාපන ප්‍රකාශන දෙපාර්තමේන්තු පෙළපොත් අනුව විනාඩි 10
                      කියවීම හා එවෙලේම නිවැරදි බව පෙන්වන MCQ පරීක්ෂණ.
                    </p>
                  </div>

                  <div className="bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl p-6 hover:border-amber-400/60 transition-colors">
                    <Award className="w-7 h-7 text-amber-400 mb-3" />
                    <h4 className="text-base font-bold text-amber-300 mb-1.5">
                      පාසල් ප්‍රශ්න පත්‍ර හා Syllabus Ranks
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      MCQ ප්‍රශ්න අවසන් කළ පසු ව්‍යුහගත හා රචනා පාසල් ප්‍රශ්න පත්‍රයක් සම්පූර්ණ
                      කිරීමේ හැකියාව සහ ජයග්‍රාහී ශ්‍රේණිගත කිරීම් 3ක්.
                    </p>
                  </div>

                  <div className="bg-white/8 backdrop-blur-md border border-white/15 rounded-2xl p-6 hover:border-amber-400/60 transition-colors">
                    <GraduationCap className="w-7 h-7 text-amber-400 mb-3" />
                    <h4 className="text-base font-bold text-amber-300 mb-1.5">
                      ලංකාවේ හොඳම ගුරුවරු
                    </h4>
                    <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">
                      ඔබ යම් විෂයකට දුර්වල නම් ශ්‍රී ලංකාවේ දක්ෂතම ගුරුවරයා තෝරා එම විස්තර ලබා
                      දේ.
                    </p>
                  </div>
                </div>
              </section>

              <footer className="bg-slate-950 text-slate-300 text-center py-6 px-4 border-t border-white/10 text-xs sm:text-sm leading-relaxed">
                <strong className="text-white">NAVITHYA NANASALA | නවිත්‍යා නැනසල</strong>
                <br />
                Galle rd, Galle (ගාළු පාර, ගාල්ල) &nbsp;·&nbsp; Tel / WhatsApp:{' '}
                <strong className="text-amber-300">0719929453</strong>
              </footer>
            </>
          )}

          {publicPage === 'register' && (
            <RegistrationForm
              existingStudents={students}
              onBack={() => setPublicPage('landing')}
              onRegisterSuccess={handleRegisterSuccess}
              onNotify={notify}
            />
          )}

          {publicPage === 'login' && (
            <section className="flex-1 pt-28 pb-16 px-4 bg-slate-100">
              <div className="max-w-md mx-auto bg-white border border-slate-200 rounded-2xl p-6 shadow-sm">
                <button
                  type="button"
                  onClick={() => setPublicPage('landing')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 text-xs font-semibold text-slate-700 hover:bg-slate-50 mb-4 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  මුල් පිටුවට
                </button>

                <h2 className="text-xl font-bold text-slate-900 mb-4 flex items-center gap-2">
                  <Lock className="w-5 h-5 text-amber-600" />
                  පද්ධතියට පිවිසෙන්න (Login)
                </h2>

                <form onSubmit={handleUnifiedLogin} className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Contact / Email / Ref No
                    </label>
                    <input
                      type="text"
                      required
                      placeholder="Phone, Email or Ref No"
                      value={loginUsername}
                      onChange={(e) => setLoginUsername(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                      Password
                    </label>
                    <input
                      type="password"
                      required
                      placeholder="Enter password"
                      value={loginPassword}
                      onChange={(e) => setLoginPassword(e.target.value)}
                      className="w-full px-3 py-2.5 border border-slate-300 rounded-lg text-sm"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full bg-amber-500 hover:bg-amber-600 text-slate-950 font-bold py-2.5 rounded-lg text-sm transition-colors cursor-pointer"
                  >
                    Login
                  </button>
                </form>

                <div className="my-4 flex items-center gap-3">
                  <div className="h-px flex-1 bg-slate-200" />
                  <span className="text-xs text-slate-400">OR</span>
                  <div className="h-px flex-1 bg-slate-200" />
                </div>

                <div className="flex flex-col items-center gap-2">
                  <GoogleSignInButton
                    onClick={() => void handleGoogleSignIn()}
                    disabled={isLoggingIn}
                  />
                  <span className="text-[11px] text-slate-500 text-center">
                    Google Cloud Sync &amp; Google Chat Workspace සඳහා
                  </span>
                </div>

                <p className="mt-4 text-xs sm:text-sm text-center text-slate-600">
                  ගිණුමක් නැද්ද?{' '}
                  <button
                    type="button"
                    onClick={() => setPublicPage('register')}
                    className="text-amber-700 font-bold hover:underline cursor-pointer"
                  >
                    ලියාපදිංචි වන්න
                  </button>
                </p>
              </div>
            </section>
          )}

          {publicPage === 'chat' && (
            <section className="flex-1 pt-28 pb-16 px-4 bg-slate-100">
              <div className="max-w-5xl mx-auto space-y-4">
                <button
                  type="button"
                  onClick={() => setPublicPage('landing')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  මුල් පිටුවට
                </button>
                <GoogleChatPanel {...chatSession} />
              </div>
            </section>
          )}
        </div>
      )}

      <FloatingSupport />

      {/* Info Modal */}
      {modalContent && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/75 flex items-center justify-center p-4"
          onClick={() => setModalContent(null)}
        >
          <div
            className="bg-white rounded-2xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto relative shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setModalContent(null)}
              aria-label="Close modal"
              className="absolute top-3.5 right-3.5 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 flex items-center justify-center text-slate-700 cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
            {modalContent}
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toast && (
        <div
          role="status"
          className={`fixed top-20 right-5 z-50 px-4 py-3 rounded-xl shadow-lg text-sm font-semibold flex items-center gap-2.5 border ${
            toast.type === 'error'
              ? 'bg-red-50 text-red-900 border-red-300'
              : 'bg-emerald-50 text-emerald-900 border-emerald-300'
          }`}
        >
          <span>{toast.msg}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            className="opacity-60 hover:opacity-100 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </div>
  );
}
