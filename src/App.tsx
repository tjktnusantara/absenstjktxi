import React, { useState, useEffect } from 'react';
import {
  INITIAL_STUDENTS,
  INITIAL_SCHOOL_SETTINGS,
  MONTH_NAMES,
  generateSampleAttendance,
} from './data/initialData';
import { Student, SchoolSettings, AttendanceStatus, UserRole } from './types';
import { exportToCSV, exportRecapToWord, triggerPrint } from './utils/export';
import {
  subscribeSchoolSettings,
  saveSchoolSettingsToCloud,
  subscribeStudents,
  saveStudentToCloud,
  saveAllStudentsToCloud,
  deleteStudentFromCloud,
  clearAllStudentsFromCloud,
  subscribeAttendance,
  saveMonthAttendanceToCloud,
} from './lib/firebase';

// Components
import { BannerHeader } from './components/BannerHeader';
import { MonthlyRecapTable } from './components/MonthlyRecapTable';
import { DailyAttendance } from './components/DailyAttendance';
import { StudentRecapDetail } from './components/StudentRecapDetail';
import { StudentManagement } from './components/StudentManagement';
import { SettingsModal } from './components/SettingsModal';
import { WhatsAppReportModal } from './components/WhatsAppReportModal';
import { HomeroomMonthlyReport } from './components/HomeroomMonthlyReport';

// Icons
import {
  Table,
  CalendarCheck,
  Users,
  UserCheck,
  Settings,
  Download,
  Printer,
  School,
  Lock,
  ChevronLeft,
  ChevronRight,
  Clock,
  MessageSquare,
  FileText,
  LogOut,
  ShieldCheck,
  Code,
} from 'lucide-react';
import { PasswordPromptModal } from './components/PasswordPromptModal';
import { ConfirmationModal, ConfirmationConfig } from './components/ConfirmationModal';

