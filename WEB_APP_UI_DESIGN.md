# School SMIS — Schema-Driven Web App UI Design

> Companion to [WEB_DESIGN.md](./WEB_DESIGN.md). This document translates the current Drizzle/PostgreSQL schema and existing React routes into a practical page, navigation, interaction, and component design plan. It is a UI specification, not a claim that every schema domain already has a production API or frontend route.

## 1. Product and implementation baseline

School SMIS is a multi-tenant school management platform. The current stack is React 19, Vite, React Router, Tailwind CSS 4, TanStack Query, Zustand, React Hook Form, Zod, Axios, Lucide React, and Sonner. The database schema is defined in `api/src/db/schema.js` with Drizzle ORM.

### Existing frontend route families

Design and preserve the current route structure:

- Public: `/`
- Authentication: `/auth/login`, `/auth/forgot-password`, `/auth/verify-otp`, `/auth/verify-login-otp`, `/auth/reset-password`, `/auth/change-password`, `/auth/resend-otp`
- School setup and profile: `/onboarding`, `/school/view`, `/school/profile`, `/school/directory`
- Workspace: `/overview`, `/profile`
- People: `/users`, `/users/:userId`, `/parents`
- Admissions and academics: `/admissions`, `/admissions/academic-years`, `/admissions/classes`
- Audit: `/audit-logs`

Do not rename routes, replace existing flows, or create navigation links to pages that do not exist.

## 2. Schema domains and product navigation

The schema contains the following product domains. The proposed grouping below is the information architecture; only expose a group as an active destination when its page, API, and permission checks are implemented.

| Navigation group | Schema entities | UI destinations |
|---|---|---|
| Overview | schools, schoolBranches, schoolSettings | Overview dashboard, school setup checklist |
| School | schools, schoolBranches, schoolOwnerships, schoolDocuments, schoolSettings | School profile, branches, documents, payment settings |
| Admissions | admissionApplications, admissionApplicationEvents, admissionSequences | Applications, application detail, review queue |
| People | users, students, parents, parentStudents, teachers, staff, employeeNumbers, staffModuleAccess | Student, parent, teacher, staff and user directories |
| Academics | academicYears, terms, educationLevels, grades, pathways, classLevels, streams, subjects, enrollments, teacherSubjects, classSubjects | Academic years, terms, class/stream setup, subject assignments, enrollments |
| Timetable | timetableSlots, weekdayEnum | Timetable and teacher/class schedule views |
| Attendance | attendance | Daily register, class attendance, attendance history |
| Assessment & CBC | curriculumFrameworks, exams, examResults, learningAreas, competencies, strands, subStrands, learningOutcomes, assessmentScales, assessmentLevels, rubrics, assessments, assessmentItems, learnerAssessments, portfolios, evidence, competencyAssessments | Exams, results, CBC assessments, learner portfolios |
| Finance | feeStructures, invoices, payments, paymentAllocations, ledgerEntries, feeReminders, creditNotes, creditNoteApplications, paymentRefunds | Fee structure, student accounts, invoices, receipts, allocations, reminders, credit notes, refunds and ledger |
| HR & Payroll | salaryStructures, allowanceTypes, statutoryDeductions, statutoryRateConfigs, customDeductions, payrollRuns, payslips, employmentContracts, leaveTypes, leaveBalances, leaveRequests, bankAccounts, loanProviders, employeeSalaryLoans, loanRepayments, employeeLoanRequests, resignationRecords | Employee records, contracts, leave, payroll, payslips, loans and bank details |
| Governance | auditLogs | Audit log and activity detail |

### Proposed sidebar order

1. Overview
2. School
   - School profile
   - Branches
   - School directory (platform/school admin scope only)
3. Admissions
   - Applications
4. People
   - Students
   - Parents
   - Teachers
   - Staff
   - User accounts
5. Academics
   - Academic years
   - Terms
   - Classes and streams
   - Subjects
   - Timetable
6. Attendance
7. Assessment
   - Exams and results
   - CBC assessments
   - Learner portfolios
8. Finance
   - Fee structures
   - Student accounts
   - Invoices and payments
   - Reconciliation / ledger
9. HR & Payroll
   - Employees
   - Leave
   - Payroll
   - Loans
