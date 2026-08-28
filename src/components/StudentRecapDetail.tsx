import React, { useState } from 'react';
import { Student, SchoolSettings, AttendanceStatus } from '../types';
import {
  User,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  AlertCircle,
  Stethoscope,
  FileText,
  Printer,
  Calendar,
  Award,
  TrendingUp,
  Search,
  Lock,
  RotateCcw,
  UserCheck,
  Phone,
  MapPin,
  MessageSquare,
  ExternalLink,
} from 'lucide-react';
import { PasswordPromptModal } from './PasswordPromptModal';

interface StudentRecapDetailProps {
  students: Student[];
  schoolSettings: SchoolSettings;
  selectedMonthIndex: number;
  selectedMonthName: string;
  selectedYear: number;
  attendanceStore: Record<string, Record<string, Record<number, AttendanceStatus>>>; // monthKey -> { [studentId]: { [day]: status } }
  activeAttendanceData?: Record<string, Record<number, AttendanceStatus>>;
  onUpdateStatus: (studentId: string, day: number, status: AttendanceStatus) => void;
  isUnlocked?: boolean;
  onUnlockSession?: (role?: 'guru' | 'admin') => void;
  onPrevMonth?: () => void;
  onNextMonth?: () => void;
  onGoToCurrentMonth?: () => void;
}

const MONTH_NAMES = [
  'Januari',
  'Februari',
  'Maret',
  'April',
  'Mei',
  'Juni',
  'Juli',
  'Agustus',
  'September',
  'Oktober',
  'November',
  'Desember',
];

const DAY_NAMES = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];

