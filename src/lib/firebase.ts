import { initializeApp, getApps, getApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import {
  getFirestore,
  doc,
  collection,
  onSnapshot,
  setDoc,
  getDoc,
  getDocs,
  getDocFromServer,
  writeBatch,
  deleteDoc,
} from 'firebase/firestore';
import firebaseConfig from '../../firebase-applet-config.json';
import { SchoolSettings, Student, AttendanceStatus, HomeroomMonthlyReportData } from '../types';

export enum OperationType {
  CREATE = 'create',
  UPDATE = 'update',
  DELETE = 'delete',
  LIST = 'list',
  GET = 'get',
  WRITE = 'write',
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

// Safely initialize Firebase App, Auth & Firestore
let app;
let db: ReturnType<typeof getFirestore> | null = null;
let auth: ReturnType<typeof getAuth> | null = null;

try {
  if (firebaseConfig && firebaseConfig.apiKey && firebaseConfig.projectId) {
    app = !getApps().length ? initializeApp(firebaseConfig) : getApp();
    const dbId =
      firebaseConfig.firestoreDatabaseId && firebaseConfig.firestoreDatabaseId !== '(default)'
        ? firebaseConfig.firestoreDatabaseId
        : undefined;
    db = getFirestore(app, dbId);
    auth = getAuth(app);
  }
} catch (err) {
  console.warn('Firebase initialization skipped or failed:', err);
}

export { db, auth };

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
) {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth?.currentUser?.uid,
      email: auth?.currentUser?.email,
      emailVerified: auth?.currentUser?.emailVerified,
      isAnonymous: auth?.currentUser?.isAnonymous,
      tenantId: auth?.currentUser?.tenantId,
      providerInfo: auth?.currentUser?.providerData?.map((provider) => ({
        providerId: provider.providerId,
        email: provider.email,
      })) || [],
    },
    operationType,
    path,
  };
  console.error('Firestore Error: ', JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

// Connection validation
async function testConnection() {
  if (!db) return;
  try {
    await getDocFromServer(doc(db, 'test', 'connection'));
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error('Please check your Firebase configuration.');
    }
  }
}
testConnection();

// Helper to clean and validate SchoolSettings for Firestore
export function sanitizeSchoolSettings(s: SchoolSettings): SchoolSettings {
  return {
    schoolName: (s.schoolName || '').trim() || 'SMKS NUSANTARA 1 CIPUTAT',
    foundationName: (s.foundationName || '').trim() || 'YAYASAN SMKS NUSANTARA 1 CIPUTAT',
    className: (s.className || '').trim() || 'X TJKT 3',
    academicYear: (s.academicYear || '').trim() || '2026/2027',
    locationName: (s.locationName || '').trim() || 'Ciputat',
    principalName: (s.principalName || '').trim() || 'Drs. H. M. Nursalam, M.M.',
    principalNip: (s.principalNip || '').trim() || '-',
    teacherName: (s.teacherName || '').trim() || 'Wali Kelas X TJKT 3',
    teacherNip: (s.teacherNip || '').trim() || '-',
    headOfDepartment: (s.headOfDepartment || '').trim(),
    headOfDepartmentNip: (s.headOfDepartmentNip || '').trim() || '-',
    classLeader: (s.classLeader || '').trim(),
    signatureDate: (s.signatureDate || '').trim() || '13 Juli 2026',
    schoolLat: typeof s.schoolLat === 'number' && !isNaN(s.schoolLat) ? s.schoolLat : -6.3125,
    schoolLng: typeof s.schoolLng === 'number' && !isNaN(s.schoolLng) ? s.schoolLng : 106.7483,
    allowedRadiusMeters: typeof s.allowedRadiusMeters === 'number' && !isNaN(s.allowedRadiusMeters) ? s.allowedRadiusMeters : 200,
    attendancePassword: s.attendancePassword || '1234',
    adminPassword: s.adminPassword || 'admin',
    requirePassword: s.requirePassword !== false,
  };
}

// 1. Settings Firestore Listener & Save
export function subscribeSchoolSettings(
  onUpdate: (settings: SchoolSettings) => void,
  initialFallback: SchoolSettings
) {
  if (!db) {
    onUpdate(initialFallback);
    return () => {};
  }
  const settingsDocRef = doc(db, 'settings', 'main');

  return onSnapshot(
    settingsDocRef,
    (snapshot) => {
      if (snapshot.exists()) {
        const rawData = snapshot.data() as Partial<SchoolSettings>;
        const merged: SchoolSettings = sanitizeSchoolSettings({
          ...initialFallback,
          ...rawData,
        });
        onUpdate(merged);
      } else {
        // If empty in cloud, save sanitized initial defaults
        if (db) {
          const cleanSettings = sanitizeSchoolSettings(initialFallback);
          setDoc(settingsDocRef, {
            ...cleanSettings,
            updatedAt: new Date().toISOString(),
          }).catch((err) =>
            console.error('Error saving initial settings to Firestore:', err)
          );
        }
        onUpdate(initialFallback);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'settings/main');
      console.warn('Firestore settings listener error (using fallback):', error);
      onUpdate(initialFallback);
    }
  );
}