10. Governance
    - Audit logs
11. Account
    - My profile
    - Security

**Navigation rule:** hide unavailable modules instead of showing dead links. A route guard and API authorization remain mandatory even when a navigation item is hidden.

## 3. Roles, scope, and interface behavior

The schema role enum includes `SUPER_ADMIN`, `ADMIN`, `BRANCH_ADMIN`, `MANAGER`, `TEACHER`, `STAFF`, `STUDENT`, `PARENT`, and `BURSAR`.

| Role | Primary workspace emphasis | UI scope |
|---|---|---|
| SUPER_ADMIN | Platform and tenant operations | School directory and selected-school support context; do not imply school membership when platform-scoped |
| ADMIN | Whole-school operations | Own school, branches, school settings and permitted school-wide records |
| BRANCH_ADMIN | Branch operations | Assigned branch only; do not show school-wide or other-branch records |
| MANAGER | Academic/operational oversight | Only assigned permissions and school context |
| TEACHER | Teaching workflow | Assigned classes, subjects, timetable, attendance, assessments and permitted learner records |
| STAFF | Assigned operational duties | Show only modules granted through staff module access |
| BURSAR | Finance operations | Fee and payment functions allowed by the actual permission model |
| STUDENT | Learner self-service | Own learner profile and explicitly supported learning information |
| PARENT | Parent self-service | Linked children only, through verified parent-student relationships |

### Scope cues

- Show the active school name and, where relevant, branch name in the workspace header.
- For platform administrators, make selected-school context explicit and provide a clear way to exit it.
- For branch administrators, show a persistent branch indicator; do not offer a branch switcher unless the API permits it.
- Never use a client-supplied `schoolId` or `branchId` as proof of access.
- Do not expose password hashes, token hashes, login IPs, internal challenge data, or sensitive authentication internals in ordinary profile screens.
- Use permissions as the source of truth for actions. Role labels alone are not sufficient authorization.

## 4. Shared application shell

### Desktop

- Left navigation rail: approximately 248px, white or soft-neutral surface, grouped labels and clear active state.
- Header: 64–72px; breadcrumb/page context, active school/branch context, notifications only if supported, and account menu.
- Main canvas: warm neutral background, 28–36px content padding.
- Content max-width should depend on task: wide for data tables, constrained for forms and detail pages.
- Keep primary page action aligned with the page title.

### Mobile and tablet

- Replace desktop sidebar with a keyboard-accessible drawer or compact navigation.
- Stack page title and actions when needed.
- Use responsive cards or intentional horizontal table scrolling; never clip key identifiers or amounts.
- Keep filters in a wrapping toolbar or a dedicated filter drawer.
- Dialogs must fit the viewport and scroll internally.

### Design tokens

Use the shared tokens from `WEB_DESIGN.md`: primary indigo `#4F46E5`, ink `#172033`, page background `#F7F8FC`, surface `#FFFFFF`, border `#E6E8EF`, success `#168568`, warning `#B7791F`, danger `#D14343`. Define tokens centrally; do not scatter raw colors across page components.

## 5. Page design specifications

### 5.1 Overview dashboard

**Purpose:** orient the signed-in user and surface the next useful action.

Layout:
- Greeting and current school/branch context.
- Quick actions based on permissions and implemented endpoints.
- Summary cards from the current overview API response only.
- Recent activity or setup tasks only when the backend returns the required data.
- Clear empty state for a newly onboarded school.

Potential schema-backed information includes school identity, branches, student/teacher/staff totals, academic-year context, and finance/attendance summaries only if the relevant API actually supplies them. Do not invent values, trends, comparisons, or charts.

### 5.2 School directory

- Searchable table with school name, code, location, contact, and active status where returned by the API.
- Platform admins may create a school only if the existing API grants that action.
- School admins must see only their own permitted school scope.
- Include pagination/filtering only when supported.
- Detail action opens school profile; no fabricated actions.

### 5.3 School profile and branches

**Profile header:** logo, school name, school code, school type, active state and permitted edit action.

