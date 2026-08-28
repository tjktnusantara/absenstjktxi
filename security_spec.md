# Security Specification: Remix Absensi SMKS Nusantara 1 Ciputat v2

## 1. Data Invariants
1. **School Settings (`/settings/{docId}`)**:
   - `docId` must be a valid alphanumeric/hyphen ID (`isValidId`).
   - `schoolName` and `className` are required non-empty strings (<= 200 characters).
   - Coordinates (`schoolLat`, `schoolLng`) must be valid numbers within realistic bounds.
   - `allowedRadiusMeters` must be a positive number.
   - Passwords and boolean flags must adhere to type constraints.

2. **Student Master Data (`/students/{studentId}`)**:
   - `studentId` must match the internal `id` property.
   - `no` must be a positive integer (1 to 500).
   - `name` is required uppercase/trimmed string (1 to 150 characters).
   - `gender` must be strictly `'L'` or `'P'`.
   - Contact info (`parentWhatsapp`, `nisn`, `address`, `note`) must be bounded strings.

3. **Attendance Records (`/attendance/{monthKey}`)**:
   - `monthKey` must follow valid year_month pattern (e.g., `2026_6` or standard ID <= 50 characters).
   - `records` must be a valid Map structure.

4. **Homeroom Monthly Reports (`/homeroom_reports/{monthKey}`)**:
   - `monthKey` must be a valid string ID.
   - Lists (`oftenLateStudents`, `oftenAbsentStudents`, etc.) must be bounded list structures (size <= 20).
   - Summary fields must be type-safe.

5. **Connection Test (`/test/{docId}`)**:
   - Allows safe read for connection verification.

## 2. The "Dirty Dozen" Threat Vectors
1. Injection of >1MB payload into `students/{studentId}` via unconstrained strings.
2. Shadow-field injection into `/settings/main` (e.g. `maliciousBackdoor: true`).
3. Invalid gender enum in `students/{studentId}` (e.g., `gender: 'X'`).
4. Out-of-bounds student number (e.g., `no: -9999` or `no: "abc"`).
5. Document ID poisoning via oversized path segments.
6. Null pointer exceptions caused by accessing `request.resource` in `allow delete` or `allow get`.
7. Client-side query bypass on list queries.
8. Truncated partial updates overwriting required core fields.
9. Array overflow attacks on homeroom evaluation lists.
10. Direct writes to unmapped collection paths.
11. Spoofing timestamps or injecting malicious script tags in notes.
12. Malicious GPS coordinate spoofing outside geographical ranges (-90..90 lat, -180..180 lng).

## 3. Mitigation Strategy
- Enforce strict `isValidId()` for all document IDs.
- Comprehensive `isValidSettings()`, `isValidStudent()`, `isValidAttendance()`, and `isValidHomeroomReport()` helpers.
- Default-deny catch-all at root `match /{document=**} { allow read, write: if false; }`.
- Strict bounded string sizes (`.size() <= MAX`) and numeric range checks.