export default function App() {
  const currentDate = new Date();
  const currentRealYear = currentDate.getFullYear();
  const currentRealMonth = currentDate.getMonth(); // 0-indexed
  const currentRealDay = currentDate.getDate();

  // State 1: Active Navigation Tab
  const [activeTab, setActiveTab] = useState<
    'rekap' | 'harian' | 'per_siswa' | 'laporan_walikelas' | 'siswa'
  >('rekap');

  // State 2: School Settings
  const [schoolSettings, setSchoolSettings] = useState<SchoolSettings>(() => {
    const saved = localStorage.getItem('sditqu_settings');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed.schoolName === 'SDITQu Seruway' || parsed.className === '4B') {
        return INITIAL_SCHOOL_SETTINGS;
      }
      return parsed;
    }
    return INITIAL_SCHOOL_SETTINGS;
  });

  // State 3: Students
  const [students, setStudents] = useState<Student[]>(() => {
    const saved = localStorage.getItem('sditqu_students');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (
        Array.isArray(parsed) &&
        parsed.some(
          (s) => s.name === 'ABDUL RAHMAN' || s.name === 'ZAHARA SRI WAHYUNI'
        )
      ) {
        return [];
      }
      return parsed;
    }
    return INITIAL_STUDENTS;
  });

  // State 4: Month & Year Selector (Default to current real-time month and year)
  const [selectedMonthIndex, setSelectedMonthIndex] = useState<number>(currentRealMonth);
  const [selectedYear, setSelectedYear] = useState<number>(currentRealYear);

  // State 5: Daily Attendance Day (Default to current real-time day)
  const [selectedDay, setSelectedDay] = useState<number>(currentRealDay);

  // Auto-switch helpers for month and year
  const handleNextMonth = () => {
    if (selectedMonthIndex === 11) {
      setSelectedMonthIndex(0);
      setSelectedYear((prev) => prev + 1);
    } else {
      setSelectedMonthIndex((prev) => prev + 1);
    }
  };

  const handlePrevMonth = () => {
    if (selectedMonthIndex === 0) {
      setSelectedMonthIndex(11);
      setSelectedYear((prev) => prev - 1);
    } else {
      setSelectedMonthIndex((prev) => prev - 1);
    }
  };

  const handleGoToCurrentMonth = () => {
    const today = new Date();
    setSelectedMonthIndex(today.getMonth());
    setSelectedYear(today.getFullYear());
    setSelectedDay(today.getDate());
  };

  // Ensure selectedDay is valid for the selected month/year
  useEffect(() => {
    const maxDays = new Date(selectedYear, selectedMonthIndex + 1, 0).getDate();
    if (selectedDay > maxDays) {
      setSelectedDay(maxDays);
    }
  }, [selectedMonthIndex, selectedYear]);

  // State 6: Attendance Data
  // Format: { [monthKey]: { [studentId]: { [day]: status } } }
  const [attendanceStore, setAttendanceStore] = useState<
    Record<string, Record<string, Record<number, AttendanceStatus>>>
  >(() => {
    const saved = localStorage.getItem('sditqu_attendance');
    if (saved) return JSON.parse(saved);

    // Default sample data for July 2026
    const monthKey = '2026_6';
    const sampleData = generateSampleAttendance(INITIAL_STUDENTS, 2026, 6);
    return { [monthKey]: sampleData };
  });

  // State 7: Settings Modal Open
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);

  // State 8: WhatsApp Report Modal Open
  const [isWaReportOpen, setIsWaReportOpen] = useState(false);

  // Multi-Level Role-Based Access Control ('guest' | 'guru' | 'admin')
  const [userRole, setUserRole] = useState<UserRole>('guest');

  // Reusable Password Prompt Modal State
  const [passwordModalConfig, setPasswordModalConfig] = useState<{
    isOpen: boolean;
    requiredLevel: 'guru' | 'admin';
    title?: string;
    description?: string;
    onSuccessAction?: (role: 'guru' | 'admin') => void;
  }>({
    isOpen: false,
    requiredLevel: 'guru',
  });

  // Global Confirmation Modal State for Destructive Actions
  const [confirmationConfig, setConfirmationConfig] = useState<
    ConfirmationConfig & { isOpen: boolean }
  >({
    isOpen: false,
    title: '',
    message: '',
    onConfirm: () => {},
  });

  const handleRequestConfirmation = (config: ConfirmationConfig) => {
    setConfirmationConfig({
      isOpen: true,
      title: config.title,
      message: config.message,
      confirmText: config.confirmText,
      cancelText: config.cancelText,
      variant: config.variant || 'danger',
      icon: config.icon || 'alert',
      onConfirm: config.onConfirm,
    });
  };

  const isPasswordRequired = schoolSettings.requirePassword !== false;
  const isAttendanceUnlocked = !isPasswordRequired || userRole === 'guru' || userRole === 'admin';
  const isAdminUnlocked = !isPasswordRequired || userRole === 'admin';

  const triggerAuthPrompt = (options: {
    requiredLevel: 'guru' | 'admin';
    title?: string;
    description?: string;
    onSuccess: (role: 'guru' | 'admin') => void;
  }) => {
    setPasswordModalConfig({
      isOpen: true,
      requiredLevel: options.requiredLevel,
      title: options.title,
      description: options.description,
      onSuccessAction: options.onSuccess,
    });
  };

  const handleOpenWaReport = () => {
    if (!isAttendanceUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'guru',
        title: 'Otorisasi Kirim Laporan WA',
        description: 'Masukkan PIN Guru atau Password Admin untuk membuka Laporan WhatsApp.',
        onSuccess: (role) => {
          setUserRole(role);
          setIsWaReportOpen(true);
        },
      });
    } else {
      setIsWaReportOpen(true);
    }
  };

  const handleOpenSettings = () => {
    if (!isAdminUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'admin',
        title: 'Buka Pengaturan (Level Admin)',
        description: 'Pengaturan sekolah & manajemen password memerlukan otorisasi Level Admin.',
        onSuccess: (role) => {
          setUserRole(role);
          setIsSettingsOpen(true);
        },
      });
    } else {
      setIsSettingsOpen(true);
    }
  };

  const handleTabClick = (
    tabKey: 'rekap' | 'harian' | 'per_siswa' | 'laporan_walikelas' | 'siswa'
  ) => {
    if (tabKey === 'laporan_walikelas' && !isAdminUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'admin',
        title: 'Buka Laporan Wali Kelas (Wajib Login Admin)',
        description: 'Laporan Bulanan Wali Kelas berisi rekapitulasi data resmi dan evaluasi bulanan yang dilindungi. Masukkan Password Admin untuk mengakses.',
        onSuccess: (role) => {
          setUserRole(role);
          setActiveTab('laporan_walikelas');
        },
      });
      return;
    }
    if (tabKey === 'siswa' && !isAdminUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'admin',
        title: 'Buka Database Siswa (Level Admin)',
        description: 'Password Guru hanya untuk absensi. Masukkan Password Admin untuk membuka Database Siswa.',
        onSuccess: (role) => {
          setUserRole(role);
          setActiveTab('siswa');
        },
      });
      return;
    }
    setActiveTab(tabKey);
  };

  const handleLogout = () => {
    handleRequestConfirmation({
      title: 'Konfirmasi Keluar (Logout)',
      message: `Apakah Anda yakin ingin keluar dari sesi login ${userRole === 'admin' ? 'Admin' : 'Guru'}? Mode pengeditan dan menu khusus akan terkunci kembali.`,
      confirmText: 'Ya, Keluar',
      cancelText: 'Batal',
      variant: 'danger',
      icon: 'alert',
      onConfirm: () => {
        setUserRole('guest');
        if (activeTab === 'laporan_walikelas' || activeTab === 'siswa') {
          setActiveTab('rekap');
        }
      },
    });
  };

  const handleExportCSVClick = () => {
    const doExport = () => {
      exportToCSV(
        students,
        schoolSettings,
        currentMonthName,
        selectedYear,
        activeAttendanceData,
        daysInMonth
      );
    };

    if (!isAttendanceUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'guru',
        title: 'Otorisasi Export Excel',
        description: 'Masukkan PIN Guru atau Password Admin untuk mendownload file rekap.',
        onSuccess: (role) => {
          setUserRole(role);
          doExport();
        },
      });
    } else {
      doExport();
    }
  };

  const handlePrintClick = () => {
    const doPrint = () => {
      triggerPrint();
    };

    if (!isAttendanceUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'guru',
        title: 'Otorisasi Cetak Laporan',
        description: 'Masukkan PIN Guru atau Password Admin untuk mencetak laporan poster.',
        onSuccess: (role) => {
          setUserRole(role);
          doPrint();
        },
      });
    } else {
      doPrint();
    }
  };

  // If user role is revoked or not admin while viewing admin tabs, redirect to rekap
  useEffect(() => {
    if (!isAdminUnlocked && (activeTab === 'siswa' || activeTab === 'laporan_walikelas')) {
      setActiveTab('rekap');
    }
  }, [isAdminUnlocked, activeTab]);

  // Sync with Firestore Realtime listeners
  useEffect(() => {
    const unsubscribeSettings = subscribeSchoolSettings((data) => {
      setSchoolSettings(data);
    }, schoolSettings);

    const unsubscribeStudents = subscribeStudents((data) => {
      setStudents(data);
    }, students);

    const unsubscribeAttendance = subscribeAttendance((data) => {
      setAttendanceStore(data);
    }, attendanceStore);

    return () => {
      unsubscribeSettings();
      unsubscribeStudents();
      unsubscribeAttendance();
    };
  }, []);

  // Sync to local storage as offline cache
  useEffect(() => {
    localStorage.setItem('sditqu_settings', JSON.stringify(schoolSettings));
  }, [schoolSettings]);

  useEffect(() => {
    localStorage.setItem('sditqu_students', JSON.stringify(students));
  }, [students]);

  useEffect(() => {
    localStorage.setItem('sditqu_attendance', JSON.stringify(attendanceStore));
  }, [attendanceStore]);

  // Current Month Key
  const currentMonthKey = `${selectedYear}_${selectedMonthIndex}`;
  const currentMonthName = MONTH_NAMES[selectedMonthIndex];

  // Get active attendance data for selected month/year
  const activeAttendanceData =
    attendanceStore[currentMonthKey] ||
    generateSampleAttendance(students, selectedYear, selectedMonthIndex);

  // Helper to update a single attendance cell
  const handleUpdateStatus = (
    studentId: string,
    day: number,
    status: AttendanceStatus
  ) => {
    setAttendanceStore((prevStore) => {
      const monthData = prevStore[currentMonthKey] || activeAttendanceData;
      const currentRecords: Record<string, Record<number, AttendanceStatus>> = {};

      students.forEach((s) => {
        currentRecords[s.id] = monthData[s.id] ? { ...monthData[s.id] } : {};
      });

      if (!currentRecords[studentId]) {
        currentRecords[studentId] = {};
      }
      currentRecords[studentId][day] = status;

      const updatedStore = {
        ...prevStore,
        [currentMonthKey]: currentRecords,
      };

      // Save to Firestore Realtime
      saveMonthAttendanceToCloud(currentMonthKey, currentRecords);
      return updatedStore;
    });
  };

  // Helper to quick mark entire day for all students
  const handleQuickMarkDay = (day: number, status: AttendanceStatus) => {
    setAttendanceStore((prevStore) => {
      const monthData = prevStore[currentMonthKey] || activeAttendanceData;
      const currentRecords: Record<string, Record<number, AttendanceStatus>> = {};

      students.forEach((student) => {
        const studentDays = monthData[student.id] ? { ...monthData[student.id] } : {};
        studentDays[day] = status;
        currentRecords[student.id] = studentDays;
      });

      const updatedStore = {
        ...prevStore,
        [currentMonthKey]: currentRecords,
      };

      // Save to Firestore Realtime
      saveMonthAttendanceToCloud(currentMonthKey, currentRecords);
      return updatedStore;
    });
  };

  // Helper to reset attendance data for selected month (Admin Only)
  const handleResetMonthAttendance = () => {
    if (!isAdminUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'admin',
        title: 'Otorisasi Reset Absensi Bulan Ini',
        description: 'Hanya Admin yang memiliki akses untuk mengosongkan / mereset data absensi satu bulan penuh.',
        onSuccess: (role) => {
          setUserRole(role);
          handleResetMonthAttendance();
        },
      });
      return;
    }

    const clearedRecords: Record<string, Record<number, AttendanceStatus>> = {};
    const days = new Date(selectedYear, selectedMonthIndex + 1, 0).getDate();

    students.forEach((student) => {
      clearedRecords[student.id] = {};
      for (let d = 1; d <= days; d++) {
        clearedRecords[student.id][d] = '-';
      }
    });

    setAttendanceStore((prevStore) => ({
      ...prevStore,
      [currentMonthKey]: clearedRecords,
    }));

    // Save cleared state to Firestore Realtime
    saveMonthAttendanceToCloud(currentMonthKey, clearedRecords);
  };

  // Helper to reset attendance for a specific day
  const handleResetDayAttendance = (day: number) => {
    setAttendanceStore((prevStore) => {
      const monthData = prevStore[currentMonthKey] || activeAttendanceData;
      const currentRecords: Record<string, Record<number, AttendanceStatus>> = {};

      students.forEach((student) => {
        const studentDays = monthData[student.id] ? { ...monthData[student.id] } : {};
        studentDays[day] = '-';
        currentRecords[student.id] = studentDays;
      });

      const updatedStore = {
        ...prevStore,
        [currentMonthKey]: currentRecords,
      };

      // Save to Firestore Realtime
      saveMonthAttendanceToCloud(currentMonthKey, currentRecords);
      return updatedStore;
    });
  };

  // Student CRUD handlers
  const handleAddStudent = (newS: Omit<Student, 'id'>) => {
    const id = Date.now().toString();
    const studentWithId = { ...newS, id };
    setStudents((prev) => [...prev, studentWithId]);
    saveStudentToCloud(studentWithId);
  };

  const handleEditStudent = (updatedS: Student) => {
    setStudents((prev) =>
      prev.map((s) => (s.id === updatedS.id ? updatedS : s))
    );
    saveStudentToCloud(updatedS);
  };

  const handleDeleteStudent = (id: string) => {
    setStudents((prev) => prev.filter((s) => s.id !== id));
    deleteStudentFromCloud(id);
  };

  const handleResetStudents = () => {
    setStudents(INITIAL_STUDENTS);
    saveAllStudentsToCloud(INITIAL_STUDENTS);
    localStorage.removeItem('sditqu_students');
  };

  const handleClearAllStudents = () => {
    setStudents([]);
    localStorage.removeItem('sditqu_students');
    clearAllStudentsFromCloud();
  };

  const handleSetStudents = (newList: Student[]) => {
    setStudents(newList);
    if (newList.length === 0) {
      localStorage.removeItem('sditqu_students');
      clearAllStudentsFromCloud();
    } else {
      localStorage.setItem('sditqu_students', JSON.stringify(newList));
      saveAllStudentsToCloud(newList);
    }
  };

  const handleSaveSettings = async (updatedSettings: SchoolSettings) => {
    setSchoolSettings(updatedSettings);
    return await saveSchoolSettingsToCloud(updatedSettings);
  };

  const handleRestoreBackup = (data: {
    schoolSettings: SchoolSettings;
    students: Student[];
    attendanceStore: Record<string, Record<string, Record<number, AttendanceStatus>>>;
  }) => {
    if (data.schoolSettings) {
      setSchoolSettings(data.schoolSettings);
      saveSchoolSettingsToCloud(data.schoolSettings);
    }
    if (data.students && Array.isArray(data.students)) {
      setStudents(data.students);
      saveAllStudentsToCloud(data.students);
    }
    if (data.attendanceStore) {
      setAttendanceStore(data.attendanceStore);
      Object.entries(data.attendanceStore).forEach(([mKey, records]) => {
        saveMonthAttendanceToCloud(mKey, records);
      });
    }
  };

  const daysInMonth = new Date(selectedYear, selectedMonthIndex + 1, 0).getDate();

  const handleExportWordClick = () => {
    if (!isAdminUnlocked) {
      triggerAuthPrompt({
        requiredLevel: 'admin',
        title: 'Export Word Dilindungi',
        description: 'Masukkan Password Admin untuk mengunduh rekap Word.',
        onSuccess: () => {
          exportRecapToWord(
            students,
            schoolSettings,
            currentMonthName,
            selectedYear,
            activeAttendanceData,
            daysInMonth
          );
        },
      });
      return;
    }

    exportRecapToWord(
      students,
      schoolSettings,
      currentMonthName,
      selectedYear,
      activeAttendanceData,
      daysInMonth
    );
  };

  return (
    <div className="min-h-screen bg-slate-100 text-slate-800 font-sans pb-12 selection:bg-yellow-300 selection:text-slate-900">
      {/* Top Application Navigation Bar (Hidden in Print Mode) */}
      <header className="bg-gradient-to-r from-blue-950 via-blue-900 to-indigo-950 text-white shadow-xl sticky top-0 z-40 border-b-2 border-yellow-400 print:hidden">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex flex-wrap items-center justify-between gap-3">
          {/* Logo & School Name */}
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-yellow-400 text-blue-950 rounded-2xl flex items-center justify-center font-black shadow-lg border-2 border-white">
              <School className="w-6 h-6" />
            </div>
            <div>
              <div className="font-black text-sm sm:text-base tracking-wide text-yellow-300 uppercase">
                {schoolSettings.schoolName}
              </div>
              <div className="text-[11px] text-blue-200 font-medium">
                Absensi Digital Kelas {schoolSettings.className} • Multi-Level Access
              </div>
            </div>
          </div>

          {/* Controls: Month/Year Selector & Export / Print / Settings */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Automatic Month & Year Navigation Control */}
            <div className="flex items-center gap-1 bg-blue-900/90 p-1 rounded-2xl border border-blue-400/50 text-xs font-bold shadow-inner">
              <button
                onClick={handlePrevMonth}
                className="p-1.5 hover:bg-blue-800 text-yellow-300 hover:text-white rounded-xl transition-all active:scale-95"
                title="Bulan Sebelumnya (Otomatis ganti tahun jika lewat Januari)"
              >
                <ChevronLeft className="w-4 h-4" />
              </button>

              <select
                value={selectedMonthIndex}
                onChange={(e) => setSelectedMonthIndex(Number(e.target.value))}
                className="bg-transparent text-white font-black focus:outline-none cursor-pointer py-1 px-1.5 text-xs sm:text-sm"
              >
                {MONTH_NAMES.map((name, idx) => (
                  <option key={name} value={idx} className="text-slate-900 font-bold">
                    {name}
                  </option>
                ))}
              </select>

              <select
                value={selectedYear}
                onChange={(e) => setSelectedYear(Number(e.target.value))}
                className="bg-transparent text-yellow-300 font-black focus:outline-none cursor-pointer py-1 px-1.5 text-xs sm:text-sm"
              >
                {Array.from({ length: 11 }, (_, i) => currentRealYear - 5 + i).map((y) => (
                  <option key={y} value={y} className="text-slate-900 font-bold">
                    {y}
                  </option>
                ))}
              </select>

              <button
                onClick={handleNextMonth}
                className="p-1.5 hover:bg-blue-800 text-yellow-300 hover:text-white rounded-xl transition-all active:scale-95"
                title="Bulan Berikutnya (Otomatis ganti tahun jika lewat Desember)"
              >
                <ChevronRight className="w-4 h-4" />
              </button>

              <button
                onClick={handleGoToCurrentMonth}
                className="flex items-center gap-1 bg-yellow-400 hover:bg-yellow-300 text-blue-950 px-2 py-1 rounded-xl text-[11px] font-black transition-all active:scale-95 ml-1 shadow-sm"
                title="Kembali ke Bulan & Tahun Saat Ini (Real-time)"
              >
                <Clock className="w-3 h-3" />
                <span className="hidden xs:inline">Bulan Ini</span>
              </button>
            </div>

            {/* Kirim Laporan WA Kehadiran Button */}
            <button
              onClick={handleOpenWaReport}
              className="flex items-center gap-1.5 bg-gradient-to-r from-emerald-600 to-teal-700 hover:from-emerald-700 hover:to-teal-800 active:scale-95 text-white text-xs font-black px-3.5 py-2 rounded-xl shadow-md transition-all ring-2 ring-emerald-300/70"
              title="Kirim Laporan Kehadiran Ke Group WhatsApp Orang Tua"
            >
              <MessageSquare className="w-4 h-4 text-emerald-200" />
              <span className="hidden md:inline">Kirim Laporan WA Kehadiran</span>
              <span className="md:hidden inline">Laporan WA</span>
            </button>

            {/* Export CSV Button (Admin Only) */}
            {isAdminUnlocked && (
              <button
                onClick={handleExportCSVClick}
                className="flex items-center gap-1.5 bg-emerald-700 hover:bg-emerald-600 text-white text-xs font-extrabold px-3 py-2 rounded-xl shadow border border-emerald-400/50 transition-all active:scale-95"
                title="Download Excel / CSV"
              >
                <Download className="w-3.5 h-3.5 text-yellow-300" />
                <span className="hidden sm:inline">Export Excel</span>
              </button>
            )}

            {/* Export Word Button (Admin Only) */}
            {isAdminUnlocked && (
              <button
                onClick={handleExportWordClick}
                className="flex items-center gap-1.5 bg-blue-700 hover:bg-blue-600 text-white text-xs font-extrabold px-3 py-2 rounded-xl shadow border border-blue-400/50 transition-all active:scale-95"
                title="Download Rekap Microsoft Word (.doc)"
              >
                <Download className="w-3.5 h-3.5 text-yellow-300" />
                <span className="hidden sm:inline">Export Word</span>
              </button>
            )}

            {/* Print Poster Button (Admin Only) */}
            {isAdminUnlocked && (
              <button
                onClick={handlePrintClick}
                className="flex items-center gap-1.5 bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black px-3 py-2 rounded-xl shadow border border-amber-300 transition-all active:scale-95"
                title="Cetak Laporan Poster / Simpan PDF"
              >
                <Printer className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">Cetak / PDF</span>
              </button>
            )}

            {/* Settings Button (Admin Only) */}
            <button
              onClick={handleOpenSettings}
              className={`p-2 rounded-xl border shadow transition-all flex items-center gap-1.5 ${
                isAdminUnlocked
                  ? 'bg-blue-800 hover:bg-blue-700 text-white border-blue-400/50'
                  : 'bg-slate-800 hover:bg-slate-700 text-yellow-300 border-slate-600'
              }`}
              title={
                !isAdminUnlocked
                  ? 'Pengaturan dilindungi Level Admin. Klik untuk memasukkan Password Admin'
                  : 'Pengaturan Sekolah & Manajemen Password'
              }
            >
              <Settings className="w-4 h-4" />
              {!isAdminUnlocked && <Lock className="w-3 h-3 text-yellow-400" />}
            </button>

            {/* Tombol Keluar (Hanya terlihat saat Login PIN Guru / Admin) */}
            {userRole !== 'guest' && (
              <button
                onClick={handleLogout}
                className="flex items-center gap-1.5 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white text-xs font-black px-3 py-2 rounded-xl shadow-md border border-red-300/50 ring-2 ring-red-400/40 transition-all active:scale-95 cursor-pointer"
                title={`Keluar dari Sesi Login (${userRole === 'admin' ? 'Admin' : 'Guru'})`}
              >
                <LogOut className="w-3.5 h-3.5 text-yellow-300" />
                <span className="hidden xs:inline">Keluar</span>
                <span className="text-[10px] bg-red-800/80 px-1.5 py-0.5 rounded font-extrabold uppercase text-yellow-200">
                  {userRole === 'admin' ? 'Admin' : 'Guru'}
                </span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Container */}
      <main className="max-w-7xl mx-auto px-3 sm:px-6 pt-4">
        {/* Poster Style Banner Header (Hidden when printing) */}
        <div className="print:hidden">
          <BannerHeader
            settings={schoolSettings}
            selectedMonth={currentMonthName}
            selectedYear={selectedYear}
            userRole={userRole}
            onLogout={handleLogout}
          />
        </div>

        {/* Navigation Tabs Bar (Hidden in Print Mode) */}
        <div className="mb-6 flex items-center gap-2 overflow-x-auto pb-1 print:hidden">
          <button
            onClick={() => handleTabClick('rekap')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all whitespace-nowrap shadow-sm ${
              activeTab === 'rekap'
                ? 'bg-blue-900 text-white ring-2 ring-yellow-400 shadow-md'
                : 'bg-white text-slate-700 hover:bg-blue-50 border border-slate-200'
            }`}
          >
            <Table className="w-4 h-4 text-yellow-300" />
            Rekap Bulanan (Matriks)
          </button>

          <button
            onClick={() => handleTabClick('harian')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all whitespace-nowrap shadow-sm ${
              activeTab === 'harian'
                ? 'bg-emerald-700 text-white ring-2 ring-emerald-300 shadow-md'
                : 'bg-white text-slate-700 hover:bg-emerald-50 border border-slate-200'
            }`}
          >
            <CalendarCheck className="w-4 h-4 text-yellow-200" />
            Input Absensi Harian
          </button>

          <button
            onClick={() => handleTabClick('per_siswa')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all whitespace-nowrap shadow-sm ${
              activeTab === 'per_siswa'
                ? 'bg-indigo-900 text-white ring-2 ring-indigo-300 shadow-md'
                : 'bg-white text-slate-700 hover:bg-indigo-50 border border-slate-200'
            }`}
          >
            <UserCheck className="w-4 h-4 text-yellow-300" />
            Rekap Per Siswa
          </button>

          {/* Tab: Laporan Bulanan Wali Kelas (Wajib Login Admin) */}
          <button
            onClick={() => handleTabClick('laporan_walikelas')}
            className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all whitespace-nowrap shadow-sm ${
              activeTab === 'laporan_walikelas'
                ? 'bg-amber-600 text-white ring-2 ring-amber-300 shadow-md'
                : 'bg-white text-slate-700 hover:bg-amber-50 border border-slate-200'
            }`}
            title={
              isAdminUnlocked
                ? 'Laporan Bulanan Wali Kelas (Sesi Admin Aktif)'
                : 'Laporan Bulanan Wali Kelas (Wajib Login Admin)'
            }
          >
            <FileText className="w-4 h-4 text-yellow-300" />
            <span>Laporan Wali Kelas</span>
            {!isAdminUnlocked && isPasswordRequired && (
              <Lock className="w-3.5 h-3.5 text-amber-600" />
            )}
          </button>

          {/* Database Siswa Tab (Visible Only for Admin) */}
          {isAdminUnlocked && (
            <button
              onClick={() => handleTabClick('siswa')}
              className={`flex items-center gap-2 px-4 py-2.5 rounded-xl font-extrabold text-xs sm:text-sm transition-all whitespace-nowrap shadow-sm ${
                activeTab === 'siswa'
                  ? 'bg-slate-800 text-white ring-2 ring-slate-400 shadow-md'
                  : 'bg-white text-slate-700 hover:bg-slate-100 border border-slate-200'
              }`}
              title="Kelola Master Data Siswa"
            >
              <Users className="w-4 h-4 text-blue-400" />
              <span>Database Siswa ({students.length})</span>
            </button>
          )}
        </div>

        {/* Tab 1: Rekap Laporan Bulanan (Table Matrix matched with poster) */}
        {activeTab === 'rekap' && (
          <MonthlyRecapTable
            students={students}
            schoolSettings={schoolSettings}
            selectedMonthIndex={selectedMonthIndex}
            selectedMonthName={currentMonthName}
            selectedYear={selectedYear}
            attendanceData={activeAttendanceData}
            onUpdateStatus={handleUpdateStatus}
            onQuickMarkDay={handleQuickMarkDay}
            onResetMonthAttendance={handleResetMonthAttendance}
            isUnlocked={isAttendanceUnlocked}
            isAdminUnlocked={isAdminUnlocked}
            onUnlockSession={(role) => setUserRole(role || 'guru')}
          />
        )}

        {/* Tab 2: Input Absensi Harian */}
        {activeTab === 'harian' && (
          <DailyAttendance
            students={students}
            schoolSettings={schoolSettings}
            selectedYear={selectedYear}
            selectedMonthIndex={selectedMonthIndex}
            selectedDay={selectedDay}
            setSelectedDay={setSelectedDay}
            attendanceData={activeAttendanceData}
            onUpdateStatus={handleUpdateStatus}
            onQuickMarkDay={handleQuickMarkDay}
            onResetMonthAttendance={handleResetMonthAttendance}
            onResetDayAttendance={handleResetDayAttendance}
            isUnlocked={isAttendanceUnlocked}
            isAdminUnlocked={isAdminUnlocked}
            onUnlockSession={(role) => setUserRole(role || 'guru')}
            onLockSession={() => setUserRole('guest')}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onGoToCurrentMonth={handleGoToCurrentMonth}
            onRequestConfirmation={handleRequestConfirmation}
          />
        )}

        {/* Tab 3: Rekap Detail Per Siswa */}
        {activeTab === 'per_siswa' && (
          <StudentRecapDetail
            students={students}
            schoolSettings={schoolSettings}
            selectedMonthIndex={selectedMonthIndex}
            selectedMonthName={currentMonthName}
            selectedYear={selectedYear}
            attendanceStore={attendanceStore}
            activeAttendanceData={activeAttendanceData}
            onUpdateStatus={handleUpdateStatus}
            isUnlocked={isAttendanceUnlocked}
            onUnlockSession={(role) => setUserRole(role || 'guru')}
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onGoToCurrentMonth={handleGoToCurrentMonth}
          />
        )}

        {/* Tab 4: Laporan Bulanan Wali Kelas (Dilindungi Level Admin) */}
        {activeTab === 'laporan_walikelas' && (
          <HomeroomMonthlyReport
            students={students}
            schoolSettings={schoolSettings}
            selectedMonthIndex={selectedMonthIndex}
            selectedMonthName={currentMonthName}
            selectedYear={selectedYear}
            attendanceData={activeAttendanceData}
            isUnlocked={isAttendanceUnlocked}
            isAdminUnlocked={isAdminUnlocked}
            onUnlockSession={() =>
              triggerAuthPrompt({
                requiredLevel: 'admin',
                title: 'Buka Laporan Wali Kelas (Wajib Login Admin)',
                description: 'Laporan Wali Kelas memerlukan otorisasi Level Admin. Masukkan Password Admin untuk melanjutkan.',
                onSuccess: (role) => setUserRole(role),
              })
            }
            onPrevMonth={handlePrevMonth}
            onNextMonth={handleNextMonth}
            onGoToCurrentMonth={handleGoToCurrentMonth}
            onUpdateSchoolSettings={handleSaveSettings}
            onRequestConfirmation={handleRequestConfirmation}
          />
        )}

        {/* Tab 5: Kelola Siswa / Database Siswa (Admin Protected) */}
        {activeTab === 'siswa' && isAdminUnlocked && (
          <StudentManagement
            students={students}
            onAddStudent={handleAddStudent}
            onEditStudent={handleEditStudent}
            onDeleteStudent={handleDeleteStudent}
            onResetStudents={handleResetStudents}
            onSetStudents={handleSetStudents}
            onClearAllStudents={handleClearAllStudents}
            schoolSettings={schoolSettings}
            isUnlocked={isAdminUnlocked}
            onUnlockSession={(role) => setUserRole(role || 'admin')}
            onRequestConfirmation={handleRequestConfirmation}
            selectedDay={selectedDay}
            selectedMonthIndex={selectedMonthIndex}
            selectedYear={selectedYear}
            activeAttendanceData={activeAttendanceData}
            attendanceStore={attendanceStore}
          />
        )}
      </main>

      {/* Settings Modal (Admin Only) */}
      <SettingsModal
        settings={schoolSettings}
        students={students}
        attendanceStore={attendanceStore}
        isOpen={isSettingsOpen}
        onClose={() => setIsSettingsOpen(false)}
        onSave={handleSaveSettings}
        onRestoreBackup={handleRestoreBackup}
        onRequestConfirmation={handleRequestConfirmation}
      />

      {/* WhatsApp Report Modal */}
      <WhatsAppReportModal
        isOpen={isWaReportOpen}
        onClose={() => setIsWaReportOpen(false)}
        students={students}
        schoolSettings={schoolSettings}
        selectedDay={selectedDay}
        selectedMonthIndex={selectedMonthIndex}
        selectedYear={selectedYear}
        attendanceData={activeAttendanceData}
        attendanceStore={attendanceStore}
      />

      {/* Global Confirmation Modal for Destructive Actions */}
      <ConfirmationModal
        isOpen={confirmationConfig.isOpen}
        onClose={() =>
          setConfirmationConfig((prev) => ({ ...prev, isOpen: false }))
        }
        title={confirmationConfig.title}
        message={confirmationConfig.message}
        confirmText={confirmationConfig.confirmText}
        cancelText={confirmationConfig.cancelText}
        variant={confirmationConfig.variant}
        icon={confirmationConfig.icon}
        onConfirm={confirmationConfig.onConfirm}
      />

      {/* Global Configurable Password Unlock Modal */}
      <PasswordPromptModal
        isOpen={passwordModalConfig.isOpen}
        onClose={() => {
          setPasswordModalConfig((prev) => ({ ...prev, isOpen: false }));
        }}
        onSuccess={(role) => {
          setPasswordModalConfig((prev) => ({ ...prev, isOpen: false }));
          if (passwordModalConfig.onSuccessAction) {
            passwordModalConfig.onSuccessAction(role);
          } else {
            setUserRole(role);
          }
        }}
        guruPassword={schoolSettings.attendancePassword || '1234'}
        adminPassword={schoolSettings.adminPassword || 'admin'}
        requiredLevel={passwordModalConfig.requiredLevel}
        title={passwordModalConfig.title}
        description={passwordModalConfig.description}
      />

      {/* Footer Notice & Creator Info */}
      <footer className="mt-10 mb-6 text-center text-xs text-slate-500 print:hidden flex flex-col items-center justify-center gap-2">
        <div className="inline-flex items-center gap-2 bg-white/90 hover:bg-white text-slate-700 font-medium px-4 py-2 rounded-full border border-slate-200 shadow-xs transition-all">
          <Code className="w-3.5 h-3.5 text-blue-600" />
          <span>Aplikasi Absensi Siswa • created by <strong className="text-slate-900 font-bold">DEDI SAPUTRA, ST</strong></span>
        </div>
        <p className="text-[11px] text-slate-400">
          {schoolSettings.schoolName} — Kelas {schoolSettings.className} • Tahun Pelajaran {schoolSettings.academicYear}
        </p>
      </footer>

      {/* Print Footer Notice (Visible only when printing) */}
      <footer className="hidden print:block text-center text-[10px] text-slate-500 mt-4 border-t pt-2">
        Dokumen Laporan Absensi Siswa Resmi {schoolSettings.schoolName} Kelas {schoolSettings.className} • Tahun Pelajaran {schoolSettings.academicYear}
      </footer>
    </div>
  );
}