**Information sections:**
- Identity: name, code, slug, NEMIS number, KRA PIN, school type.
- About: motto, vision and mission.
- Contact: official phone, email, website, head-office address.
- Location: county/location information and nearest landmark.
- Ownership and administration: ownership type, primary owner/admin contact.
- Branches: branch name, county, sub-county, ward, area, location coordinates, nearest landmark, branch admin contact.
- Documents: document type, original filename, upload date and authorized download/open action.
- Settings: M-Pesa enabled state and shortcode, only for authorized users.

Treat signed document URLs as temporary links. Do not persist or display object-storage keys as user-facing URLs.

### 5.4 School onboarding

Use a guided multi-step form consistent with the existing wizard and its validation:

1. School identity: name, generated school code preview, slug, school type, NEMIS number and KRA PIN.
2. School statements: motto, vision and mission.
3. Contact: official phone, email, website and head-office address.
4. Location and campuses: county, sub-county, ward, area, latitude, longitude and nearest landmark; branch details when applicable.
5. Ownership and administrators: ownership type, primary admin contact and additional authorized administrators.
6. Documents and logo: required registration and fire-safety documents; optional public-health, operating-licence and supporting documents; logo.
7. Review and submit: readable summary, confirmation checkbox and clear validation errors.

Show upload constraints beside each control: logo PNG/JPG/WebP up to 2 MB; documents PDF/PNG/JPG up to 10 MB. Preserve server-side signature validation and final uniqueness checks. Availability previews are advisory, not reservations.

### 5.5 Admissions and applications

Use an application pipeline based on the schema status values:
- SUBMITTED
- RESUBMITTED
- UNDER_REVIEW
- RETURNED
- ACCEPTED
- WAITLISTED
- REJECTED
- WITHDRAWN
- ENROLLED

List page:
- Search by applicant/student name or application reference where available.
- Filters for status, academic year, grade/class and branch only where the API supports them.
- Table columns should prioritize applicant, requested level, submitted date, status and next action.
- Use status text plus semantic color.

Application detail:
- Applicant and guardian information from the actual response.
- Submitted documents and review history.
- Timeline built from admission application events.
- Review actions only for roles and transitions supported by the service.
- Clearly distinguish accepted from enrolled; they are different states.

### 5.6 People directories

Create a consistent directory pattern with distinct filters and fields for students, parents, teachers, staff and user accounts.

**Student directory**
- Admission number, learner name, gender where appropriate, grade/class, stream, branch, enrollment status.
- Detail view groups personal profile, guardian links, enrollment history, attendance and learning records.
- Do not show medical or other sensitive fields in a general table.

**Parent directory**
- Parent name, contact details and linked learner count.
- Parent detail lists only verified linked students.
- Relationship labels use the schema values MOTHER, FATHER and GUARDIAN.

**Teacher and staff directories**
- Employee number, name, designation/job title, department, job group, branch and active account status where available.
- Teacher detail can show assigned subjects, classes and timetable when the corresponding data is available.
- Staff module permissions should be represented as readable access labels, not raw enum strings.

**User account directory**
- Account name, username/email, role, branch, active state and last-login information only if the safe API response includes it.
- Account status actions require confirmation and show the consequence.
- Never show password, password history, refresh tokens, or session token hashes.

### 5.7 Academic setup

**Academic years and terms**
- Academic year list with name, start/end dates and current/active status.
- Term cards or table rows nested under the selected academic year.
- Prevent ambiguous current-year styling; use explicit status labels.

**Classes, grades, streams and pathways**
- Use a hierarchy view: education level → grade/class level → stream.
- Show curriculum/pathway association where relevant.
- Create/edit forms should match schema relationships and server validation.
- Do not merge grade, class level, stream and pathway into one ambiguous field.

**Subjects and assignments**
- Subject catalogue with subject name/code and curriculum context.
- Assignment views for teacher-subject and class-subject relationships.
- Use clear class, teacher and subject labels.

### 5.8 Timetable

- Weekly calendar with Monday–Saturday columns based on the schema weekday enum.
- Rows represent time slots; cards show class/stream, subject, teacher and room/location only if returned.
- Filters: class, teacher, branch and academic period where supported.
- Distinguish no scheduled lesson from a missing/failed timetable response.
- On mobile, use a day selector and chronological list instead of a compressed weekly grid.

### 5.9 Attendance