export async function saveSchoolSettingsToCloud(settings: SchoolSettings): Promise<boolean> {
  if (!db) {
    console.warn('Firebase db not available, settings saved locally');
    return false;
  }
  try {
    const cleanSettings = sanitizeSchoolSettings(settings);
    const settingsDocRef = doc(db, 'settings', 'main');
    await setDoc(
      settingsDocRef,
      {
        ...cleanSettings,
        updatedAt: new Date().toISOString(),
      },
      { merge: true }
    );
    console.log('Pengaturan sekolah berhasil disimpan ke Firebase Cloud (settings/main)');
    return true;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'settings/main');
    console.error('Failed to save settings to Firestore:', error);
    return false;
  }
}

// Helper to clean student object for Firestore (replaces undefined with empty strings)
export function sanitizeStudent(s: Student): Student {
  return {
    id: s.id || Date.now().toString(),
    no: Number(s.no) || 1,
    name: (s.name || '').trim().toUpperCase(),
    gender: s.gender === 'P' ? 'P' : 'L',
    nisn: s.nisn ? s.nisn.trim() : '',
    parentWhatsapp: s.parentWhatsapp ? s.parentWhatsapp.trim() : '',
    address: s.address ? s.address.trim() : '',
    note: s.note ? s.note.trim() : '',
  };
}

// 2. Students Firestore Listener & Save
export function subscribeStudents(
  onUpdate: (students: Student[]) => void,
  initialFallback: Student[]
) {
  if (!db) {
    onUpdate(initialFallback);
    return () => {};
  }
  const studentsColRef = collection(db, 'students');

  return onSnapshot(
    studentsColRef,
    (snapshot) => {
      if (!snapshot.empty) {
        const studentList: Student[] = snapshot.docs.map((docSnap) => ({
          ...(docSnap.data() as Student),
          id: docSnap.id,
        }));
        // Sort by 'no' ascending
        studentList.sort((a, b) => (a.no || 0) - (b.no || 0));
        onUpdate(studentList);
      } else {
        onUpdate([]);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'students');
      console.warn('Firestore students listener error (using fallback):', error);
      onUpdate(initialFallback);
    }
  );
}

