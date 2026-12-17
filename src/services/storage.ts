import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  limit,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { PaymentRecord, Student, Teacher } from '../types';
import { DEFAULT_TEACHERS } from '../data/curriculum';
import {
  OperationType,
  auth,
  db,
  handleFirestoreError,
  isGoogleAdminUser,
} from './firebaseClient';

export const STORAGE_KEYS = {
  students: 'navithya_v4_students',
  payments: 'navithya_v4_payments',
  teachers: 'navithya_v4_teachers',
  role: 'navithya_v4_role',
  ref: 'navithya_v4_ref',
} as const;

export function getDB<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export function setDB<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value));
}

function sanitizeForFirestore<T>(data: T): T {
  return JSON.parse(JSON.stringify(data)) as T;
}

function stripFirestoreMeta<T extends Record<string, unknown>>(data: T): T {
  const copy = { ...data };
  delete copy.createdAt;
  delete copy.updatedAt;
  return copy;
}

function getPaymentTimestamp(p: PaymentRecord): number {
  const match = String(p.id || '').match(/(\d{10,})/);
  return match ? parseInt(match[1], 10) : 0;
}

export function sortPaymentsNewestFirst(list: PaymentRecord[]): PaymentRecord[] {
  return [...list].sort((a, b) => getPaymentTimestamp(b) - getPaymentTimestamp(a));
}

export function reconcileStudentApprovals(
  students: Student[],
  payments: PaymentRecord[]
): Student[] {
  const orderedPays = sortPaymentsNewestFirst(payments);
  return students.map((stu) => {
    const ref = String(stu.refNo).trim();
    const stuPays = orderedPays.filter((p) => String(p.studentRef).trim() === ref);
    const latestResolved = stuPays.find(
      (p) => p.status === 'approved' || p.status === 'rejected'
    );
    if (latestResolved?.status === 'approved' && stu.subscriptionStatus !== 'approved') {
      return { ...stu, subscriptionStatus: 'approved' };
    }
    return stu;
  });
}

export function ensureSeedData(): void {
  localStorage.removeItem('navithya_v4_questions');
  localStorage.removeItem('navithya_v5_questions');
  localStorage.removeItem('navithya_v6_questions');
  if (!localStorage.getItem(STORAGE_KEYS.teachers)) {
    setDB<Teacher[]>(STORAGE_KEYS.teachers, DEFAULT_TEACHERS);
  }
  if (!localStorage.getItem(STORAGE_KEYS.students)) {
    setDB<Student[]>(STORAGE_KEYS.students, []);
  }
  if (!localStorage.getItem(STORAGE_KEYS.payments)) {
    setDB<PaymentRecord[]>(STORAGE_KEYS.payments, []);
  }
}

function normalizeStudentPayload(stu: Student, ownerUid: string): Record<string, unknown> {
  const clean = sanitizeForFirestore(stu) as unknown as Record<string, unknown>;
  delete clean.createdAt;
  delete clean.updatedAt;
  clean.refNo = String(stu.refNo).slice(0, 64);
  clean.fullName = String(stu.fullName || 'Student').slice(0, 200);
  clean.dob = String(stu.dob || '2010-01-01').slice(0, 40);
  clean.gender = stu.gender === 'Female' ? 'Female' : 'Male';
  clean.nationality = String(stu.nationality || 'Sri Lankan').slice(0, 80);
  clean.contact = String(stu.contact || stu.refNo).slice(0, 150);
  clean.password = String(stu.password || 'student').slice(0, 128);
  clean.parentName = String(stu.parentName || 'Parent').slice(0, 200);
  clean.relationship = String(stu.relationship || 'Guardian').slice(0, 100);
  clean.parentContact = String(stu.parentContact || stu.contact || '0710000000').slice(0, 150);
  clean.emergency = String(stu.emergency || stu.parentContact || '0710000000').slice(0, 150);
  clean.school = String(stu.school || 'School').slice(0, 200);
  clean.grade = String(stu.grade || '6').slice(0, 16);
  clean.photo = String(stu.photo || '').slice(0, 500000);
  clean.signature = String(stu.signature || '').slice(0, 200000);
  clean.freeUsed = Math.max(0, Math.min(100, Number(stu.freeUsed || 0)));
  clean.freeScore = Math.max(0, Math.min(1000, Number(stu.freeScore || 0)));
  clean.paidCount = Math.max(0, Math.min(100000, Number(stu.paidCount || 0)));
  clean.paidScore = Math.max(0, Math.min(1000000, Number(stu.paidScore || 0)));
  clean.finalMcqScore = Math.max(0, Math.min(10000, Number(stu.finalMcqScore || 0)));
  clean.finalSubmitted = Boolean(stu.finalSubmitted);
  clean.seenIds = Array.isArray(stu.seenIds) ? stu.seenIds.slice(-2000).map(String) : [];
  if (Array.isArray(stu.seenTexts)) clean.seenTexts = stu.seenTexts.slice(-2000).map(String);
  if (Array.isArray(stu.completedSubjects)) clean.completedSubjects = stu.completedSubjects.slice(0, 50).map(String);
  if (Array.isArray(stu.unlockedGrades)) clean.unlockedGrades = stu.unlockedGrades.slice(0, 20).map(String);
  if (Array.isArray(stu.completedGrades)) clean.completedGrades = stu.completedGrades.slice(0, 20).map(String);
  clean.subscriptionStatus = stu.subscriptionStatus === 'approved' ? 'approved' : 'none';
  clean.lockedSubject = stu.lockedSubject ?? null;
  clean.lastStoppedSubject = String(stu.lastStoppedSubject ?? '').slice(0, 120);
  clean.subjectStats = stu.subjectStats && typeof stu.subjectStats === 'object' ? stu.subjectStats : {};
  clean.ownerUid = ownerUid;
  return clean;
}

