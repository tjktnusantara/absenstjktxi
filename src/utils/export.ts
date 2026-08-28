import { Student, SchoolSettings, HomeroomMonthlyReportData } from '../types';

/**
 * Export Monthly Attendance Recap to CSV
 */
export function exportToCSV(
  students: Student[],
  schoolSettings: SchoolSettings,
  selectedMonthName: string,
  selectedYear: number,
  attendanceData: Record<string, Record<number, 'H' | 'A' | 'S' | 'I' | '-'>>,
  daysInMonth: number
) {
  let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';

  // Title header
  csvContent += `REKAP ABSENSI SISWA KELAS ${schoolSettings.className}\n`;
  csvContent += `${schoolSettings.schoolName} - ${schoolSettings.foundationName}\n`;
  csvContent += `BULAN: ${selectedMonthName} ${selectedYear}\n\n`;

  // Table Headers
  const headerDays = Array.from({ length: daysInMonth }, (_, i) => i + 1).join(',');
  csvContent += `NO,NAMA SISWA,JENIS KELAMIN,WA ORANG TUA,ALAMAT,CATATAN,${headerDays},HADIR,ALPA,SAKIT,IZIN,PERSENTASE\n`;

  // Rows
  students.forEach((s) => {
    const studentData = attendanceData[s.id] || {};
    let countH = 0;
    let countA = 0;
    let countS = 0;
    let countI = 0;
    let totalActiveDays = 0;

    const daysStatuses = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = i + 1;
      const status = studentData[dayNum] || '-';
      if (status === 'H') countH++;
      if (status === 'A') countA++;
      if (status === 'S') countS++;
      if (status === 'I') countI++;
      if (status !== '-') totalActiveDays++;
      return status;
    }).join(',');

    const pct = totalActiveDays > 0 ? Math.round((countH / totalActiveDays) * 100) : 0;

    // Escaped text values
    const cleanName = `"${s.name.replace(/"/g, '""')}"`;
    const cleanWa = `"${(s.parentWhatsapp || '').replace(/"/g, '""')}"`;
    const cleanAddress = `"${(s.address || '').replace(/"/g, '""')}"`;
    const cleanNote = `"${(s.note || '').replace(/"/g, '""')}"`;

    csvContent += `${s.no},${cleanName},${s.gender},${cleanWa},${cleanAddress},${cleanNote},${daysStatuses},${countH},${countA},${countS},${countI},${pct}%\n`;
  });

  const encodedUri = encodeURI(csvContent);
  const link = document.createElement('a');
  link.setAttribute('href', encodedUri);
  link.setAttribute(
    'download',
    `Rekap_Absensi_Kelas_${schoolSettings.className}_${selectedMonthName}_${selectedYear}.csv`
  );
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Trigger Native Browser Print Dialog (With option to Save as PDF)
 */
export function triggerPrint() {
  window.print();
}

/**
 * Helper to download a string as a Word file (.doc)
 */
