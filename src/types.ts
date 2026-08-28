export type AttendanceStatus = 'H' | 'A' | 'S' | 'I' | '-';

export interface Student {
  id: string;
  no: number;
  name: string;
  gender: 'L' | 'P';
  nisn?: string;
  parentWhatsapp?: string;
  address?: string;
  note?: string;
}

export interface AttendanceEntry {
  studentId: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  note?: string;
  timestamp?: string;
  location?: {
    latitude: number;
    longitude: number;
    distanceMeters: number;
    isWithinRadius: boolean;
    address?: string;
  };
}

export interface DailyAttendanceRecord {
  date: string; // YYYY-MM-DD
  entries: Record<string, AttendanceStatus>; // studentId -> status
  locationVerified?: boolean;
  locationData?: {
    latitude: number;
    longitude: number;
    distanceMeters: number;
    isWithinRadius: boolean;
    timestamp: string;
  };
}

export type UserRole = 'guest' | 'guru' | 'admin';

export interface SchoolSettings {
  schoolName: string; // e.g. "SDITQu Seruway"
  foundationName: string; // e.g. "YAYASAN HUDA WAN NURUL QUR'AN"
  className: string; // e.g. "4B"
  academicYear: string; // e.g. "2026/2027"
  locationName: string; // e.g. "Tangsi Lama, Seruway"
  principalName: string; // e.g. "Umi Nurul Ikfaini, S.Pd.SD.,Gr"
  principalNip: string;
  teacherName: string; // e.g. "Umi Ririn Prihartini, S.Pd., Gr"
  teacherNip: string;
  headOfDepartment?: string; // e.g. "Nama Ketua Jurusan"
  headOfDepartmentNip?: string; // e.g. "NIP Ketua Jurusan"
  classLeader?: string; // e.g. "Nama Ketua Kelas (Sinkron ke semua bulan)"
  signatureDate: string; // e.g. "13 Juli 2026"
  // School GPS Location
  schoolLat: number; // Default approx for Tangsi Lama Seruway
  schoolLng: number;
  allowedRadiusMeters: number; // e.g. 150m
  // Attendance Protection Password & Role Levels
  attendancePassword?: string; // Password / PIN Guru (Hanya untuk absensi)
  adminPassword?: string;      // Password Admin (Untuk akses Database Siswa & Pengaturan)
  requirePassword?: boolean;
}

export interface MonthInfo {
  year: number;
  month: number; // 0-indexed (0 = Jan, 11 = Dec)
  name: string; // e.g. "Juli"
  daysCount: number; // 28, 29, 30, 31
}

export interface HomeroomMonthlyReportData {
  id?: string;
  monthKey: string; // e.g. "2026_7" (year_monthIndex)
  schoolName: string;
  homeroomTeacher: string;
  classLeader: string;
  majorClass: string;
  month: string;
  // 1. Attendance percentage
  attendancePercentage: string;
  // 2. Siswa sering terlambat (1, 2, 3, 4)
  oftenLateStudents: [string, string, string, string];
  // 3. Siswa sering alpa/tidak masuk (1, 2, 3, 4)
  oftenAbsentStudents: [string, string, string, string];
  // 4. Siswa sering sakit (1, 2, 3, 4)
  oftenSickStudents: [string, string, string, string];
  // 5. Siswa sering terlambat / izin (1, 2, 3, 4)
  oftenLateOrPermissionStudents: [string, string, string, string];
  // 6. Siswa masuk terus/hadir 100% (1, 2, 3, 4)
  perfectAttendanceStudents: [string, string, string, string];
  // 7. Guru yang sering datang terlambat (1, 2, 3, 4)
  oftenLateTeachers: [string, string, string, string];
  // 8. Guru yang sering tidak masuk (1, 2, 3, 4)
  oftenAbsentTeachers: [string, string, string, string];
  // 9. Guru yang masuk terus / 100% (1, 2, 3, 4)
  perfectAttendanceTeachers: [string, string, string, string];
  // 10. Kasus yang up-date bulan ini dan penanganannya (a, b)
  monthlyCases: [string, string];
  // 11. Penilaian sendiri / self-evaluation (a, b)
  selfEvaluation: [string, string];
  // Signatures
  signatureLocation: string; // e.g. "Tangerang Selatan"
  signatureDate: string; // e.g. "22 Agustus 2026"
  headOfDepartment: string; // e.g. "Ketua Jurusan"
  headOfDepartmentNip?: string; // e.g. "NIP Ketua Jurusan"
  updatedAt?: string;
}