export const StudentRecapDetail: React.FC<StudentRecapDetailProps> = ({
  students,
  schoolSettings,
  selectedMonthIndex,
  selectedMonthName,
  selectedYear,
  attendanceStore,
  activeAttendanceData,
  onUpdateStatus,
  isUnlocked = false,
  onUnlockSession,
  onPrevMonth,
  onNextMonth,
  onGoToCurrentMonth,
}) => {
  // Selected Student state (default to first student)
  const [selectedStudentId, setSelectedStudentId] = useState<string>(
    students[0]?.id || ''
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [pendingAction, setPendingAction] = useState<(() => void) | null>(null);

  const isPasswordRequired = schoolSettings.requirePassword !== false;

  // Selected student object
  const selectedStudent =
    students.find((s) => s.id === selectedStudentId) || students[0];

  // Current month key e.g. "2026_6"
  const currentMonthKey = `${selectedYear}_${selectedMonthIndex}`;
  const monthDataForCurrent =
    attendanceStore[currentMonthKey] || activeAttendanceData || {};
  const currentMonthAttendance =
    (selectedStudent && monthDataForCurrent[selectedStudent.id]) || {};

  // Number of days in selected month
  const daysInMonth = new Date(selectedYear, selectedMonthIndex + 1, 0).getDate();

  // Navigation between students
  const currentIndex = students.findIndex((s) => s.id === selectedStudent?.id);

  const handlePrevStudent = () => {
    if (currentIndex > 0) {
      setSelectedStudentId(students[currentIndex - 1].id);
    } else {
      setSelectedStudentId(students[students.length - 1].id);
    }
  };

  const handleNextStudent = () => {
    if (currentIndex < students.length - 1) {
      setSelectedStudentId(students[currentIndex + 1].id);
    } else {
      setSelectedStudentId(students[0].id);
    }
  };

  // Status handler with password check
  const handleStatusChange = (day: number, newStatus: AttendanceStatus) => {
    if (!selectedStudent) return;

    const action = () => onUpdateStatus(selectedStudent.id, day, newStatus);

    if (isPasswordRequired && !isUnlocked) {
      setPendingAction(() => action);
      setShowPasswordModal(true);
    } else {
      action();
    }
  };

  const cycleStatus = (current: AttendanceStatus): AttendanceStatus => {
    if (current === 'H') return 'S';
    if (current === 'S') return 'I';
    if (current === 'I') return 'A';
    if (current === 'A') return '-';
    return 'H';
  };

  // Monthly stats calculation for selected student
  let hadiriCount = 0;
  let sakitCount = 0;
  let izinCount = 0;
  let alpaCount = 0;
  let filledDays = 0;

  for (let day = 1; day <= daysInMonth; day++) {
    const status = currentMonthAttendance[day];
    if (status === 'H') {
      hadiriCount++;
      filledDays++;
    } else if (status === 'S') {
      sakitCount++;
      filledDays++;
    } else if (status === 'I') {
      izinCount++;
      filledDays++;
    } else if (status === 'A') {
      alpaCount++;
      filledDays++;
    }
  }

  const attendanceRate =
    filledDays > 0 ? Math.round((hadiriCount / filledDays) * 100) : 0;

  // Filtered student search list for dropdown
  const filteredStudents = students.filter((s) =>
    s.name.toLowerCase().includes(searchQuery.toLowerCase())
  );

  // Print individual student report
  const handlePrintIndividualReport = () => {
    const doPrint = () => {
      window.print();
    };

    if (isPasswordRequired && !isUnlocked) {
      setPendingAction(() => doPrint);
      setShowPasswordModal(true);
    } else {
      doPrint();
    }
  };

  return (
    <div className="space-y-6">
      {/* Password Modal */}
      <PasswordPromptModal
        isOpen={showPasswordModal}
        onClose={() => setShowPasswordModal(false)}
        onSuccess={(role) => {
          if (onUnlockSession) onUnlockSession(role);
          setShowPasswordModal(false);
          if (pendingAction) {
            pendingAction();
            setPendingAction(null);
          }
        }}
        guruPassword={schoolSettings.attendancePassword || '1234'}
        adminPassword={schoolSettings.adminPassword || 'admin'}
        requiredLevel="guru"
      />

      {/* Top Header & Student Selector Bar */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-md border border-slate-200 print:shadow-none print:border-none print:p-0">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 print:hidden">
          {/* Title & Badge */}
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 bg-blue-900 text-yellow-300 rounded-2xl flex items-center justify-center font-black shadow-md border-2 border-yellow-400">
              <UserCheck className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg sm:text-xl font-black text-slate-800">
                Rekap Kehadiran Per Siswa
              </h2>
              <p className="text-xs text-slate-500 font-medium">
                Laporan & analisis detail grafik presensi individual siswa kelas{' '}
                <span className="font-bold text-blue-900">{schoolSettings.className}</span>
              </p>
            </div>
          </div>

          {/* Controls: Student Search / Select & Print */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Student Switcher */}
            <div className="flex items-center gap-1.5 bg-slate-100 p-1.5 rounded-2xl border border-slate-300 shadow-inner">
              <button
                onClick={handlePrevStudent}
                className="p-2 bg-white hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-300 transition-all active:scale-95"
                title="Siswa Sebelumnya"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <div className="relative min-w-[200px] sm:min-w-[260px]">
                <select
                  value={selectedStudent?.id || ''}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="w-full bg-white text-slate-900 font-extrabold text-xs sm:text-sm py-2 px-3 rounded-xl border border-slate-300 focus:outline-none focus:ring-2 focus:ring-blue-900 cursor-pointer shadow-sm pr-8"
                >
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.no}. {s.name} ({s.gender === 'L' ? 'Laki-laki' : 'Perempuan'})
                    </option>
                  ))}
                </select>
              </div>

              <button
                onClick={handleNextStudent}
                className="p-2 bg-white hover:bg-slate-200 text-slate-700 rounded-xl border border-slate-300 transition-all active:scale-95"
                title="Siswa Berikutnya"
              >
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>

            {/* Print Rapor Button */}
            <button
              onClick={handlePrintIndividualReport}
              className="flex items-center gap-2 bg-blue-900 hover:bg-blue-800 text-yellow-300 font-black text-xs px-4 py-2.5 rounded-2xl shadow border border-yellow-400 transition-all active:scale-95"
              title={
                isPasswordRequired && !isUnlocked
                  ? 'Sesi terkunci. Masukkan password untuk Cetak Rapor'
                  : 'Cetak Rapor Kehadiran'
              }
            >
              <Printer className="w-4 h-4" />
              <span>Cetak Rapor Kehadiran</span>
              {isPasswordRequired && !isUnlocked && (
                <Lock className="w-3.5 h-3.5 text-amber-300 ml-0.5" />
              )}
            </button>
          </div>
        </div>

        {/* Selected Student Information Banner */}
        {selectedStudent && (
          <div className="mt-4 bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white rounded-2xl p-5 border-2 border-yellow-400 shadow-lg">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <div className="w-16 h-16 rounded-2xl bg-yellow-400 text-blue-950 flex items-center justify-center font-black text-2xl border-2 border-white shadow-md shrink-0">
                  {selectedStudent.no}
                </div>
                <div>
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="bg-yellow-400 text-blue-950 text-[10px] font-black px-2 py-0.5 rounded-full uppercase tracking-wider">
                      Absen #{selectedStudent.no}
                    </span>
                    <span
                      className={`text-[10px] font-black px-2.5 py-0.5 rounded-full border ${
                        selectedStudent.gender === 'L'
                          ? 'bg-blue-800 text-blue-100 border-blue-400'
                          : 'bg-pink-800 text-pink-100 border-pink-400'
                      }`}
                    >
                      {selectedStudent.gender === 'L' ? 'Laki-laki (L)' : 'Perempuan (P)'}
                    </span>
                  </div>
                  <h1 className="text-xl sm:text-2xl font-black text-white tracking-wide mt-1">
                    {selectedStudent.name}
                  </h1>
                  <p className="text-xs text-blue-200 mt-0.5">
                    NISN: <span className="font-bold text-yellow-300">{selectedStudent.nisn || '-'}</span> •
                    Kelas: <span className="font-bold text-white">{schoolSettings.className}</span> • {schoolSettings.schoolName}
                  </p>

                  {(selectedStudent.parentWhatsapp || selectedStudent.address || selectedStudent.note) && (
                    <div className="mt-2.5 flex flex-wrap items-center gap-3 text-xs border-t border-blue-800/80 pt-2 text-blue-100">
                      {selectedStudent.parentWhatsapp && (
                        <div className="flex items-center gap-1.5">
                          <Phone className="w-3.5 h-3.5 text-emerald-400" />
                          <span>WA OrtU:</span>
                          {(() => {
                            let cleanWa = selectedStudent.parentWhatsapp.replace(/[^0-9]/g, '');
                            if (cleanWa.startsWith('0')) cleanWa = '62' + cleanWa.slice(1);
                            return (
                              <a
                                href={`https://wa.me/${cleanWa}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="font-bold text-emerald-300 underline hover:text-emerald-200 flex items-center gap-1"
                              >
                                {selectedStudent.parentWhatsapp}
                                <ExternalLink className="w-3 h-3 inline" />
                              </a>
                            );
                          })()}
                        </div>
                      )}

                      {selectedStudent.address && (
                        <div className="flex items-center gap-1.5">
                          <MapPin className="w-3.5 h-3.5 text-red-400" />
                          <span>Alamat:</span>
                          <span className="font-semibold text-white">{selectedStudent.address}</span>
                        </div>
                      )}

                      {selectedStudent.note && (
                        <div className="flex items-center gap-1.5">
                          <FileText className="w-3.5 h-3.5 text-amber-400" />
                          <span>Catatan:</span>
                          <span className="font-semibold text-amber-200">{selectedStudent.note}</span>
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Month/Year Context & Attendance Rate Indicator */}
              <div className="flex items-center gap-3 bg-blue-900/80 p-3 rounded-xl border border-blue-400/40 shrink-0">
                <div className="text-right">
                  <div className="text-[11px] text-blue-200 font-bold uppercase tracking-wider">
                    Periode: {selectedMonthName} {selectedYear}
                  </div>
                  <div className="text-xs text-slate-300 mt-0.5">
                    Persentase Kehadiran:
                  </div>
                  <div className="text-2xl font-black text-yellow-300">
                    {attendanceRate}%
                  </div>
                </div>
                <div
                  className={`w-12 h-12 rounded-xl flex items-center justify-center font-black text-lg border-2 ${
                    attendanceRate >= 90
                      ? 'bg-emerald-500 text-white border-emerald-300'
                      : attendanceRate >= 75
                      ? 'bg-amber-500 text-slate-950 border-amber-300'
                      : 'bg-rose-600 text-white border-rose-300'
                  }`}
                >
                  <Award className="w-6 h-6" />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* KPI Stats Cards for Current Month */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 sm:gap-4">
        {/* Hadir */}
        <div className="bg-white rounded-2xl p-4 border-2 border-emerald-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-emerald-700 uppercase tracking-wider">
              Hadir (H)
            </div>
            <div className="text-2xl sm:text-3xl font-black text-emerald-900 mt-1">
              {hadiriCount}{' '}
              <span className="text-xs font-normal text-emerald-600">
                Hari
              </span>
            </div>
          </div>
          <div className="w-10 h-10 bg-emerald-100 text-emerald-700 rounded-xl flex items-center justify-center font-bold">
            <CheckCircle2 className="w-6 h-6" />
          </div>
        </div>

        {/* Sakit */}
        <div className="bg-white rounded-2xl p-4 border-2 border-amber-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-amber-700 uppercase tracking-wider">
              Sakit (S)
            </div>
            <div className="text-2xl sm:text-3xl font-black text-amber-900 mt-1">
              {sakitCount}{' '}
              <span className="text-xs font-normal text-amber-600">
                Hari
              </span>
            </div>
          </div>
          <div className="w-10 h-10 bg-amber-100 text-amber-700 rounded-xl flex items-center justify-center font-bold">
            <Stethoscope className="w-6 h-6" />
          </div>
        </div>

        {/* Izin */}
        <div className="bg-white rounded-2xl p-4 border-2 border-blue-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-blue-700 uppercase tracking-wider">
              Izin (I)
            </div>
            <div className="text-2xl sm:text-3xl font-black text-blue-900 mt-1">
              {izinCount}{' '}
              <span className="text-xs font-normal text-blue-600">
                Hari
              </span>
            </div>
          </div>
          <div className="w-10 h-10 bg-blue-100 text-blue-700 rounded-xl flex items-center justify-center font-bold">
            <FileText className="w-6 h-6" />
          </div>
        </div>

        {/* Alpa */}
        <div className="bg-white rounded-2xl p-4 border-2 border-rose-200 shadow-sm flex items-center justify-between">
          <div>
            <div className="text-xs font-bold text-rose-700 uppercase tracking-wider">
              Alpa (A)
            </div>
            <div className="text-2xl sm:text-3xl font-black text-rose-900 mt-1">
              {alpaCount}{' '}
              <span className="text-xs font-normal text-rose-600">
                Hari
              </span>
            </div>
          </div>
          <div className="w-10 h-10 bg-rose-100 text-rose-700 rounded-xl flex items-center justify-center font-bold">
            <AlertCircle className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* Daily Attendance Grid Calendar for Selected Month */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-md border border-slate-200">
        <div className="flex items-center justify-between mb-4 flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Calendar className="w-5 h-5 text-blue-900" />
            <h3 className="font-extrabold text-slate-800 text-base">
              Rincian Kehadiran Harian Bulan {selectedMonthName} {selectedYear}
            </h3>
          </div>
          <div className="text-xs text-slate-500 font-medium">
            Klik status tanggal untuk mengubah status kehadiran siswa ini.
          </div>
        </div>

        {/* Calendar Grid Days */}
        <div className="grid grid-cols-2 xs:grid-cols-3 sm:grid-cols-4 md:grid-cols-7 gap-2.5">
          {Array.from({ length: daysInMonth }, (_, i) => i + 1).map((day) => {
            const dateObj = new Date(selectedYear, selectedMonthIndex, day);
            const dayOfWeek = dateObj.getDay(); // 0 = Sunday
            const dayName = DAY_NAMES[dayOfWeek];
            const isSunday = dayOfWeek === 0;

            const status = currentMonthAttendance[day] || '-';

            let statusBg = 'bg-slate-100 text-slate-600 border-slate-200';
            let statusLabel = 'Kosong';

            if (status === 'H') {
              statusBg = 'bg-emerald-500 text-white border-emerald-600 shadow-sm';
              statusLabel = 'Hadir';
            } else if (status === 'S') {
              statusBg = 'bg-amber-400 text-slate-950 border-amber-500 shadow-sm';
              statusLabel = 'Sakit';
            } else if (status === 'I') {
              statusBg = 'bg-blue-500 text-white border-blue-600 shadow-sm';
              statusLabel = 'Izin';
            } else if (status === 'A') {
              statusBg = 'bg-rose-600 text-white border-rose-700 shadow-sm';
              statusLabel = 'Alpa';
            }

            return (
              <div
                key={day}
                onClick={() => handleStatusChange(day, cycleStatus(status))}
                className={`p-2.5 rounded-2xl border transition-all cursor-pointer select-none hover:scale-[1.03] active:scale-95 flex flex-col justify-between ${
                  isSunday
                    ? 'bg-rose-50/70 border-rose-200'
                    : 'bg-slate-50 border-slate-200 hover:bg-blue-50'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span
                    className={`text-xs font-black px-2 py-0.5 rounded-lg ${
                      isSunday
                        ? 'bg-rose-200 text-rose-900'
                        : 'bg-slate-200 text-slate-800'
                    }`}
                  >
                    Tgl {day}
                  </span>
                  <span
                    className={`text-[10px] font-bold ${
                      isSunday ? 'text-rose-600 font-black' : 'text-slate-500'
                    }`}
                  >
                    {dayName}
                  </span>
                </div>

                <div className="mt-3 flex items-center justify-center">
                  <span
                    className={`text-xs font-black px-3 py-1 rounded-xl border w-full text-center ${statusBg}`}
                  >
                    {status === '-' ? '-' : `${status} (${statusLabel})`}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Full School Year Monthly Comparison Table for Selected Student */}
      <div className="bg-white rounded-2xl p-4 sm:p-6 shadow-md border border-slate-200">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <TrendingUp className="w-5 h-5 text-emerald-700" />
            <h3 className="font-extrabold text-slate-800 text-base">
              Rekap Kehadiran Semua Bulan ({selectedYear})
            </h3>
          </div>
          <div className="text-xs text-slate-500 font-medium">
            Tinjauan historis kehadiran per bulan sepanjang tahun ajaran
          </div>
        </div>

        <div className="overflow-x-auto rounded-2xl border border-slate-200">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-gradient-to-r from-blue-950 to-blue-900 text-white font-black uppercase text-[11px] tracking-wider">
              <tr>
                <th className="py-3 px-4">Bulan & Tahun</th>
                <th className="py-3 px-3 text-center bg-emerald-900/60">Hadir (H)</th>
                <th className="py-3 px-3 text-center bg-amber-900/60">Sakit (S)</th>
                <th className="py-3 px-3 text-center bg-blue-900/60">Izin (I)</th>
                <th className="py-3 px-3 text-center bg-rose-900/60">Alpa (A)</th>
                <th className="py-3 px-3 text-center">Total Terisi</th>
                <th className="py-3 px-4 text-center">% Kehadiran</th>
                <th className="py-3 px-4 text-center">Status Presensi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 font-medium text-slate-800">
              {MONTH_NAMES.map((mName, mIdx) => {
                const monthKey = `${selectedYear}_${mIdx}`;
                const monthStoreData =
                  attendanceStore[monthKey] ||
                  (mIdx === selectedMonthIndex ? activeAttendanceData : {}) ||
                  {};
                const mData =
                  (selectedStudent && monthStoreData[selectedStudent.id]) || {};

                const mDays = new Date(selectedYear, mIdx + 1, 0).getDate();

                let mH = 0;
                let mS = 0;
                let mI = 0;
                let mA = 0;
                let mTotal = 0;

                for (let d = 1; d <= mDays; d++) {
                  const st = mData[d];
                  if (st === 'H') {
                    mH++;
                    mTotal++;
                  } else if (st === 'S') {
                    mS++;
                    mTotal++;
                  } else if (st === 'I') {
                    mI++;
                    mTotal++;
                  } else if (st === 'A') {
                    mA++;
                    mTotal++;
                  }
                }

                const mRate = mTotal > 0 ? Math.round((mH / mTotal) * 100) : 0;
                const isSelectedMonth = mIdx === selectedMonthIndex;

                return (
                  <tr
                    key={mName}
                    className={`transition-all hover:bg-blue-50/60 ${
                      isSelectedMonth ? 'bg-yellow-50/80 font-bold' : ''
                    }`}
                  >
                    <td className="py-2.5 px-4 font-black flex items-center gap-2">
                      <span>{mName} {selectedYear}</span>
                      {isSelectedMonth && (
                        <span className="text-[10px] bg-yellow-400 text-blue-950 font-black px-2 py-0.5 rounded-full">
                          Aktif
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-emerald-700 bg-emerald-50/40">
                      {mH}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-amber-700 bg-amber-50/40">
                      {mS}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-blue-700 bg-blue-50/40">
                      {mI}
                    </td>
                    <td className="py-2.5 px-3 text-center font-black text-rose-700 bg-rose-50/40">
                      {mA}
                    </td>
                    <td className="py-2.5 px-3 text-center font-bold text-slate-700">
                      {mTotal} / {mDays} hr
                    </td>
                    <td className="py-2.5 px-4 text-center">
                      <span
                        className={`font-black px-2.5 py-1 rounded-xl text-xs ${
                          mRate >= 90
                            ? 'bg-emerald-100 text-emerald-800'
                            : mRate >= 75
                            ? 'bg-amber-100 text-amber-800'
                            : mTotal === 0
                            ? 'bg-slate-100 text-slate-500'
                            : 'bg-rose-100 text-rose-800'
                        }`}
                      >
                        {mTotal === 0 ? '-' : `${mRate}%`}
                      </span>
                    </td>
                    <td className="py-2.5 px-4 text-center text-xs">
                      {mTotal === 0 ? (
                        <span className="text-slate-400 italic">Belum Ada Data</span>
                      ) : mRate >= 90 ? (
                        <span className="text-emerald-700 font-bold">Sangat Baik</span>
                      ) : mRate >= 75 ? (
                        <span className="text-amber-700 font-bold">Cukup</span>
                      ) : (
                        <span className="text-rose-700 font-bold">Perlu Perhatian</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>

      {/* Individual Printable Student Report Card (Visible during print mode) */}
      {selectedStudent && (
        <div className="hidden print:block font-serif text-black p-4">
          <div className="text-center border-b-2 border-black pb-4 mb-4">
            <h2 className="font-bold text-xl uppercase tracking-wider">
              {schoolSettings.foundationName}
            </h2>
            <h1 className="font-black text-2xl uppercase tracking-wider">
              {schoolSettings.schoolName}
            </h1>
            <p className="text-sm italic mt-1">{schoolSettings.locationName}</p>
            <h3 className="font-bold text-lg uppercase mt-3 underline">
              LAPORAN REKAP KEHADIRAN INDIVIDUAL SISWA
            </h3>
            <p className="text-xs">
              Periode: {selectedMonthName} {selectedYear} • Tahun Ajaran {schoolSettings.academicYear}
            </p>
          </div>

          {/* Student Info Table */}
          <div className="mb-6">
            <table className="w-full text-sm font-sans border-none">
              <tbody>
                <tr>
                  <td className="font-bold w-32 py-1">Nama Siswa</td>
                  <td className="w-4">:</td>
                  <td className="font-black text-base">{selectedStudent.name}</td>
                  <td className="font-bold w-32 py-1">No. Absen</td>
                  <td className="w-4">:</td>
                  <td>{selectedStudent.no}</td>
                </tr>
                <tr>
                  <td className="font-bold py-1">NISN</td>
                  <td>:</td>
                  <td>{selectedStudent.nisn || '-'}</td>
                  <td className="font-bold py-1">Kelas</td>
                  <td>:</td>
                  <td>{schoolSettings.className}</td>
                </tr>
                <tr>
                  <td className="font-bold py-1">Jenis Kelamin</td>
                  <td>:</td>
                  <td>{selectedStudent.gender === 'L' ? 'Laki-Laki' : 'Perempuan'}</td>
                  <td className="font-bold py-1">% Kehadiran</td>
                  <td>:</td>
                  <td className="font-bold">{attendanceRate}%</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* Monthly Summary Table */}
          <table className="w-full text-center border-collapse border border-black text-xs mb-8">
            <thead>
              <tr className="bg-gray-200">
                <th className="border border-black p-2">Hadir (H)</th>
                <th className="border border-black p-2">Sakit (S)</th>
                <th className="border border-black p-2">Izin (I)</th>
                <th className="border border-black p-2">Alpa (A)</th>
                <th className="border border-black p-2">Total Hari Efektif</th>
                <th className="border border-black p-2">Persentase Kehadiran</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td className="border border-black p-2 font-bold">{hadiriCount} Hari</td>
                <td className="border border-black p-2 font-bold">{sakitCount} Hari</td>
                <td className="border border-black p-2 font-bold">{izinCount} Hari</td>
                <td className="border border-black p-2 font-bold">{alpaCount} Hari</td>
                <td className="border border-black p-2 font-bold">{filledDays} Hari</td>
                <td className="border border-black p-2 font-bold">{attendanceRate}%</td>
              </tr>
            </tbody>
          </table>

          {/* Signature Block */}
          <div className="flex justify-between text-xs mt-12 px-8">
            <div className="text-center">
              <p>Mengetahui,</p>
              <p className="font-bold">Kepala Sekolah</p>
              <div className="h-16"></div>
              <p className="font-black underline">{schoolSettings.principalName}</p>
              <p>NIP: {schoolSettings.principalNip || '-'}</p>
            </div>
            <div className="text-center">
              <p>{schoolSettings.locationName}, {schoolSettings.signatureDate}</p>
              <p className="font-bold">Wali Kelas {schoolSettings.className}</p>
              <div className="h-16"></div>
              <p className="font-black underline">{schoolSettings.teacherName}</p>
              <p>NIP: {schoolSettings.teacherNip || '-'}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