export async function saveStudentToCloud(student: Student) {
  if (!db) return;
  try {
    const cleanStudent = sanitizeStudent(student);
    const studentRef = doc(db, 'students', cleanStudent.id);
    await setDoc(studentRef, cleanStudent, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${student.id}`);
  }
}

export async function saveAllStudentsToCloud(students: Student[]) {
  if (!db) return;
  try {
    const studentsColRef = collection(db, 'students');
    const snapshot = await getDocs(studentsColRef);
    const newStudentIds = new Set(students.map((s) => s.id));

    const batch = writeBatch(db);

    // Remove deleted students from Firestore
    snapshot.docs.forEach((docSnap) => {
      if (!newStudentIds.has(docSnap.id)) {
        batch.delete(docSnap.ref);
      }
    });

    // Write or update all current students
    students.forEach((s) => {
      const cleanStudent = sanitizeStudent(s);
      const studentRef = doc(db!, 'students', cleanStudent.id);
      batch.set(studentRef, cleanStudent);
    });

    await batch.commit();
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
  }
}

export async function deleteStudentFromCloud(studentId: string) {
  if (!db) return;
  try {
    const studentRef = doc(db, 'students', studentId);
    await deleteDoc(studentRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `students/${studentId}`);
    console.error('Failed to delete student from Firestore:', error);
  }
}

export async function clearAllStudentsFromCloud() {
  if (!db) return;
  try {
    const studentsColRef = collection(db, 'students');
    const snapshot = await getDocs(studentsColRef);
    if (snapshot.empty) return;
    const batch = writeBatch(db);
    snapshot.docs.forEach((docSnap) => {
      batch.delete(docSnap.ref);
    });
    await batch.commit();
    console.log('Semua data siswa berhasil dihapus dari cloud Firestore');
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, 'students');
    console.error('Failed to clear all students from Firestore:', error);
  }
}

// 3. Attendance Store Firestore Listener & Save
// Collection: 'attendance', docId: monthKey (e.g. '2026-6')
export function subscribeAttendance(
  onUpdate: (
    attendanceStore: Record<string, Record<string, Record<number, AttendanceStatus>>>
  ) => void,
  initialFallback: Record<string, Record<string, Record<number, AttendanceStatus>>>
) {
  if (!db) {
    onUpdate(initialFallback);
    return () => {};
  }
  const attendanceColRef = collection(db, 'attendance');

  return onSnapshot(
    attendanceColRef,
    (snapshot) => {
      if (!snapshot.empty) {
        const store: Record<string, Record<string, Record<number, AttendanceStatus>>> = {};
        snapshot.docs.forEach((docSnap) => {
          const monthKey = docSnap.id;
          const data = docSnap.data();
          if (data && data.records) {
            store[monthKey] = data.records;
          }
        });
        onUpdate(store);
      } else {
        onUpdate({});
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, 'attendance');
      console.warn('Firestore attendance listener error (using fallback):', error);
      onUpdate(initialFallback);
    }
  );
}

export async function saveMonthAttendanceToCloud(
  monthKey: string,
  records: Record<string, Record<number, AttendanceStatus>>
) {
  if (!db) return;
  try {
    const attRef = doc(db, 'attendance', monthKey);
    await setDoc(attRef, { monthKey, records, updatedAt: new Date().toISOString() }, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `attendance/${monthKey}`);
    console.error('Failed to save month attendance to Firestore:', error);
  }
}

// Helper to sanitize homeroom monthly report data for Firestore
export function sanitizeHomeroomReport(r: HomeroomMonthlyReportData): HomeroomMonthlyReportData {
  return {
    monthKey: r.monthKey || '',
    schoolName: r.schoolName || 'SMKS NUSANTARA 1 CIPUTAT',
    homeroomTeacher: r.homeroomTeacher || 'Wali Kelas',
    classLeader: r.classLeader || '',
    majorClass: r.majorClass || 'X TJKT 3',
    month: r.month || '',
    attendancePercentage: r.attendancePercentage || '',
    oftenLateStudents: [
      r.oftenLateStudents?.[0] || '',
      r.oftenLateStudents?.[1] || '',
      r.oftenLateStudents?.[2] || '',
      r.oftenLateStudents?.[3] || '',
    ],
    oftenAbsentStudents: [
      r.oftenAbsentStudents?.[0] || '',
      r.oftenAbsentStudents?.[1] || '',
      r.oftenAbsentStudents?.[2] || '',
      r.oftenAbsentStudents?.[3] || '',
    ],
    oftenSickStudents: [
      r.oftenSickStudents?.[0] || '',
      r.oftenSickStudents?.[1] || '',
      r.oftenSickStudents?.[2] || '',
      r.oftenSickStudents?.[3] || '',
    ],
    oftenLateOrPermissionStudents: [
      r.oftenLateOrPermissionStudents?.[0] || '',
      r.oftenLateOrPermissionStudents?.[1] || '',
      r.oftenLateOrPermissionStudents?.[2] || '',
      r.oftenLateOrPermissionStudents?.[3] || '',
    ],
    perfectAttendanceStudents: [
      r.perfectAttendanceStudents?.[0] || '',
      r.perfectAttendanceStudents?.[1] || '',
      r.perfectAttendanceStudents?.[2] || '',
      r.perfectAttendanceStudents?.[3] || '',
    ],
    oftenLateTeachers: [
      r.oftenLateTeachers?.[0] || '',
      r.oftenLateTeachers?.[1] || '',
      r.oftenLateTeachers?.[2] || '',
      r.oftenLateTeachers?.[3] || '',
    ],
    oftenAbsentTeachers: [
      r.oftenAbsentTeachers?.[0] || '',
      r.oftenAbsentTeachers?.[1] || '',
      r.oftenAbsentTeachers?.[2] || '',
      r.oftenAbsentTeachers?.[3] || '',
    ],
    perfectAttendanceTeachers: [
      r.perfectAttendanceTeachers?.[0] || '',
      r.perfectAttendanceTeachers?.[1] || '',
      r.perfectAttendanceTeachers?.[2] || '',
      r.perfectAttendanceTeachers?.[3] || '',
    ],
    monthlyCases: [
      r.monthlyCases?.[0] || '',
      r.monthlyCases?.[1] || '',
    ],
    selfEvaluation: [
      r.selfEvaluation?.[0] || '',
      r.selfEvaluation?.[1] || '',
    ],
    signatureLocation: r.signatureLocation || 'Tangerang Selatan',
    signatureDate: r.signatureDate || '',
    headOfDepartment: r.headOfDepartment || '',
    headOfDepartmentNip: r.headOfDepartmentNip || '-',
    updatedAt: new Date().toISOString(),
  };
}

// 4. Homeroom Monthly Reports Firestore Listener & Save
export function subscribeHomeroomReport(
  monthKey: string,
  onUpdate: (report: HomeroomMonthlyReportData | null) => void,
  initialFallback: HomeroomMonthlyReportData | null
) {
  if (!db) {
    onUpdate(initialFallback);
    return () => {};
  }
  const reportDocRef = doc(db, 'homeroom_reports', monthKey);

  return onSnapshot(
    reportDocRef,
    (snapshot) => {
      if (snapshot.exists()) {
        onUpdate(snapshot.data() as HomeroomMonthlyReportData);
      } else {
        onUpdate(null);
      }
    },
    (error) => {
      handleFirestoreError(error, OperationType.GET, `homeroom_reports/${monthKey}`);
      console.warn('Firestore homeroom report listener error:', error);
      onUpdate(initialFallback);
    }
  );
}

export async function saveHomeroomReportToCloud(
  monthKey: string,
  report: HomeroomMonthlyReportData
) {
  if (!db) return;
  try {
    const cleanReport = sanitizeHomeroomReport(report);
    const reportDocRef = doc(db, 'homeroom_reports', monthKey);
    await setDoc(reportDocRef, cleanReport, { merge: true });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, `homeroom_reports/${monthKey}`);
    console.error('Failed to save homeroom report to Firestore:', error);
  }
}