function buildStudentRankFields(stu: Record<string, unknown>, ownerUid: string): Record<string, unknown> {
  return {
    refNo: stu.refNo,
    fullName: stu.fullName,
    grade: stu.grade,
    freeScore: stu.freeScore,
    paidScore: stu.paidScore,
    finalMcqScore: stu.finalMcqScore,
    ownerUid,
  };
}

async function saveStudentToFirestore(docId: string, stu: Student): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const studentRef = doc(db, 'students', docId);
  const rankRef = doc(db, 'studentRanks', docId);
  const path = `students/${docId}`;

  let snap;
  try {
    snap = await getDoc(studentRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const adminUser = isGoogleAdminUser(user);
  const existingData = snap.exists() ? (snap.data() as Record<string, unknown>) : null;
  const effectiveOwner = existingData?.ownerUid ? String(existingData.ownerUid) : user.uid;
  const payload = normalizeStudentPayload(stu, effectiveOwner);

  if (!snap.exists()) {
    const batch = writeBatch(db);
    batch.set(studentRef, {
      ...payload,
      subscriptionStatus: adminUser ? payload.subscriptionStatus : 'none',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    batch.set(rankRef, {
      ...buildStudentRankFields(payload, effectiveOwner),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    try {
      await batch.commit();
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  // Update existing student document adhering to Tiered Identity affectedKeys
  const batch = writeBatch(db);
  if (adminUser && effectiveOwner !== user.uid) {
    batch.update(studentRef, {
      subscriptionStatus: payload.subscriptionStatus,
      fullName: payload.fullName,
      grade: payload.grade,
      unlockedGrades: payload.unlockedGrades ?? [],
      nextSubjectReadyAt: payload.nextSubjectReadyAt ?? null,
      updatedAt: serverTimestamp(),
    });
  } else {
    const ownerUpdate: Record<string, unknown> = {
      freeUsed: payload.freeUsed,
      freeScore: payload.freeScore,
      paidCount: payload.paidCount,
      paidScore: payload.paidScore,
      finalMcqScore: payload.finalMcqScore,
      finalSubmitted: payload.finalSubmitted,
      seenIds: payload.seenIds,
      lockedSubject: payload.lockedSubject,
      lastStoppedSubject: payload.lastStoppedSubject,
      subjectStats: payload.subjectStats,
      grade: payload.grade,
      updatedAt: serverTimestamp(),
    };
    const optionalKeys = [
      'seenTexts',
      'completedSubjects',
      'unlockedGrades',
      'completedGrades',
      'gradeSubjectMastery',
      'currentQuizWrong',
      'lastQuizWrong',
      'lastQuizSummary',
      'finalWrongReview',
      'schoolPaperSubmitted',
      'schoolPaperScore',
      'schoolPaperAnswers',
      'lastCompletedSubjectKey',
      'schoolPapersBySubject',
      'nextSubjectReadyAt',
    ];
    for (const k of optionalKeys) {
      if (k in payload) {
        ownerUpdate[k] = payload[k];
      }
    }
    if (adminUser && existingData?.subscriptionStatus !== payload.subscriptionStatus) {
      ownerUpdate.subscriptionStatus = payload.subscriptionStatus;
    }
    batch.update(studentRef, ownerUpdate);
  }

  batch.update(rankRef, {
    fullName: payload.fullName,
    grade: payload.grade,
    freeScore: payload.freeScore,
    paidScore: payload.paidScore,
    finalMcqScore: payload.finalMcqScore,
    updatedAt: serverTimestamp(),
  });

  try {
    await batch.commit();
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function savePaymentToFirestore(docId: string, pay: PaymentRecord): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified) return false;

  const payRef = doc(db, 'payments', docId);
  const path = `payments/${docId}`;

  let snap;
  try {
    snap = await getDoc(payRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  const adminUser = isGoogleAdminUser(user);

  if (!snap.exists()) {
    // Ensure referenced student exists in Firestore first (Pillar 11 existence invariant)
    const stuDocRef = doc(db, 'students', String(pay.studentRef));
    try {
      const stuSnap = await getDoc(stuDocRef);
      if (!stuSnap.exists()) {
        const localStu = getDB<Student[]>(STORAGE_KEYS.students, []).find(
          (s) => String(s.refNo) === String(pay.studentRef)
        );
        if (localStu) {
          await saveStudentToFirestore(localStu.refNo, localStu);
        }
      }
    } catch (err) {
      handleFirestoreError(err, OperationType.GET, `students/${pay.studentRef}`);
    }

    const createPayload = {
      id: String(pay.id).slice(0, 128),
      studentRef: String(pay.studentRef).slice(0, 64),
      studentName: String(pay.studentName || 'Student').slice(0, 200),
      parentName: String(pay.parentName || '').slice(0, 200),
      pkg: String(pay.pkg || 'Grade').slice(0, 120),
      note: String(pay.note || '').slice(0, 1000),
      slipImg: String(pay.slipImg || '').slice(0, 500000),
      date: String(pay.date || new Date().toLocaleString()).slice(0, 80),
      status: 'pending',
      ownerUid: user.uid,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    };
    try {
      await setDoc(payRef, createPayload);
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  const existingData = snap.data() as Record<string, unknown>;
  try {
    if (adminUser) {
      await updateDoc(payRef, {
        status: pay.status,
        updatedAt: serverTimestamp(),
      });
    } else if (existingData.ownerUid === user.uid && existingData.status === 'pending') {
      await updateDoc(payRef, {
        note: String(pay.note || '').slice(0, 1000),
        slipImg: String(pay.slipImg || '').slice(0, 500000),
        updatedAt: serverTimestamp(),
      });
    }
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

async function saveTeacherToFirestore(docId: string, teacher: Teacher): Promise<boolean> {
  const user = auth.currentUser;
  if (!user || !user.emailVerified || !isGoogleAdminUser(user)) return false;

  const teacherRef = doc(db, 'teachers', docId);
  const path = `teachers/${docId}`;

  let snap;
  try {
    snap = await getDoc(teacherRef);
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, path);
  }

  if (!snap.exists()) {
    try {
      await setDoc(teacherRef, {
        id: String(teacher.id).slice(0, 128),
        name: String(teacher.name).slice(0, 200),
        subject: String(teacher.subject).slice(0, 64),
        district: String(teacher.district).slice(0, 100),
        province: String(teacher.province || 'Sri Lanka').slice(0, 100),
        qual: String(teacher.qual).slice(0, 200),
        contact: String(teacher.contact).slice(0, 150),
        rating: Math.max(1, Math.min(5, Number(teacher.rating || 4.8))),
        isBest: Boolean(teacher.isBest),
        ownerUid: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
      return true;
    } catch (err) {
      handleFirestoreError(err, OperationType.CREATE, path);
    }
  }

  try {
    await updateDoc(teacherRef, {
      name: String(teacher.name).slice(0, 200),
      subject: String(teacher.subject).slice(0, 64),
      district: String(teacher.district).slice(0, 100),
      province: String(teacher.province || 'Sri Lanka').slice(0, 100),
      qual: String(teacher.qual).slice(0, 200),
      contact: String(teacher.contact).slice(0, 150),
      rating: Math.max(1, Math.min(5, Number(teacher.rating || 4.8))),
      isBest: Boolean(teacher.isBest),
      updatedAt: serverTimestamp(),
    });
    return true;
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, path);
  }
}

export async function fbSave(colName: string, docId: string, data: object): Promise<boolean> {
  if (!db || !auth.currentUser || !auth.currentUser.emailVerified) {
    return false;
  }
  const cleanId = String(docId).trim();
  if (colName === 'students') {
    return saveStudentToFirestore(cleanId, data as Student);
  }
  if (colName === 'payments') {
    return savePaymentToFirestore(cleanId, data as PaymentRecord);
  }
  if (colName === 'teachers') {
    return saveTeacherToFirestore(cleanId, data as Teacher);
  }
  return false;
}

export async function fbDelete(colName: string, docId: string): Promise<void> {
  const user = auth.currentUser;
  if (!db || !user || !user.emailVerified || !isGoogleAdminUser(user)) return;

  const cleanId = String(docId).trim();
  const path = `${colName}/${cleanId}`;
  try {
    await deleteDoc(doc(db, colName, cleanId));
    if (colName === 'students') {
      await deleteDoc(doc(db, 'studentRanks', cleanId));
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function fbSyncPull(): Promise<'synced' | 'local'> {
  const user = auth.currentUser;
  if (!db || !user || !user.emailVerified) return 'local';

  const adminUser = isGoogleAdminUser(user);
  let nextStudents = getDB<Student[]>(STORAGE_KEYS.students, []);
  let nextPayments = getDB<PaymentRecord[]>(STORAGE_KEYS.payments, []);

  try {
    const stuQuery = adminUser
      ? query(collection(db, 'students'), limit(200))
      : query(collection(db, 'students'), where('ownerUid', '==', user.uid), limit(50));
    const payQuery = adminUser
      ? query(collection(db, 'payments'), limit(200))
      : query(collection(db, 'payments'), where('ownerUid', '==', user.uid), limit(50));

    const [stuSnap, paySnap] = await Promise.all([getDocs(stuQuery), getDocs(payQuery)]);

    if (!paySnap.empty) {
      const plist: PaymentRecord[] = [];
      paySnap.forEach((d) =>
        plist.push(stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as PaymentRecord)
      );
      nextPayments = sortPaymentsNewestFirst(plist);
      setDB(STORAGE_KEYS.payments, nextPayments);
    }

    if (!stuSnap.empty) {
      const list: Student[] = [];
      stuSnap.forEach((d) =>
        list.push(stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as Student)
      );
      nextStudents = list;
    }

    if (nextStudents.length > 0 && nextPayments.length > 0) {
      nextStudents = reconcileStudentApprovals(nextStudents, nextPayments);
      setDB(STORAGE_KEYS.students, nextStudents);
    }

    return 'synced';
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'students/payments');
  }
}

export function subscribeToCloudSync(
  onUpdate: (students: Student[], payments: PaymentRecord[]) => void
): () => void {
  const user = auth.currentUser;
  if (!db || !user || !user.emailVerified) return () => {};

  const adminUser = isGoogleAdminUser(user);

  const applyLatest = (studentsOverride?: Student[], paymentsOverride?: PaymentRecord[]) => {
    const rawStudents = studentsOverride ?? getDB<Student[]>(STORAGE_KEYS.students, []);
    const rawPayments = sortPaymentsNewestFirst(
      paymentsOverride ?? getDB<PaymentRecord[]>(STORAGE_KEYS.payments, [])
    );
    const reconciled = reconcileStudentApprovals(rawStudents, rawPayments);
    setDB(STORAGE_KEYS.payments, rawPayments);
    setDB(STORAGE_KEYS.students, reconciled);
    onUpdate(reconciled, rawPayments);
  };

  const stuQuery = adminUser
    ? query(collection(db, 'students'), limit(200))
    : query(collection(db, 'students'), where('ownerUid', '==', user.uid), limit(50));
  const payQuery = adminUser
    ? query(collection(db, 'payments'), limit(200))
    : query(collection(db, 'payments'), where('ownerUid', '==', user.uid), limit(50));

  const unsubStudents = onSnapshot(
    stuQuery,
    (snap) => {
      if (snap.empty) return;
      const list: Student[] = [];
      snap.forEach((d) =>
        list.push(stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as Student)
      );
      applyLatest(list, undefined);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'students');
    }
  );

  const unsubPayments = onSnapshot(
    payQuery,
    (snap) => {
      if (snap.empty) return;
      const plist: PaymentRecord[] = [];
      snap.forEach((d) =>
        plist.push(stripFirestoreMeta(d.data() as Record<string, unknown>) as unknown as PaymentRecord)
      );
      applyLatest(undefined, plist);
    },
    (error) => {
      handleFirestoreError(error, OperationType.LIST, 'payments');
    }
  );

  return () => {
    unsubStudents();
    unsubPayments();
  };
}

export function resizeImg(file: File, maxW = 450): Promise<string> {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (e) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const scale = Math.min(1, maxW / img.width);
        canvas.width = img.width * scale;
        canvas.height = img.height * scale;
        const ctx = canvas.getContext('2d');
        if (ctx) {
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        }
        resolve(canvas.toDataURL('image/jpeg', 0.72));
      };
      img.src = String(e.target?.result || '');
    };
    reader.readAsDataURL(file);
  });
}
