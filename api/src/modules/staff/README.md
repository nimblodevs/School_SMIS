# Teachers & Staff Management Module

The unified people backbone for teaching, administrative, and support staff across School SMIS.

## Data Model (`src/db/schema.js`, migration `0035_teachers_staff_management.sql`)

- `staff_hr_settings` — retirement age, two-level HOD/Admin leave approval toggle, public directory toggle, alert windows, statutory retention years, staff number prefix/sequence.
- `staff_profiles` — unified profile linked to `users.id`, `legacy_teacher_id`, and `legacy_staff_id`, supporting `TEACHING | ADMIN | SUPPORT`, lifecycle statuses (`ACTIVE`, `ON_LEAVE`, `SUSPENDED`, `RESIGNED`, `RETIRED`, `TERMINATED`, `DECEASED`), onboarding checklist, and exit checklist.
- `departments` — school departments with optional `head_staff_id`.
- `staff_employments` — employment and contract history (`TSC`, `BOM`, `PRIVATE`, `CONTRACT`, `VOLUNTEER`), single active record constraint (`is_current = true`), and school-unique `tsc_number`.
- `staff_qualifications` & `staff_subject_specializations` — academic/professional credentials and qualified teaching subjects.
- `staff_role_assignments` — yearly responsibilities (`CLASS_TEACHER`, `HOD`, `PATRON`, `COACH`, `BOARDING_MASTER`, `EXAMS_OFFICER`, `OTHER`) enforcing one active `CLASS_TEACHER` per stream per academic year, plus bulk year-to-year roll-forward.
- `staff_documents` & `staff_emergency_contacts` — document archive with expiry tracking and primary emergency contacts.
- `staff_statutory_info` — AES-256-GCM encrypted statutory IDs (KRA PIN, NSSF, SHA) and bank account details keyed by `STAFF_PII_SECRET`, masked by default, with mandatory audit logging on every view/reveal/update and optional two-person approval for bank changes.
- `staff_status_changes` — auditable status transitions with exit checklist capture and optional two-person approval for `TERMINATED`.
- `leave_types`, `leave_balances`, `leave_requests` — shared with Attendance (`ON_LEAVE`) and Timetable (`Substitutions`).

## Key Endpoints (`/api/v1`)

- `GET /staff`, `POST /staff`, `GET /staff/:staffId`, `PATCH /staff/:staffId`
- `GET /staff/meta`, `GET/PATCH /staff/settings`, `GET /staff/alerts`
- `GET/PATCH /staff/me` (staff self-service), `GET /staff/directory` (configurable student/parent directory)
- `POST /staff/:staffId/employment`, `PATCH /staff/:staffId/employment/:employmentId`
- `POST/DELETE /staff/:staffId/qualifications`, `POST/DELETE /staff/:staffId/specializations`
- `GET /staff/role-assignments`, `POST /staff/role-assignments/roll-forward`, `POST/DELETE /staff/:staffId/role-assignments`
- `POST/DELETE /staff/:staffId/documents`, `POST/DELETE /staff/:staffId/emergency-contacts`
- `GET/PATCH /staff/:staffId/statutory`, `POST /staff/:staffId/statutory/approve`
- `POST /staff/:staffId/status`, `POST /staff/:staffId/status/:changeId/approve`, `PATCH /staff/:staffId/checklist`
- `POST /staff/:staffId/account` (`CREATE`, `LINK`, `UPDATE_ACCESS`, `DISABLE`)
- `GET/POST/PATCH /departments`
- `GET/POST/PATCH /leave/types`, `GET /leave/balances`, `POST /leave/balances/adjust`
- `GET/POST /leave/requests`, `POST /leave/requests/:requestId/{approve,reject,cancel}`
- `GET /reports/staff`