- Class/stream and date selector.
- Register list with learner identity and status: PRESENT, ABSENT, LATE, EXCUSED.
- Clear bulk-mark workflow, save confirmation and unsaved-change warning.
- Attendance history filters by date range and class.
- Summary charts only when aggregates are returned by the API.
- Use accessible status text and do not rely on color alone.

### 5.10 Assessment, exams and CBC

**Exams and results**
- Exam list with type, academic period, class and status where available.
- Results table with learner, subject, score/grade and teacher comments only when present in the response.
- Provide a print/export action only if implemented.

**CBC**
- Framework selector: CBC, KCSE, Cambridge or IB according to the curriculum enum.
- Curriculum framework status: DRAFT, ACTIVE, ARCHIVED or LEGACY.
- Navigate learning areas → strands → sub-strands → learning outcomes.
- Competency levels: EXCEEDING_EXPECTATION, MEETING_EXPECTATION, APPROACHING_EXPECTATION, BELOW_EXPECTATION.
- Assessment workspace supports the schema's assessment types, rubric/scale levels, evidence and portfolio records.
- Present competency progress as a clear rubric or level matrix; never reduce narrative evidence to an unsupported single score.

### 5.11 Finance and fees

**Fee structures**
- Fee structure list grouped by academic year, grade/class and fee item as supported by the API.
- Show configured amount and effective period.
- Clearly distinguish a configured charge from an issued invoice.

**Student account**
- Learner identity and current enrollment.
- Invoice ledger with invoice date/reference, total, paid amount, balance and status.
- Invoice states: UNPAID, PARTIALLY_PAID, PAID, OVERDUE.

**Payments and allocations**
- Payment capture form supports schema methods: MPESA, CASH, CHEQUE, BANK_DEPOSIT, BANK_TRANSFER, CARD.
- Capture receipt/reference and amount according to API requirements.
- Show allocation of a payment to one or more invoices as a separate step.
- Payment states: PENDING, COMPLETED, FAILED, REFUNDED.
- Clearly show unallocated amount and allocation history where available.

**Credit notes, refunds and reminders**
- Credit note reason: OVERPAYMENT, REFUND, REVERSAL, ADJUSTMENT, WRONG_INVOICE, DUPLICATE, CHARGEBACK.
- Credit note and refund statuses must match the schema enums.
- Confirm irreversible or financial actions and show a clear audit trail.
- Reminder status: PENDING, SENT, FAILED, SKIPPED.

**Ledger**
- Use a transaction table with date, reference, description, debit, credit and running balance only when the API returns a correct running balance.
- Never calculate authoritative financial balances solely in the browser.

### 5.12 HR and payroll

**Employee record**
- Profile, employee number, job group, department/designation, employment contract, bank details and branch association.
- Restrict bank and statutory data to authorized roles.

**Leave**
- Leave types, balances and requests.
- Statuses: PENDING, APPROVED, REJECTED, CANCELLED.
- Calendar/list view with clear approval actions and overlap warnings where the API validates them.

**Payroll**
- Payroll run list with period, status and approval state.
- Statuses: PENDING, DRAFT, PROCESSING, PENDING_APPROVAL, APPROVED, PAID.
- Payroll detail shows earnings, allowances, statutory deductions, custom deductions and net pay from server-calculated values.
- Payslip view is private to the employee and authorized payroll users.
- Do not expose one employee's payslip or bank information to another employee.

**Loans and resignation**
- Loan request and repayment timeline with status and outstanding amount from the service.
- Resignation workflow uses the schema's status values and an explicit audit trail.

### 5.13 Audit logs

- Filter by date, actor, action, target and branch/school context where available.
- Use readable action labels for CREATE, UPDATE, DELETE, authentication events, payment events, invoice events and payroll events.
- Detail drawer shows timestamp, actor, affected entity and safe change summary.
- Do not expose secrets, credential hashes or raw internal payloads.

### 5.14 Profile and security

- Profile header with avatar/initials, display name, role and school/branch context.
- Editable contact/profile fields only where supported by the current API.
- Dedicated password-change and verification flows.
- Session/security metadata only when explicitly exposed through a safe endpoint.

## 6. Reusable UI components

Build or reuse a consistent component set:

- `AppShell`, `Sidebar`, `MobileNavDrawer`, `WorkspaceHeader`, `Breadcrumbs`
- `PageHeader`, `SectionHeader`, `PageContainer`
- `DataTable`, `DataTableToolbar`, `FilterBar`, `Pagination`, `ColumnVisibilityMenu`
- `StatusBadge`, `RoleBadge`, `BranchContextBadge`
- `StatCard` (only for actual API aggregates), `ChartPanel` (only for supported data)
- `FormSection`, `FormField`, `SearchableSelect`, `DateRangePicker`, `FileUploadField`
- `ConfirmDialog`, `DetailsDrawer`, `EmptyState`, `ErrorState`, `SkeletonTable`
- `ActivityTimeline`, `MoneyDisplay`, `DocumentList`

Reuse the project's existing UI primitives before adding a new component library or abstraction.

## 7. Interaction and state requirements

Every data page must define:
- Initial loading state (skeletons matching the final layout).
- Empty state (explain why there are no records and offer a permitted next action).
- Search with debouncing only where appropriate.
- Filter and sort state reflected in the URL when the current route conventions support it.
- Validation errors adjacent to the relevant field.
- Mutation pending state and duplicate-submit prevention.
- Success and failure feedback using the existing Sonner pattern.
- Permission-denied and tenant-scope states.
- Retry behavior for safe failed requests.
- Unsaved-change protection for long forms.

Use TanStack Query for server state, existing Zustand/auth hooks for client/session state, React Hook Form + Zod for forms, and the existing Axios client. Avoid copying server state into Zustand without a clear reason.

## 8. Data integrity and security constraints for UI work

1. Preserve school and branch tenant boundaries in every list, detail, search, export and mutation flow.
2. Branch administrators must never be able to browse or manipulate another branch by changing query parameters or route IDs.
3. A hidden button is not authorization; server-side permission checks are required.
4. Do not infer that a record is editable from its presence in a response.
5. Use server-returned identifiers and statuses; do not manufacture IDs, totals, balances or status transitions.
6. Keep financial calculations and payroll calculations server-authoritative.
7. Treat temporary document URLs as expiring and request fresh URLs through the existing API.
8. Never expose secrets, password hashes, token hashes, private session metadata or raw authentication challenges.
9. Show confirmation and a meaningful consequence before deactivation, refund, reversal, deletion or payroll approval.
10. Preserve audit actor and impersonation context; make support/impersonation state visible to authorized platform operators.

## 9. Implementation order

### Phase 1 — Polish current routes
- App shell, responsive sidebar and header.
- Overview dashboard and empty/loading/error states.
- School profile view/edit, branches and school directory.
- Login, OTP, password recovery and onboarding.
- User directory, user detail and profile.

### Phase 2 — Admissions and academic operations
- Admissions application list/detail/review.
- Academic years and terms.
- Education levels, grades, class levels, streams and pathways.
- Subject assignments and timetable.

### Phase 3 — Learner operations
- Student and parent directories/details.
- Enrollment and student transport views where supported.
- Attendance register and history.
- Exams, results and CBC assessments/portfolios.

### Phase 4 — Finance
- Fee structures and student accounts.
- Invoices, payment capture and allocations.
- Credit notes, refunds, reminders and ledger.

### Phase 5 — HR and governance
- Employee profiles, contracts and leave.
- Payroll runs and payslips.
- Loans and resignation workflows.
- Audit log experience and platform administration refinements.

A phase is ready for UI implementation only after confirming its API routes, response shape, validation rules and permission model. Schema presence alone does not prove a complete workflow exists.

## 10. Definition of done

- The design matches the existing React/Vite/Tailwind stack.
- Existing routes, payloads, validation, auth behavior and business rules are preserved.
- Each page has loading, empty, error, success and unauthorized states as applicable.
- Desktop, tablet and mobile layouts are checked at 320–375px, 390–430px, 768px, 1024–1280px and 1440px+.
- Keyboard navigation, visible focus, semantic labels and WCAG AA contrast are verified.
- No fabricated metrics, demo records presented as live data, dead navigation links or unsupported actions.
- Tenant and branch scope are enforced by the backend and reflected clearly in the interface.