function downloadWordDoc(htmlContent: string, fileName: string) {
  const fileHeader = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" 
      xmlns:w="urn:schemas-microsoft-com:office:word" 
      xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="utf-8">
<!--[if gte mso 9]>
<xml>
<w:WordDocument>
<w:View>Print</w:View>
<w:Zoom>100</w:Zoom>
<w:DoNotOptimizeForBrowser/>
</w:WordDocument>
</xml>
<![endif]-->
<style>
@page {
  size: 21.0cm 29.7cm;
  margin: 1.5cm 1.5cm 1.5cm 1.5cm;
  mso-page-orientation: portrait;
}
@page Landscape {
  size: 29.7cm 21.0cm;
  margin: 1.2cm 1.2cm 1.2cm 1.2cm;
  mso-page-orientation: landscape;
}
body {
  font-family: 'Arial', 'Calibri', 'Times New Roman', sans-serif;
  font-size: 11pt;
  line-height: 1.35;
  color: #000000;
}
.page-title {
  text-align: center;
  font-size: 13pt;
  font-weight: bold;
  text-decoration: underline;
  margin-bottom: 14px;
  text-transform: uppercase;
}
.meta-table {
  width: 100%;
  border-collapse: collapse;
  margin-bottom: 12px;
}
.meta-table td {
  padding: 2px 0;
  font-size: 10.5pt;
  vertical-align: top;
}
.dotted-value {
  border-bottom: 1px dotted #000000;
  display: inline-block;
  min-width: 120px;
  padding-bottom: 1px;
}
.section-item {
  margin-bottom: 8px;
  font-size: 10.5pt;
}
.subgrid {
  width: 100%;
  border-collapse: collapse;
  margin-top: 3px;
  margin-bottom: 4px;
}
.subgrid td {
  padding: 2px 4px;
  font-size: 10pt;
  vertical-align: top;
}
.sign-table {
  width: 100%;
  border-collapse: collapse;
  margin-top: 24px;
}
.sign-table td {
  text-align: center;
  font-size: 10.5pt;
  vertical-align: top;
}
.table-data {
  width: 100%;
  border-collapse: collapse;
  margin-top: 10px;
}
.table-data th, .table-data td {
  border: 1px solid #000000;
  padding: 4px 5px;
  font-size: 9pt;
  text-align: center;
}
.table-data th {
  background-color: #f0f0f0;
  font-weight: bold;
}
</style>
</head>
<body>
${htmlContent}
</body>
</html>`;

  const blob = new Blob(['\uFEFF' + fileHeader], {
    type: 'application/msword;charset=utf-8',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName.endsWith('.doc') ? fileName : `${fileName}.doc`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * Export Homeroom Teacher Monthly Report to Microsoft Word (.doc)
 */
export function exportHomeroomReportToWord(
  formData: HomeroomMonthlyReportData,
  schoolSettings: SchoolSettings,
  attendanceAnalytics?: {
    perfectStudentsCount?: number;
    overallPercentage?: string;
    absentStudentsCount?: number;
    sickStudentsCount?: number;
    permissionStudentsCount?: number;
  }
) {
  const schoolName = schoolSettings.schoolName || formData.schoolName || 'SMKS NUSANTARA 1 CIPUTAT';
  const homeroomTeacher = schoolSettings.teacherName || formData.homeroomTeacher || 'Wali Kelas';
  const classLeader = schoolSettings.classLeader || formData.classLeader || '-';
  const majorClass = schoolSettings.className || formData.majorClass || 'X TJKT 3';
  const month = formData.month || 'Agustus 2026';
  const perfectCount = attendanceAnalytics?.perfectStudentsCount ?? 0;
  const absentCount = attendanceAnalytics?.absentStudentsCount ?? 0;
  const sickCount = attendanceAnalytics?.sickStudentsCount ?? 0;
  const permissionCount = attendanceAnalytics?.permissionStudentsCount ?? 0;

  const html = `
  <div class="page-title">LAPORAN BULANAN WALI KELAS</div>

  <table class="meta-table">
    <tr>
      <td style="width: 18%;">Nama Sekolah</td>
      <td style="width: 2%;">:</td>
      <td style="width: 35%; font-weight: bold;">${schoolName}</td>
      <td style="width: 18%;">Jurusan/Kelas</td>
      <td style="width: 2%;">:</td>
      <td style="width: 25%; font-weight: bold;">${majorClass}</td>
    </tr>
    <tr>
      <td>Nama Wali Kelas</td>
      <td>:</td>
      <td><span class="dotted-value">${homeroomTeacher}</span></td>
      <td>Bulan</td>
      <td>:</td>
      <td><span class="dotted-value">${month}</span></td>
    </tr>
    <tr>
      <td>Ketua Kelas</td>
      <td>:</td>
      <td colspan="4"><span class="dotted-value">${classLeader}</span></td>
    </tr>
  </table>

  <div style="margin-top: 10px;">
    <!-- 1. Prosentase kehadiran kelas -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">1.</td>
          <td style="width: 260px; vertical-align: top;">Prosentase kehadiran kelas</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td><span class="dotted-value" style="font-weight: bold;">${formData.attendancePercentage || '0'} %</span></td>
        </tr>
      </table>
    </div>

    <!-- 2. Siswa sering terlambat -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">2.</td>
          <td style="width: 260px; vertical-align: top;">Siswa yang sering datang terlambat</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.oftenLateStudents[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.oftenLateStudents[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.oftenLateStudents[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.oftenLateStudents[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 3. Siswa sering alpa -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">3.</td>
          <td style="width: 260px; vertical-align: top;">
            Siswa yang sering alpa/tidak masuk
            ${absentCount > 0 ? `<br><small style="color: #b91c1c; font-weight: bold;">(Total: ${absentCount} Siswa)</small>` : ''}
          </td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.oftenAbsentStudents[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.oftenAbsentStudents[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.oftenAbsentStudents[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.oftenAbsentStudents[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 4. Siswa sering sakit -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">4.</td>
          <td style="width: 260px; vertical-align: top;">
            Siswa yang sering sakit
            ${sickCount > 0 ? `<br><small style="color: #0369a1; font-weight: bold;">(Total: ${sickCount} Siswa)</small>` : ''}
          </td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.oftenSickStudents[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.oftenSickStudents[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.oftenSickStudents[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.oftenSickStudents[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 5. Siswa sering terlambat / izin -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">5.</td>
          <td style="width: 260px; vertical-align: top;">
            Siswa yang sering terlambat / izin
            ${permissionCount > 0 ? `<br><small style="color: #b45309; font-weight: bold;">(Total: ${permissionCount} Siswa)</small>` : ''}
          </td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.oftenLateOrPermissionStudents[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.oftenLateOrPermissionStudents[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.oftenLateOrPermissionStudents[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.oftenLateOrPermissionStudents[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 6. Siswa masuk terus / hadir 100% -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">6.</td>
          <td style="width: 260px; vertical-align: top;">
            Siswa masuk terus/hadir 100 %
            ${perfectCount > 0 ? `<br><small style="color: #065f46; font-weight: bold;">(Total: ${perfectCount} Siswa)</small>` : ''}
          </td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.perfectAttendanceStudents[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.perfectAttendanceStudents[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.perfectAttendanceStudents[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.perfectAttendanceStudents[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 7. Guru sering terlambat -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">7.</td>
          <td style="width: 260px; vertical-align: top;">Guru yang sering datang terlambat</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.oftenLateTeachers[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.oftenLateTeachers[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.oftenLateTeachers[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.oftenLateTeachers[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 8. Guru sering tidak masuk -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">8.</td>
          <td style="width: 260px; vertical-align: top;">Guru yang sering tidak masuk</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.oftenAbsentTeachers[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.oftenAbsentTeachers[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.oftenAbsentTeachers[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.oftenAbsentTeachers[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 9. Guru masuk terus / 100% -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">9.</td>
          <td style="width: 260px; vertical-align: top;">Guru yang masuk terus / 100%</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <table class="subgrid">
              <tr>
                <td style="width: 50%;">1. <span class="dotted-value">${formData.perfectAttendanceTeachers[0] || ''}</span></td>
                <td style="width: 50%;">2. <span class="dotted-value">${formData.perfectAttendanceTeachers[1] || ''}</span></td>
              </tr>
              <tr>
                <td>3. <span class="dotted-value">${formData.perfectAttendanceTeachers[2] || ''}</span></td>
                <td>4. <span class="dotted-value">${formData.perfectAttendanceTeachers[3] || ''}</span></td>
              </tr>
            </table>
          </td>
        </tr>
      </table>
    </div>

    <!-- 10. Kasus yang update -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">10.</td>
          <td style="width: 260px; vertical-align: top;">Kasus yang up-date bulan ini dan penanganannya</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <div style="margin-bottom: 4px;">a. <span class="dotted-value" style="min-width: 80%;">${formData.monthlyCases[0] || ''}</span></div>
            <div>b. <span class="dotted-value" style="min-width: 80%;">${formData.monthlyCases[1] || ''}</span></div>
          </td>
        </tr>
      </table>
    </div>

    <!-- 11. Penilaian sendiri -->
    <div class="section-item">
      <table style="width: 100%;">
        <tr>
          <td style="width: 25px; vertical-align: top;">11.</td>
          <td style="width: 260px; vertical-align: top;">Penilaian sendiri (self evaluation)</td>
          <td style="width: 15px; vertical-align: top;">:</td>
          <td>
            <div style="margin-bottom: 4px;">a. <span class="dotted-value" style="min-width: 80%;">${formData.selfEvaluation[0] || ''}</span></div>
            <div>b. <span class="dotted-value" style="min-width: 80%;">${formData.selfEvaluation[1] || ''}</span></div>
          </td>
        </tr>
      </table>
    </div>
  </div>

  <!-- Signatures Table -->
  <table class="sign-table" style="margin-top: 30px; width: 100%;">
    <tr>
      <td style="width: 50%; text-align: center; vertical-align: top;">
        <br>
        Wali Kelas<br><br><br><br><br>
        <b><u>( ${schoolSettings.teacherName || homeroomTeacher} )</u></b><br>
        NIP. ${schoolSettings.teacherNip || '-'}
      </td>
      <td style="width: 50%; text-align: center; vertical-align: top;">
        ${formData.signatureLocation || schoolSettings.locationName || 'Tangerang Selatan'}, ${formData.signatureDate || formData.month}<br>
        Ketua Kelas<br><br><br><br><br>
        <b><u>( ${schoolSettings.classLeader || formData.classLeader || '...........................................'} )</u></b><br>
        Siswa Kelas ${majorClass}
      </td>
    </tr>
    <tr>
      <td colspan="2" style="text-align: center; padding-top: 25px; vertical-align: top;">
        Mengetahui,<br>
        Ketua Jurusan<br><br><br><br><br>
        <b><u>( ${schoolSettings.headOfDepartment || formData.headOfDepartment || '...........................................'} )</u></b><br>
        NIP. ${schoolSettings.headOfDepartmentNip || formData.headOfDepartmentNip || '-'}
      </td>
    </tr>
  </table>

  <div style="margin-top: 30px; font-size: 9.5pt; font-style: italic;">
    Catatan, lampirkan absensi bulanan siswa
  </div>
  `;

  const fileName = `Laporan_Bulanan_Wali_Kelas_${(majorClass || 'Kelas').replace(/\s+/g, '_')}_${month.replace(/\s+/g, '_')}.doc`;
  downloadWordDoc(html, fileName);
}

/**
 * Export Full Monthly Attendance Recap Table to Microsoft Word (.doc) in Landscape
 */
export function exportRecapToWord(
  students: Student[],
  schoolSettings: SchoolSettings,
  selectedMonthName: string,
  selectedYear: number,
  attendanceData: Record<string, Record<number, 'H' | 'A' | 'S' | 'I' | '-'>>,
  daysInMonth: number
) {
  const dateArray = Array.from({ length: daysInMonth }, (_, i) => i + 1);

  let tableHeaderDays = '';
  dateArray.forEach((d) => {
    tableHeaderDays += `<th style="width: 18px; font-size: 8pt;">${d}</th>`;
  });

  let rowsHtml = '';
  students.forEach((s, idx) => {
    const sData = attendanceData[s.id] || {};
    let countH = 0;
    let countS = 0;
    let countI = 0;
    let countA = 0;
    let totalActive = 0;

    let dayCells = '';
    dateArray.forEach((d) => {
      const st = sData[d] || '-';
      if (st === 'H') countH++;
      if (st === 'S') countS++;
      if (st === 'I') countI++;
      if (st === 'A') countA++;
      if (st !== '-') totalActive++;

      const color = st === 'H' ? '#15803d' : st === 'S' ? '#0369a1' : st === 'I' ? '#b45309' : st === 'A' ? '#b91c1c' : '#94a3b8';
      dayCells += `<td style="font-size: 8pt; color: ${color}; font-weight: bold;">${st}</td>`;
    });

    const pct = totalActive > 0 ? Math.round((countH / totalActive) * 100) : 0;

    rowsHtml += `
    <tr>
      <td>${idx + 1}</td>
      <td style="text-align: left; font-weight: bold;">${s.name}</td>
      <td>${s.gender}</td>
      ${dayCells}
      <td style="background-color: #dcfce7; font-weight: bold; color: #166534;">${countH}</td>
      <td style="background-color: #e0f2fe; font-weight: bold; color: #075985;">${countS}</td>
      <td style="background-color: #fef3c7; font-weight: bold; color: #92400e;">${countI}</td>
      <td style="background-color: #fee2e2; font-weight: bold; color: #991b1b;">${countA}</td>
      <td style="font-weight: bold;">${pct}%</td>
    </tr>
    `;
  });

  const html = `
  <div style="text-align: center; margin-bottom: 12px;">
    <h2 style="margin: 0; text-transform: uppercase; font-size: 14pt;">${schoolSettings.schoolName}</h2>
    <h3 style="margin: 2px 0; font-size: 12pt;">REKAPITULASI ABSENSI SISWA KELAS ${schoolSettings.className}</h3>
    <p style="margin: 0; font-size: 10pt;">Bulan: <b>${selectedMonthName} ${selectedYear}</b> • Tahun Ajaran: ${schoolSettings.academicYear}</p>
  </div>

  <table class="table-data">
    <thead>
      <tr>
        <th rowspan="2" style="width: 25px;">NO</th>
        <th rowspan="2" style="width: 180px; text-align: left;">NAMA SISWA</th>
        <th rowspan="2" style="width: 30px;">L/P</th>
        <th colspan="${daysInMonth}">TANGGAL</th>
        <th colspan="4">REKAPITULASI</th>
        <th rowspan="2" style="width: 40px;">%</th>
      </tr>
      <tr>
        ${tableHeaderDays}
        <th style="width: 22px; background-color: #bbf7d0;">H</th>
        <th style="width: 22px; background-color: #bae6fd;">S</th>
        <th style="width: 22px; background-color: #fde68a;">I</th>
        <th style="width: 22px; background-color: #fecaca;">A</th>
      </tr>
    </thead>
    <tbody>
      ${rowsHtml}
    </tbody>
  </table>

  <!-- Tanda Tangan -->
  <table class="sign-table" style="margin-top: 30px; width: 100%;">
    <tr>
      <td style="width: 25%; text-align: center; vertical-align: top;">
        Mengetahui,<br>
        Kepala Sekolah<br><br><br><br><br>
        <b><u>${schoolSettings.principalName}</u></b><br>
        NIP. ${schoolSettings.principalNip || '-'}
      </td>
      <td style="width: 25%; text-align: center; vertical-align: top;">
        Mengetahui,<br>
        Ketua Jurusan<br><br><br><br><br>
        <b><u>${schoolSettings.headOfDepartment || '...........................................'}</u></b><br>
        NIP. ${schoolSettings.headOfDepartmentNip || '-'}
      </td>
      <td style="width: 25%; text-align: center; vertical-align: top;">
        ${schoolSettings.locationName}, ${schoolSettings.signatureDate || `${selectedMonthName} ${selectedYear}`}<br>
        Wali Kelas ${schoolSettings.className}<br><br><br><br><br>
        <b><u>${schoolSettings.teacherName}</u></b><br>
        NIP. ${schoolSettings.teacherNip || '-'}
      </td>
      <td style="width: 25%; text-align: center; vertical-align: top;">
        <br>
        Ketua Kelas ${schoolSettings.className}<br><br><br><br><br>
        <b><u>${schoolSettings.classLeader || '...........................................'}</u></b><br>
        Siswa Kelas ${schoolSettings.className}
      </td>
    </tr>
  </table>
  `;

  const fileName = `Rekap_Absensi_Kelas_${schoolSettings.className}_${selectedMonthName}_${selectedYear}.doc`;
  downloadWordDoc(html, fileName);
}
