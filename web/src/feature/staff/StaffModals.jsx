import { useEffect, useId, useMemo, useRef, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import {
  BookOpen,
  Briefcase,
  Building2,
  CalendarPlus,
  CheckCircle2,
  FileText,
  GraduationCap,
  KeyRound,
  PhoneCall,
  RefreshCw,
  ShieldAlert,
  UserPlus,
  X,
} from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { cn } from "../../lib/cn.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  addStaffDocument,
  addStaffEmergencyContact,
  addStaffEmployment,
  addStaffQualification,
  adjustLeaveBalance,
  approveLeaveRequest,
  changeStaffStatus,
  createDepartment,
  createLeaveRequest,
  createLeaveType,
  createStaff,
  createStaffRoleAssignment,
  manageStaffAccount,
  rejectLeaveRequest,
  rollForwardStaffRoles,
  updateDepartment,
  updateLeaveType,
  updateStaffEmployment,
  updateStaffProfile,
  updateStaffStatutory,
  upsertStaffSpecialization,
} from "../../lib/staffApi.js";
import {
  CONTRACT_TYPE_LABELS,
  DOCUMENT_TYPE_LABELS,
  EMPLOYER_TYPE_LABELS,
  QUALIFICATION_TYPE_LABELS,
  STAFF_CATEGORY_LABELS,
  STAFF_MODULE_OPTIONS,
  STAFF_ROLE_LABELS,
  STAFF_STATUS_LABELS,
  inputControlClass,
  selectControlClass,
  textareaControlClass,
} from "./staffConstants.js";

const TERMINAL_STATUSES = ["RESIGNED", "RETIRED", "TERMINATED", "DECEASED"];

function calculateWeekdaysPreview(fromDate, toDate) {
  if (!fromDate || !toDate || toDate < fromDate) return 0;
  const start = Date.parse(`${fromDate}T00:00:00Z`);
  const end = Date.parse(`${toDate}T00:00:00Z`);
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return 0;
  let total = 0;
  let weekdays = 0;
  for (let ts = start; ts <= end; ts += 86_400_000) {
    total += 1;
    const day = new Date(ts).getUTCDay();
    if (day !== 0 && day !== 6) weekdays += 1;
  }
  return weekdays > 0 ? weekdays : total;
}

export function StaffModal({
  icon: Icon = null,
  eyebrow = "",
  title,
  subtitle = "",
  onClose,
  children,
  footer = null,
  maxWidth = "max-w-2xl",
}) {
  const titleId = useId();
  const subtitleId = useId();
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    const previouslyFocused = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onCloseRef.current?.();
      }
    };
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
      previouslyFocused?.focus?.();
    };
  }, []);

  return (
    <div
      className="fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto bg-[#091410]/60 p-0 backdrop-blur-[2px] sm:place-items-center sm:p-5"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={subtitle ? subtitleId : undefined}
        className={cn(
          "flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-t-3xl border border-line bg-surface shadow-[0_24px_64px_-16px_rgba(9,20,16,0.34)] sm:my-auto sm:rounded-2xl",
          maxWidth,
        )}
      >
        <header className="flex shrink-0 items-start justify-between gap-4 border-b border-line-soft px-5 py-4 sm:px-6 sm:py-5">
          <div className="flex min-w-0 items-start gap-3.5">
            {Icon ? (
              <span
                aria-hidden="true"
                className="mt-0.5 grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-soft text-forest"
              >
                <Icon className="size-4.5" />
              </span>
            ) : null}
            <div className="min-w-0">
              {eyebrow ? (
                <p className="text-xs font-semibold text-forest">{eyebrow}</p>
              ) : null}
              <h2
                id={titleId}
                className={cn(
                  "break-words text-base font-semibold tracking-tight text-deep sm:text-lg",
                  eyebrow ? "mt-0.5" : "",
                )}
              >
                {title}
              </h2>
              {subtitle ? (
                <p id={subtitleId} className="mt-1 text-xs leading-5 text-muted">
                  {subtitle}
                </p>
              ) : null}
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="grid size-10 shrink-0 place-items-center rounded-xl border border-line bg-surface text-muted transition-colors hover:border-line-strong hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:size-9"
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 overflow-y-auto px-5 py-5 sm:px-6">
          {children}
        </div>

        {footer ? (
          <footer className="shrink-0 border-t border-line-soft bg-page/60 px-5 py-3.5 sm:px-6 sm:py-4">
            {footer}
          </footer>
        ) : null}
      </section>
    </div>
  );
}

function Field({ htmlFor, label, required = false, hint = "", children }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-xs font-semibold text-deep"
      >
        {label}
        {required ? <span className="ml-0.5 text-error">*</span> : null}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function SecondaryButton({ onClick, disabled = false, children = "Cancel" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-3 focus-visible:ring-forest/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:w-auto"
    >
      {children}
    </button>
  );
}

export function StaffFormModal({
  schoolId,
  initialProfile = null,
  meta = {},
  onClose,
  onCompleted,
}) {
  const isEdit = Boolean(initialProfile);
  const departments = meta.departments || [];
  const branches = meta.branches || [];
  const staffOptions = meta.staffOptions || [];

  const [form, setForm] = useState({
    staffNo: initialProfile?.staffNo || "",
    firstName: initialProfile?.firstName || "",
    middleName: initialProfile?.middleName || "",
    lastName: initialProfile?.lastName || "",
    gender: initialProfile?.gender || "FEMALE",
    dateOfBirth: initialProfile?.dateOfBirth || "",
    nationalId: initialProfile?.nationalId || "",
    passportNumber: initialProfile?.passportNumber || "",
    phone: initialProfile?.phone || "",
    email: initialProfile?.email || "",
    address: initialProfile?.address || "",
    category: initialProfile?.category || "TEACHING",
    branchId: initialProfile?.branchId || branches[0]?.id || "",
    dateJoined: initialProfile?.dateJoined || new Date().toISOString().slice(0, 10),
    includeEmployment: !isEdit,
    employerType: "BOM",
    tscNumber: "",
    jobTitle: "",
    departmentId: departments[0]?.id || "",
    contractType: "PERMANENT",
    startDate: new Date().toISOString().slice(0, 10),
    endDate: "",
    probationEndDate: "",
    reportsToStaffId: "",
    includeEmergency: false,
    ecName: "",
    ecRelationship: "Spouse",
    ecPhone: "",
    createLoginAccount: false,
    accountRole: "TEACHER",
    modulePermissions: [],
    canViewStatutory: false,
  });

  const mutation = useMutation({
    mutationFn: () => {
      if (isEdit) {
        return updateStaffProfile({
          schoolId,
          staffId: initialProfile.id,
          firstName: form.firstName.trim(),
          middleName: form.middleName.trim() || null,
          lastName: form.lastName.trim(),
          gender: form.gender || null,
          dateOfBirth: form.dateOfBirth || null,
          nationalId: form.nationalId.trim() || null,
          passportNumber: form.passportNumber.trim() || null,
          phone: form.phone.trim() || null,
          email: form.email.trim() || null,
          address: form.address.trim() || null,
          category: form.category,
          branchId: form.branchId || null,
          dateJoined: form.dateJoined,
        });
      }
      return createStaff({
        schoolId,
        staffNo: form.staffNo.trim() || undefined,
        firstName: form.firstName.trim(),
        middleName: form.middleName.trim() || undefined,
        lastName: form.lastName.trim(),
        gender: form.gender || undefined,
        dateOfBirth: form.dateOfBirth || undefined,
        nationalId: form.nationalId.trim() || undefined,
        passportNumber: form.passportNumber.trim() || undefined,
        phone: form.phone.trim() || undefined,
        email: form.email.trim() || undefined,
        address: form.address.trim() || undefined,
        category: form.category,
        branchId: form.branchId || undefined,
        dateJoined: form.dateJoined || undefined,
        employment: form.includeEmployment
          ? {
              employerType: form.employerType,
              tscNumber: form.tscNumber.trim() || undefined,
              jobTitle: form.jobTitle.trim() || "Staff Member",
              departmentId: form.departmentId || undefined,
              contractType: form.contractType,
              startDate: form.startDate || form.dateJoined,
              endDate: form.endDate || undefined,
              probationEndDate: form.probationEndDate || undefined,
              reportsToStaffId: form.reportsToStaffId || undefined,
            }
          : undefined,
        emergencyContact:
          form.includeEmergency && form.ecName.trim() && form.ecPhone.trim()
            ? {
                name: form.ecName.trim(),
                relationship: form.ecRelationship.trim() || "Spouse",
                phone: form.ecPhone.trim(),
                isPrimary: true,
              }
            : undefined,
        createLoginAccount: form.createLoginAccount,
        accountRole: form.createLoginAccount ? form.accountRole : undefined,
        modulePermissions:
          form.createLoginAccount && form.accountRole === "STAFF"
            ? form.modulePermissions
            : undefined,
        canViewStatutory:
          form.createLoginAccount && form.accountRole === "STAFF"
            ? form.canViewStatutory
            : false,
      });
    },
    onSuccess: (data) => {
      notifySuccess(
        isEdit ? "Staff profile updated" : "Staff record created",
        data?.profile?.fullName || form.firstName,
      );
      onCompleted?.(data);
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save staff record"),
  });

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!form.firstName.trim() || !form.lastName.trim()) return;
    mutation.mutate();
  };

  return (
    <StaffModal
      icon={UserPlus}
      eyebrow="Staff Directory"
      title={isEdit ? `Edit ${initialProfile.fullName}` : "Add staff member"}
      subtitle="Unified HR profile feeding timetable, attendance, co-curricular, and access control."
      onClose={onClose}
      maxWidth="max-w-3xl"
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="staff-form-modal"
            disabled={mutation.isPending || !form.firstName.trim() || !form.lastName.trim()}
          >
            {mutation.isPending
              ? "Saving…"
              : isEdit
                ? "Save changes"
                : "Create staff record"}
          </Button>
        </div>
      }
    >
      <form id="staff-form-modal" onSubmit={handleSubmit} className="space-y-5">
        <div className="grid gap-4 sm:grid-cols-3">
          <Field htmlFor="sf-first" label="First name" required>
            <input
              id="sf-first"
              required
              value={form.firstName}
              onChange={(e) => setForm((f) => ({ ...f, firstName: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="sf-middle" label="Middle name">
            <input
              id="sf-middle"
              value={form.middleName}
              onChange={(e) => setForm((f) => ({ ...f, middleName: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="sf-last" label="Last name" required>
            <input
              id="sf-last"
              required
              value={form.lastName}
              onChange={(e) => setForm((f) => ({ ...f, lastName: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field htmlFor="sf-cat" label="Staff category" required>
            <select
              id="sf-cat"
              value={form.category}
              onChange={(e) => {
                const cat = e.target.value;
                setForm((f) => ({
                  ...f,
                  category: cat,
                  accountRole: cat === "TEACHING" ? "TEACHER" : "STAFF",
                }));
              }}
              className={selectControlClass}
            >
              {Object.entries(STAFF_CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="sf-gender" label="Gender">
            <select
              id="sf-gender"
              value={form.gender}
              onChange={(e) => setForm((f) => ({ ...f, gender: e.target.value }))}
              className={selectControlClass}
            >
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
          </Field>
          <Field htmlFor="sf-branch" label="Campus / Branch">
            <select
              id="sf-branch"
              value={form.branchId}
              onChange={(e) => setForm((f) => ({ ...f, branchId: e.target.value }))}
              className={selectControlClass}
            >
              <option value="">All branches / Head office</option>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>
                  {b.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field htmlFor="sf-no" label="Staff number" hint={isEdit ? "Assigned staff ID" : "Leave blank to auto-generate"}>
            <input
              id="sf-no"
              value={form.staffNo}
              disabled={isEdit}
              onChange={(e) => setForm((f) => ({ ...f, staffNo: e.target.value }))}
              placeholder="Auto (e.g. STF-010)"
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="sf-dob" label="Date of birth">
            <input
              id="sf-dob"
              type="date"
              value={form.dateOfBirth}
              onChange={(e) => setForm((f) => ({ ...f, dateOfBirth: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="sf-joined" label="Date joined">
            <input
              id="sf-joined"
              type="date"
              value={form.dateJoined}
              onChange={(e) => setForm((f) => ({ ...f, dateJoined: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>

        <div className="grid gap-4 sm:grid-cols-3">
          <Field htmlFor="sf-nid" label="National ID">
            <input
              id="sf-nid"
              value={form.nationalId}
              onChange={(e) => setForm((f) => ({ ...f, nationalId: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="sf-phone" label="Phone">
            <input
              id="sf-phone"
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              placeholder="+2547..."
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="sf-email" label="Work email">
            <input
              id="sf-email"
              type="email"
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>

        <Field htmlFor="sf-address" label="Physical address">
          <input
            id="sf-address"
            value={form.address}
            onChange={(e) => setForm((f) => ({ ...f, address: e.target.value }))}
            className={inputControlClass}
          />
        </Field>

        {!isEdit ? (
          <div className="space-y-4 border-t border-line-soft pt-4">
            <label className="flex items-center gap-2.5 text-sm font-semibold text-deep">
              <input
                type="checkbox"
                checked={form.includeEmployment}
                onChange={(e) => setForm((f) => ({ ...f, includeEmployment: e.target.checked }))}
                className="size-4 rounded border-line text-forest focus:ring-forest"
              />
              Add initial employment contract
            </label>

            {form.includeEmployment ? (
              <div className="grid gap-4 sm:grid-cols-3">
                <Field htmlFor="sf-job" label="Job title" required>
                  <input
                    id="sf-job"
                    required={form.includeEmployment}
                    value={form.jobTitle}
                    onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
                    placeholder="e.g. Mathematics Teacher"
                    className={inputControlClass}
                  />
                </Field>
                <Field htmlFor="sf-dept" label="Department">
                  <select
                    id="sf-dept"
                    value={form.departmentId}
                    onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
                    className={selectControlClass}
                  >
                    <option value="">Unassigned</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field htmlFor="sf-employer" label="Employer">
                  <select
                    id="sf-employer"
                    value={form.employerType}
                    onChange={(e) => setForm((f) => ({ ...f, employerType: e.target.value }))}
                    className={selectControlClass}
                  >
                    {Object.entries(EMPLOYER_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field htmlFor="sf-contract" label="Contract type">
                  <select
                    id="sf-contract"
                    value={form.contractType}
                    onChange={(e) => setForm((f) => ({ ...f, contractType: e.target.value }))}
                    className={selectControlClass}
                  >
                    {Object.entries(CONTRACT_TYPE_LABELS).map(([k, lbl]) => (
                      <option key={k} value={k}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field htmlFor="sf-tsc" label="TSC number">
                  <input
                    id="sf-tsc"
                    value={form.tscNumber}
                    onChange={(e) => setForm((f) => ({ ...f, tscNumber: e.target.value }))}
                    className={inputControlClass}
                  />
                </Field>
                <Field htmlFor="sf-rep" label="Reports to">
                  <select
                    id="sf-rep"
                    value={form.reportsToStaffId}
                    onChange={(e) => setForm((f) => ({ ...f, reportsToStaffId: e.target.value }))}
                    className={selectControlClass}
                  >
                    <option value="">None</option>
                    {staffOptions.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.staffNo})
                      </option>
                    ))}
                  </select>
                </Field>
              </div>
            ) : null}

            <div className="border-t border-line-soft pt-3">
              <label className="flex items-center gap-2.5 text-sm font-semibold text-deep">
                <input
                  type="checkbox"
                  checked={form.createLoginAccount}
                  onChange={(e) => setForm((f) => ({ ...f, createLoginAccount: e.target.checked }))}
                  className="size-4 rounded border-line text-forest focus:ring-forest"
                />
                Provision School SMIS login account immediately
              </label>

              {form.createLoginAccount ? (
                <div className="mt-3 space-y-3">
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field htmlFor="sf-accrole" label="System role">
                      <select
                        id="sf-accrole"
                        value={form.accountRole}
                        onChange={(e) => setForm((f) => ({ ...f, accountRole: e.target.value }))}
                        className={selectControlClass}
                      >
                        <option value="TEACHER">Teacher</option>
                        <option value="STAFF">Staff (module scoped)</option>
                        <option value="BURSAR">Bursar</option>
                        <option value="MANAGER">Manager</option>
                        <option value="BRANCH_ADMIN">Branch Admin</option>
                      </select>
                    </Field>
                    {form.accountRole === "STAFF" ? (
                      <div className="flex items-end pb-2">
                        <label className="flex items-center gap-2 text-xs font-semibold text-deep">
                          <input
                            type="checkbox"
                            checked={form.canViewStatutory}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                canViewStatutory: e.target.checked,
                                modulePermissions: e.target.checked
                                  ? Array.from(new Set([...f.modulePermissions, "STAFF_MANAGEMENT"]))
                                  : f.modulePermissions,
                              }))
                            }
                            className="size-4 rounded border-line text-forest"
                          />
                          Allow statutory & bank details access
                        </label>
                      </div>
                    ) : null}
                  </div>
                  {form.accountRole === "STAFF" ? (
                    <div className="grid gap-2 sm:grid-cols-3">
                      {STAFF_MODULE_OPTIONS.map((mod) => (
                        <label key={mod.key} className="flex items-center gap-2 text-xs text-deep">
                          <input
                            type="checkbox"
                            checked={form.modulePermissions.includes(mod.key)}
                            onChange={(e) =>
                              setForm((f) => ({
                                ...f,
                                modulePermissions: e.target.checked
                                  ? [...f.modulePermissions, mod.key]
                                  : f.modulePermissions.filter((m) => m !== mod.key),
                              }))
                            }
                            className="size-4 rounded border-line text-forest"
                          />
                          {mod.label}
                        </label>
                      ))}
                    </div>
                  ) : null}
                </div>
              ) : null}
            </div>
          </div>
        ) : null}
      </form>
    </StaffModal>
  );
}

export function EmploymentModal({
  schoolId,
  staffId,
  initialEmployment = null,
  meta = {},
  onClose,
  onCompleted,
}) {
  const isEdit = Boolean(initialEmployment);
  const departments = meta.departments || [];
  const staffOptions = (meta.staffOptions || []).filter((s) => s.id !== staffId);
  const [form, setForm] = useState({
    employerType: initialEmployment?.employerType || "BOM",
    tscNumber: initialEmployment?.tscNumber || "",
    jobTitle: initialEmployment?.jobTitle || "",
    departmentId: initialEmployment?.departmentId || "",
    contractType: initialEmployment?.contractType || "PERMANENT",
    startDate: initialEmployment?.startDate || new Date().toISOString().slice(0, 10),
    endDate: initialEmployment?.endDate || "",
    probationEndDate: initialEmployment?.probationEndDate || "",
    reportsToStaffId: initialEmployment?.reportsToStaffId || "",
    notes: initialEmployment?.notes || "",
    isCurrent: initialEmployment ? Boolean(initialEmployment.isCurrent) : true,
  });

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        schoolId,
        staffId,
        employerType: form.employerType,
        tscNumber: form.tscNumber.trim() || null,
        jobTitle: form.jobTitle.trim(),
        departmentId: form.departmentId || null,
        contractType: form.contractType,
        startDate: form.startDate,
        endDate: form.endDate || null,
        probationEndDate: form.probationEndDate || null,
        reportsToStaffId: form.reportsToStaffId || null,
        notes: form.notes.trim() || null,
        isCurrent: form.isCurrent,
      };
      return isEdit
        ? updateStaffEmployment({ ...payload, employmentId: initialEmployment.id })
        : addStaffEmployment(payload);
    },
    onSuccess: () => {
      notifySuccess(isEdit ? "Contract updated" : "Contract added");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save employment record"),
  });

  return (
    <StaffModal
      icon={Briefcase}
      eyebrow="Employment History"
      title={isEdit ? "Update employment contract" : "Add employment record"}
      subtitle="History is preserved cleanly whenever contracts, promotions, or terms change."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="employment-modal-form"
            disabled={mutation.isPending || !form.jobTitle.trim()}
          >
            {mutation.isPending ? "Saving…" : isEdit ? "Update contract" : "Save contract"}
          </Button>
        </div>
      }
    >
      <form
        id="employment-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="em-job" label="Job title" required>
            <input
              id="em-job"
              required
              value={form.jobTitle}
              onChange={(e) => setForm((f) => ({ ...f, jobTitle: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="em-dept" label="Department">
            <select
              id="em-dept"
              value={form.departmentId}
              onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              className={selectControlClass}
            >
              <option value="">Unassigned</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="em-employer" label="Employer type" required>
            <select
              id="em-employer"
              value={form.employerType}
              onChange={(e) => setForm((f) => ({ ...f, employerType: e.target.value }))}
              className={selectControlClass}
            >
              {Object.entries(EMPLOYER_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="em-contract" label="Contract type" required>
            <select
              id="em-contract"
              value={form.contractType}
              onChange={(e) => setForm((f) => ({ ...f, contractType: e.target.value }))}
              className={selectControlClass}
            >
              {Object.entries(CONTRACT_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="em-tsc" label="TSC number">
            <input
              id="em-tsc"
              value={form.tscNumber}
              onChange={(e) => setForm((f) => ({ ...f, tscNumber: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="em-reports" label="Reports to">
            <select
              id="em-reports"
              value={form.reportsToStaffId}
              onChange={(e) => setForm((f) => ({ ...f, reportsToStaffId: e.target.value }))}
              className={selectControlClass}
            >
              <option value="">None</option>
              {staffOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.staffNo})
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="em-start" label="Start date" required>
            <input
              id="em-start"
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="em-end" label="Contract end date">
            <input
              id="em-end"
              type="date"
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="em-prob" label="Probation end date">
            <input
              id="em-prob"
              type="date"
              value={form.probationEndDate}
              onChange={(e) => setForm((f) => ({ ...f, probationEndDate: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <div className="flex items-end pb-2">
            <label className="flex items-center gap-2 text-xs font-semibold text-deep">
              <input
                type="checkbox"
                checked={form.isCurrent}
                onChange={(e) => setForm((f) => ({ ...f, isCurrent: e.target.checked }))}
                className="size-4 rounded border-line text-forest"
              />
              Set as current active contract
            </label>
          </div>
        </div>
        <Field htmlFor="em-notes" label="Notes">
          <textarea
            id="em-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            className={textareaControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}

export function DepartmentModal({
  schoolId,
  initialDepartment = null,
  staffOptions = [],
  onClose,
  onCompleted,
}) {
  const isEdit = Boolean(initialDepartment);
  const [form, setForm] = useState({
    name: initialDepartment?.name || "",
    code: initialDepartment?.code || "",
    headStaffId: initialDepartment?.headStaffId || "",
    description: initialDepartment?.description || "",
    isActive: initialDepartment ? initialDepartment.isActive !== false : true,
  });

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        schoolId,
        name: form.name.trim(),
        code: form.code.trim() || null,
        headStaffId: form.headStaffId || null,
        description: form.description.trim() || null,
        isActive: form.isActive,
      };
      return isEdit
        ? updateDepartment({ ...payload, deptId: initialDepartment.id })
        : createDepartment(payload);
    },
    onSuccess: () => {
      notifySuccess(isEdit ? "Department updated" : "Department created");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save department"),
  });

  return (
    <StaffModal
      icon={Building2}
      eyebrow="Departments"
      title={isEdit ? `Edit ${initialDepartment.name}` : "Create department"}
      subtitle="Assign a Head of Department to enable two-level leave approvals."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="dept-modal-form"
            disabled={mutation.isPending || !form.name.trim()}
          >
            {mutation.isPending ? "Saving…" : isEdit ? "Save department" : "Create department"}
          </Button>
        </div>
      }
    >
      <form
        id="dept-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="dp-name" label="Department name" required>
            <input
              id="dp-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="dp-code" label="Short code">
            <input
              id="dp-code"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              placeholder="e.g. SCI"
              className={inputControlClass}
            />
          </Field>
        </div>
        <Field htmlFor="dp-head" label="Head of department (HOD)">
          <select
            id="dp-head"
            value={form.headStaffId}
            onChange={(e) => setForm((f) => ({ ...f, headStaffId: e.target.value }))}
            className={selectControlClass}
          >
            <option value="">No HOD assigned</option>
            {staffOptions.map((s) => (
              <option key={s.id} value={s.id}>
                {s.fullName} ({s.staffNo})
              </option>
            ))}
          </select>
        </Field>
        <Field htmlFor="dp-desc" label="Description">
          <textarea
            id="dp-desc"
            rows={2}
            value={form.description}
            onChange={(e) => setForm((f) => ({ ...f, description: e.target.value }))}
            className={textareaControlClass}
          />
        </Field>
        <label className="flex items-center gap-2 text-xs font-semibold text-deep">
          <input
            type="checkbox"
            checked={form.isActive}
            onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
            className="size-4 rounded border-line text-forest"
          />
          Department active
        </label>
      </form>
    </StaffModal>
  );
}

export function QualificationModal({ schoolId, staffId, onClose, onCompleted }) {
  const [form, setForm] = useState({
    type: "DEGREE",
    title: "",
    institution: "",
    yearAwarded: String(new Date().getFullYear()),
    registrationNo: "",
    expiresAt: "",
    documentUrl: "",
  });

  const mutation = useMutation({
    mutationFn: () =>
      addStaffQualification({
        schoolId,
        staffId,
        type: form.type,
        title: form.title.trim(),
        institution: form.institution.trim(),
        yearAwarded: Number(form.yearAwarded),
        registrationNo: form.registrationNo.trim() || null,
        expiresAt: form.expiresAt || null,
        documentUrl: form.documentUrl.trim() || null,
      }),
    onSuccess: () => {
      notifySuccess("Qualification added");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save qualification"),
  });

  return (
    <StaffModal
      icon={GraduationCap}
      eyebrow="Credentials"
      title="Add qualification or certification"
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" form="qual-modal-form" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save qualification"}
          </Button>
        </div>
      }
    >
      <form
        id="qual-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="ql-type" label="Credential type" required>
            <select
              id="ql-type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className={selectControlClass}
            >
              {Object.entries(QUALIFICATION_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="ql-year" label="Year awarded" required>
            <input
              id="ql-year"
              type="number"
              min="1950"
              max="2100"
              required
              value={form.yearAwarded}
              onChange={(e) => setForm((f) => ({ ...f, yearAwarded: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <Field htmlFor="ql-title" label="Qualification title" required>
          <input
            id="ql-title"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. B.Ed Science (Mathematics)"
            className={inputControlClass}
          />
        </Field>
        <Field htmlFor="ql-inst" label="Awarding institution / board" required>
          <input
            id="ql-inst"
            required
            value={form.institution}
            onChange={(e) => setForm((f) => ({ ...f, institution: e.target.value }))}
            className={inputControlClass}
          />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="ql-reg" label="Registration / license number">
            <input
              id="ql-reg"
              value={form.registrationNo}
              onChange={(e) => setForm((f) => ({ ...f, registrationNo: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="ql-exp" label="Expiry date (if renewable)">
            <input
              id="ql-exp"
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <Field htmlFor="ql-url" label="Certificate URL">
          <input
            id="ql-url"
            value={form.documentUrl}
            onChange={(e) => setForm((f) => ({ ...f, documentUrl: e.target.value }))}
            placeholder="/uploads/certificate.pdf or https://…"
            className={inputControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}

export function SpecializationModal({ schoolId, staffId, subjects = [], onClose, onCompleted }) {
  const [form, setForm] = useState({
    subjectId: subjects[0]?.id || "",
    level: "JUNIOR_SECONDARY",
    isPrimary: true,
  });

  const mutation = useMutation({
    mutationFn: () =>
      upsertStaffSpecialization({
        schoolId,
        staffId,
        subjectId: form.subjectId,
        level: form.level,
        isPrimary: form.isPrimary,
      }),
    onSuccess: () => {
      notifySuccess("Subject specialization saved");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save specialization"),
  });

  return (
    <StaffModal
      icon={BookOpen}
      eyebrow="Teaching Competency"
      title="Add subject specialization"
      subtitle="Feeds Timetable subject allocations and teacher substitution cover suggestions."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="spec-modal-form"
            disabled={mutation.isPending || !form.subjectId}
          >
            {mutation.isPending ? "Saving…" : "Save specialization"}
          </Button>
        </div>
      }
    >
      <form
        id="spec-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <Field htmlFor="sp-sub" label="Subject" required>
          <select
            id="sp-sub"
            required
            value={form.subjectId}
            onChange={(e) => setForm((f) => ({ ...f, subjectId: e.target.value }))}
            className={selectControlClass}
          >
            {subjects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} {s.code ? `(${s.code})` : ""}
              </option>
            ))}
          </select>
        </Field>
        <Field htmlFor="sp-lvl" label="Teaching level" required>
          <select
            id="sp-lvl"
            value={form.level}
            onChange={(e) => setForm((f) => ({ ...f, level: e.target.value }))}
            className={selectControlClass}
          >
            <option value="EARLY_YEARS">Early Years</option>
            <option value="PRIMARY">Primary</option>
            <option value="JUNIOR_SECONDARY">Junior Secondary</option>
            <option value="SENIOR_SECONDARY">Senior Secondary</option>
          </select>
        </Field>
        <label className="flex items-center gap-2 text-xs font-semibold text-deep">
          <input
            type="checkbox"
            checked={form.isPrimary}
            onChange={(e) => setForm((f) => ({ ...f, isPrimary: e.target.checked }))}
            className="size-4 rounded border-line text-forest"
          />
          Primary specialist subject
        </label>
      </form>
    </StaffModal>
  );
}

export function RoleAssignmentModal({
  schoolId,
  initialStaffId = "",
  meta = {},
  onClose,
  onCompleted,
}) {
  const years = meta.academicYears || [];
  const defaultYear = years.find((y) => y.isCurrent)?.id || years[0]?.id || "";
  const streams = meta.streams || [];
  const departments = meta.departments || [];
  const activities = meta.activities || [];
  const staffOptions = meta.staffOptions || [];

  const [form, setForm] = useState({
    staffId: initialStaffId || staffOptions[0]?.id || "",
    academicYearId: defaultYear,
    role: "CLASS_TEACHER",
    streamId: streams[0]?.id || "",
    departmentId: departments[0]?.id || "",
    activityId: activities[0]?.id || "",
    customTitle: "",
  });

  const selectedStream = streams.find((s) => s.id === form.streamId);

  const mutation = useMutation({
    mutationFn: () =>
      createStaffRoleAssignment({
        schoolId,
        staffId: form.staffId,
        academicYearId: form.academicYearId,
        role: form.role,
        classLevelId:
          form.role === "CLASS_TEACHER" ? selectedStream?.classLevelId || null : null,
        streamId: form.role === "CLASS_TEACHER" ? form.streamId || null : null,
        departmentId: form.role === "HOD" ? form.departmentId || null : null,
        activityId:
          form.role === "PATRON" || form.role === "COACH"
            ? form.activityId || null
            : null,
        customTitle: form.customTitle.trim() || null,
        isActive: true,
      }),
    onSuccess: () => {
      notifySuccess("Role assignment saved");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to assign role"),
  });

  return (
    <StaffModal
      icon={Briefcase}
      eyebrow="Yearly Duties"
      title="Assign school role"
      subtitle="Enforces one active Class Teacher per stream per academic year."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="role-assign-modal-form"
            disabled={mutation.isPending || !form.staffId || !form.academicYearId}
          >
            {mutation.isPending ? "Saving…" : "Assign role"}
          </Button>
        </div>
      }
    >
      <form
        id="role-assign-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="ra-staff" label="Staff member" required>
            <select
              id="ra-staff"
              disabled={Boolean(initialStaffId)}
              value={form.staffId}
              onChange={(e) => setForm((f) => ({ ...f, staffId: e.target.value }))}
              className={selectControlClass}
            >
              {staffOptions.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.staffNo})
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="ra-year" label="Academic year" required>
            <select
              id="ra-year"
              value={form.academicYearId}
              onChange={(e) => setForm((f) => ({ ...f, academicYearId: e.target.value }))}
              className={selectControlClass}
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <Field htmlFor="ra-role" label="Duty role" required>
          <select
            id="ra-role"
            value={form.role}
            onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
            className={selectControlClass}
          >
            {Object.entries(STAFF_ROLE_LABELS).map(([k, lbl]) => (
              <option key={k} value={k}>
                {lbl}
              </option>
            ))}
          </select>
        </Field>
        {form.role === "CLASS_TEACHER" ? (
          <Field htmlFor="ra-stream" label="Assigned class stream" required>
            <select
              id="ra-stream"
              value={form.streamId}
              onChange={(e) => setForm((f) => ({ ...f, streamId: e.target.value }))}
              className={selectControlClass}
            >
              {streams.map((st) => (
                <option key={st.id} value={st.id}>
                  {st.className ? `${st.className} · ${st.name}` : st.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {form.role === "HOD" ? (
          <Field htmlFor="ra-dept" label="Department" required>
            <select
              id="ra-dept"
              value={form.departmentId}
              onChange={(e) => setForm((f) => ({ ...f, departmentId: e.target.value }))}
              className={selectControlClass}
            >
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        {form.role === "PATRON" || form.role === "COACH" ? (
          <Field htmlFor="ra-act" label="Co-curricular club / sport">
            <select
              id="ra-act"
              value={form.activityId}
              onChange={(e) => setForm((f) => ({ ...f, activityId: e.target.value }))}
              className={selectControlClass}
            >
              <option value="">Any / Unlinked</option>
              {activities.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}
        <Field htmlFor="ra-title" label="Custom title (optional)">
          <input
            id="ra-title"
            value={form.customTitle}
            onChange={(e) => setForm((f) => ({ ...f, customTitle: e.target.value }))}
            placeholder="e.g. Senior Games Master"
            className={inputControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}

export function RollForwardRolesModal({ schoolId, academicYears = [], onClose, onCompleted }) {
  const [fromYearId, setFromYearId] = useState(
    academicYears.find((y) => y.isCurrent)?.id || academicYears[0]?.id || "",
  );
  const [toYearId, setToYearId] = useState(
    academicYears.find((y) => !y.isCurrent)?.id || academicYears[1]?.id || "",
  );
  const [overwriteExisting, setOverwriteExisting] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      rollForwardStaffRoles({
        schoolId,
        fromAcademicYearId: fromYearId,
        toAcademicYearId: toYearId,
        overwriteExisting,
      }),
    onSuccess: (res) => {
      notifySuccess(
        `Rolled forward ${res.createdCount} role assignment(s)`,
        res.skippedCount ? `${res.skippedCount} skipped due to exits or duplicates` : undefined,
      );
      onCompleted?.(res);
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to roll forward role assignments"),
  });

  return (
    <StaffModal
      icon={RefreshCw}
      eyebrow="Academic Year Rollover"
      title="Roll forward role assignments"
      subtitle="Copy active class teachers, HODs, and patrons from one academic year into the next."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="button"
            disabled={mutation.isPending || !fromYearId || !toYearId || fromYearId === toYearId}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending ? "Rolling forward…" : "Roll forward roles"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="rf-from" label="Copy from year">
            <select
              id="rf-from"
              value={fromYearId}
              onChange={(e) => setFromYearId(e.target.value)}
              className={selectControlClass}
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="rf-to" label="Copy into year">
            <select
              id="rf-to"
              value={toYearId}
              onChange={(e) => setToYearId(e.target.value)}
              className={selectControlClass}
            >
              {academicYears.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-deep">
          <input
            type="checkbox"
            checked={overwriteExisting}
            onChange={(e) => setOverwriteExisting(e.target.checked)}
            className="size-4 rounded border-line text-forest"
          />
          Replace existing role assignments in the target academic year
        </label>
      </div>
    </StaffModal>
  );
}

export function DocumentModal({ schoolId, staffId, onClose, onCompleted }) {
  const [form, setForm] = useState({
    type: "CONTRACT",
    title: "",
    fileUrl: "",
    expiresAt: "",
    notes: "",
  });

  const mutation = useMutation({
    mutationFn: () =>
      addStaffDocument({
        schoolId,
        staffId,
        type: form.type,
        title: form.title.trim(),
        fileUrl: form.fileUrl.trim(),
        expiresAt: form.expiresAt || null,
        notes: form.notes.trim() || null,
      }),
    onSuccess: () => {
      notifySuccess("Document saved");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save document"),
  });

  return (
    <StaffModal
      icon={FileText}
      eyebrow="HR File"
      title="Add staff document"
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" form="doc-modal-form" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save document"}
          </Button>
        </div>
      }
    >
      <form
        id="doc-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="dc-type" label="Document type" required>
            <select
              id="dc-type"
              value={form.type}
              onChange={(e) => setForm((f) => ({ ...f, type: e.target.value }))}
              className={selectControlClass}
            >
              {Object.entries(DOCUMENT_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="dc-exp" label="Expiry date (for alerts)">
            <input
              id="dc-exp"
              type="date"
              value={form.expiresAt}
              onChange={(e) => setForm((f) => ({ ...f, expiresAt: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <Field htmlFor="dc-title" label="Document title" required>
          <input
            id="dc-title"
            required
            value={form.title}
            onChange={(e) => setForm((f) => ({ ...f, title: e.target.value }))}
            placeholder="e.g. Signed 2026 Appointment Letter"
            className={inputControlClass}
          />
        </Field>
        <Field htmlFor="dc-url" label="File URL" required>
          <input
            id="dc-url"
            required
            value={form.fileUrl}
            onChange={(e) => setForm((f) => ({ ...f, fileUrl: e.target.value }))}
            placeholder="/uploads/staff/appointment.pdf or https://…"
            className={inputControlClass}
          />
        </Field>
        <Field htmlFor="dc-notes" label="Notes">
          <textarea
            id="dc-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            className={textareaControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}

export function EmergencyContactModal({ schoolId, staffId, onClose, onCompleted }) {
  const [form, setForm] = useState({
    name: "",
    relationship: "Spouse",
    phone: "",
    altPhone: "",
    isPrimary: true,
  });

  const mutation = useMutation({
    mutationFn: () =>
      addStaffEmergencyContact({
        schoolId,
        staffId,
        name: form.name.trim(),
        relationship: form.relationship.trim(),
        phone: form.phone.trim(),
        altPhone: form.altPhone.trim() || null,
        isPrimary: form.isPrimary,
      }),
    onSuccess: () => {
      notifySuccess("Emergency contact added");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save emergency contact"),
  });

  return (
    <StaffModal
      icon={PhoneCall}
      eyebrow="Emergency Contacts"
      title="Add emergency contact"
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" form="ec-modal-form" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save contact"}
          </Button>
        </div>
      }
    >
      <form
        id="ec-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="ec-name" label="Full name" required>
            <input
              id="ec-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="ec-rel" label="Relationship" required>
            <input
              id="ec-rel"
              required
              value={form.relationship}
              onChange={(e) => setForm((f) => ({ ...f, relationship: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="ec-phone" label="Primary phone" required>
            <input
              id="ec-phone"
              required
              value={form.phone}
              onChange={(e) => setForm((f) => ({ ...f, phone: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="ec-alt" label="Alternate phone">
            <input
              id="ec-alt"
              value={form.altPhone}
              onChange={(e) => setForm((f) => ({ ...f, altPhone: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <label className="flex items-center gap-2 text-xs font-semibold text-deep">
          <input
            type="checkbox"
            checked={form.isPrimary}
            onChange={(e) => setForm((f) => ({ ...f, isPrimary: e.target.checked }))}
            className="size-4 rounded border-line text-forest"
          />
          Mark as primary emergency contact
        </label>
      </form>
    </StaffModal>
  );
}

export function StatutoryModal({
  schoolId,
  staffId,
  initialStatutory = null,
  onClose,
  onCompleted,
}) {
  const [form, setForm] = useState({
    kraPin: initialStatutory?.kraPin || "",
    nssfNo: initialStatutory?.nssfNo || "",
    shaNo: initialStatutory?.shaNo || "",
    bankName: initialStatutory?.bankName || "",
    bankBranch: initialStatutory?.bankBranch || "",
    bankAccountName: initialStatutory?.bankAccountName || "",
    bankAccount: initialStatutory?.bankAccount || "",
    reason: "",
    requireTwoPersonApproval: false,
  });

  const mutation = useMutation({
    mutationFn: () =>
      updateStaffStatutory({
        schoolId,
        staffId,
        ...(form.kraPin.trim() ? { kraPin: form.kraPin.trim() } : {}),
        ...(form.nssfNo.trim() ? { nssfNo: form.nssfNo.trim() } : {}),
        ...(form.shaNo.trim() ? { shaNo: form.shaNo.trim() } : {}),
        ...(form.bankName.trim() ? { bankName: form.bankName.trim() } : {}),
        ...(form.bankBranch.trim() ? { bankBranch: form.bankBranch.trim() } : {}),
        ...(form.bankAccountName.trim()
          ? { bankAccountName: form.bankAccountName.trim() }
          : {}),
        ...(form.bankAccount.trim() ? { bankAccount: form.bankAccount.trim() } : {}),
        reason: form.reason.trim() || undefined,
        requireTwoPersonApproval: form.requireTwoPersonApproval,
      }),
    onSuccess: () => {
      notifySuccess(
        form.requireTwoPersonApproval
          ? "Bank change queued for second-person approval"
          : "Statutory details saved securely",
      );
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to update statutory details"),
  });

  return (
    <StaffModal
      icon={KeyRound}
      eyebrow="Encrypted Statutory & Payroll Data"
      title="Update statutory & bank details"
      subtitle="All changes are encrypted at rest and logged in the HR security audit trail."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button type="submit" form="stat-modal-form" disabled={mutation.isPending}>
            {mutation.isPending ? "Saving…" : "Save statutory details"}
          </Button>
        </div>
      }
    >
      <form
        id="stat-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field htmlFor="st-kra" label="KRA PIN">
            <input
              id="st-kra"
              value={form.kraPin}
              onChange={(e) => setForm((f) => ({ ...f, kraPin: e.target.value }))}
              placeholder="A00..."
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="st-nssf" label="NSSF number">
            <input
              id="st-nssf"
              value={form.nssfNo}
              onChange={(e) => setForm((f) => ({ ...f, nssfNo: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="st-sha" label="SHA / SHIF number">
            <input
              id="st-sha"
              value={form.shaNo}
              onChange={(e) => setForm((f) => ({ ...f, shaNo: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>

        <div className="grid gap-4 border-t border-line-soft pt-4 sm:grid-cols-2">
          <Field htmlFor="st-bank" label="Bank name">
            <input
              id="st-bank"
              value={form.bankName}
              onChange={(e) => setForm((f) => ({ ...f, bankName: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="st-bbranch" label="Bank branch">
            <input
              id="st-bbranch"
              value={form.bankBranch}
              onChange={(e) => setForm((f) => ({ ...f, bankBranch: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="st-aname" label="Account holder name">
            <input
              id="st-aname"
              value={form.bankAccountName}
              onChange={(e) => setForm((f) => ({ ...f, bankAccountName: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="st-ano" label="Bank account number">
            <input
              id="st-ano"
              value={form.bankAccount}
              onChange={(e) => setForm((f) => ({ ...f, bankAccount: e.target.value }))}
              placeholder="Enter new account to replace existing"
              className={inputControlClass}
            />
          </Field>
        </div>

        <Field
          htmlFor="st-reason"
          label="Change reason"
          hint="Required when replacing existing bank account details."
        >
          <input
            id="st-reason"
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            placeholder="e.g. Verified bank account update letter"
            className={inputControlClass}
          />
        </Field>

        <label className="flex items-center gap-2 text-xs font-semibold text-deep">
          <input
            type="checkbox"
            checked={form.requireTwoPersonApproval}
            onChange={(e) =>
              setForm((f) => ({ ...f, requireTwoPersonApproval: e.target.checked }))
            }
            className="size-4 rounded border-line text-forest"
          />
          Require second-person HR / Finance approval before activating bank change
        </label>
      </form>
    </StaffModal>
  );
}

export function StatusChangeModal({
  schoolId,
  profile,
  exitChecklistItems = [],
  onClose,
  onCompleted,
}) {
  const [form, setForm] = useState({
    toStatus: profile?.status === "ACTIVE" ? "ON_LEAVE" : "ACTIVE",
    effectiveDate: new Date().toISOString().slice(0, 10),
    reason: "",
    notes: "",
    requireTwoPersonApproval: false,
    exitChecklist: { ...(profile?.exitChecklist || {}) },
  });

  const isTerminal = TERMINAL_STATUSES.includes(form.toStatus);

  const mutation = useMutation({
    mutationFn: () =>
      changeStaffStatus({
        schoolId,
        staffId: profile.id,
        toStatus: form.toStatus,
        effectiveDate: form.effectiveDate,
        reason: form.reason.trim(),
        notes: form.notes.trim() || null,
        requireTwoPersonApproval:
          form.toStatus === "TERMINATED" ? form.requireTwoPersonApproval : false,
        exitChecklist: isTerminal ? form.exitChecklist : undefined,
      }),
    onSuccess: (res) => {
      notifySuccess(
        res?.pendingApproval
          ? "Termination queued for second-person approval"
          : `Status updated to ${STAFF_STATUS_LABELS[form.toStatus] || form.toStatus}`,
      );
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to update staff status"),
  });

  return (
    <StaffModal
      icon={ShieldAlert}
      eyebrow="Staff Lifecycle & Offboarding"
      title={`Change status · ${profile.fullName}`}
      subtitle="Terminal exit statuses deactivate system logins, end open contracts, and set statutory retention."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="status-change-form"
            disabled={mutation.isPending || !form.reason.trim()}
          >
            {mutation.isPending ? "Saving…" : "Confirm status change"}
          </Button>
        </div>
      }
    >
      <form
        id="status-change-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="sc-to" label="New status" required>
            <select
              id="sc-to"
              value={form.toStatus}
              onChange={(e) => setForm((f) => ({ ...f, toStatus: e.target.value }))}
              className={selectControlClass}
            >
              {Object.entries(STAFF_STATUS_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="sc-date" label="Effective date" required>
            <input
              id="sc-date"
              type="date"
              required
              value={form.effectiveDate}
              onChange={(e) => setForm((f) => ({ ...f, effectiveDate: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <Field htmlFor="sc-reason" label="Reason" required>
          <input
            id="sc-reason"
            required
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            placeholder="Document formal reason for this lifecycle change"
            className={inputControlClass}
          />
        </Field>
        {form.toStatus === "TERMINATED" ? (
          <label className="flex items-center gap-2 text-xs font-semibold text-deep">
            <input
              type="checkbox"
              checked={form.requireTwoPersonApproval}
              onChange={(e) =>
                setForm((f) => ({ ...f, requireTwoPersonApproval: e.target.checked }))
              }
              className="size-4 rounded border-line text-forest"
            />
            Require second-person administrator approval before revoking access
          </label>
        ) : null}
        {isTerminal && exitChecklistItems.length > 0 ? (
          <div className="space-y-2 border-t border-line-soft pt-3">
            <p className="text-xs font-semibold text-deep">Exit clearance checklist</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {exitChecklistItems.map((item) => (
                <label key={item.key} className="flex items-center gap-2 text-xs text-deep">
                  <input
                    type="checkbox"
                    checked={Boolean(form.exitChecklist?.[item.key])}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        exitChecklist: { ...f.exitChecklist, [item.key]: e.target.checked },
                      }))
                    }
                    className="size-4 rounded border-line text-forest"
                  />
                  {item.label}
                </label>
              ))}
            </div>
          </div>
        ) : null}
        <Field htmlFor="sc-notes" label="Notes">
          <textarea
            id="sc-notes"
            rows={2}
            value={form.notes}
            onChange={(e) => setForm((f) => ({ ...f, notes: e.target.value }))}
            className={textareaControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}

export function AccountAccessModal({
  schoolId,
  profile,
  account = null,
  onClose,
  onCompleted,
}) {
  const hasAccount = Boolean(account?.id);
  const [form, setForm] = useState({
    email: account?.email || profile?.email || "",
    role:
      account?.role ||
      (profile?.category === "TEACHING" ? "TEACHER" : "STAFF"),
    isActive: account ? Boolean(account.isActive) : true,
    modulePermissions: account?.modulePermissions || [],
    canViewStatutory: Boolean(account?.canViewStatutory),
  });

  const mutation = useMutation({
    mutationFn: (actionOverride = null) =>
      manageStaffAccount({
        schoolId,
        staffId: profile.id,
        action: actionOverride || (hasAccount ? "UPDATE_ACCESS" : "CREATE"),
        email: form.email.trim() || undefined,
        role: form.role,
        isActive: form.isActive,
        modulePermissions:
          form.role === "STAFF" ? form.modulePermissions : [],
        canViewStatutory:
          form.role === "STAFF" ? form.canViewStatutory : false,
      }),
    onSuccess: () => {
      notifySuccess(hasAccount ? "Account access updated" : "Login account created");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to update account access"),
  });

  return (
    <StaffModal
      icon={KeyRound}
      eyebrow="System Access & Permissions"
      title={hasAccount ? `Manage access · ${profile.fullName}` : `Create login · ${profile.fullName}`}
      subtitle="Control login role, StaffModuleAccess permissions, and statutory record visibility."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-between">
          <div>
            {hasAccount && account?.isActive ? (
              <Button
                type="button"
                variant="outline"
                disabled={mutation.isPending}
                onClick={() => mutation.mutate("DISABLE")}
              >
                Disable login
              </Button>
            ) : null}
          </div>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
            <Button
              type="submit"
              form="acc-modal-form"
              disabled={mutation.isPending || (!hasAccount && !form.email.trim())}
            >
              {mutation.isPending
                ? "Saving…"
                : hasAccount
                  ? "Save permissions"
                  : "Create login account"}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id="acc-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        {!hasAccount ? (
          <Field htmlFor="ac-email" label="Account email" required>
            <input
              id="ac-email"
              type="email"
              required
              value={form.email}
              onChange={(e) => setForm((f) => ({ ...f, email: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        ) : null}

        <div className="grid gap-4 sm:grid-cols-2">
          <Field htmlFor="ac-role" label="System role" required>
            <select
              id="ac-role"
              value={form.role}
              onChange={(e) => setForm((f) => ({ ...f, role: e.target.value }))}
              className={selectControlClass}
            >
              <option value="TEACHER">Teacher</option>
              <option value="STAFF">Staff (module permissions)</option>
              <option value="BURSAR">Bursar</option>
              <option value="MANAGER">Manager</option>
              <option value="BRANCH_ADMIN">Branch Admin</option>
              <option value="ADMIN">School Admin</option>
            </select>
          </Field>
          {hasAccount ? (
            <div className="flex items-end pb-2">
              <label className="flex items-center gap-2 text-xs font-semibold text-deep">
                <input
                  type="checkbox"
                  checked={form.isActive}
                  onChange={(e) => setForm((f) => ({ ...f, isActive: e.target.checked }))}
                  className="size-4 rounded border-line text-forest"
                />
                Login account active
              </label>
            </div>
          ) : null}
        </div>

        {form.role === "STAFF" ? (
          <div className="space-y-3 border-t border-line-soft pt-3">
            <p className="text-xs font-semibold text-deep">Module access permissions</p>
            <div className="grid gap-2 sm:grid-cols-2">
              {STAFF_MODULE_OPTIONS.map((mod) => (
                <label key={mod.key} className="flex items-center gap-2 text-xs text-deep">
                  <input
                    type="checkbox"
                    checked={form.modulePermissions.includes(mod.key)}
                    onChange={(e) =>
                      setForm((f) => ({
                        ...f,
                        modulePermissions: e.target.checked
                          ? [...f.modulePermissions, mod.key]
                          : f.modulePermissions.filter((m) => m !== mod.key),
                      }))
                    }
                    className="size-4 rounded border-line text-forest"
                  />
                  {mod.label}
                </label>
              ))}
            </div>
            <label className="flex items-center gap-2 pt-1 text-xs font-semibold text-deep">
              <input
                type="checkbox"
                checked={form.canViewStatutory}
                onChange={(e) =>
                  setForm((f) => ({
                    ...f,
                    canViewStatutory: e.target.checked,
                    modulePermissions: e.target.checked
                      ? Array.from(new Set([...f.modulePermissions, "STAFF_MANAGEMENT"]))
                      : f.modulePermissions,
                  }))
                }
                className="size-4 rounded border-line text-forest"
              />
              Grant statutory & bank record reveal permission
            </label>
          </div>
        ) : null}
      </form>
    </StaffModal>
  );
}

export function LeaveTypeModal({
  schoolId,
  initialLeaveType = null,
  onClose,
  onCompleted,
}) {
  const isEdit = Boolean(initialLeaveType);
  const [form, setForm] = useState({
    name: initialLeaveType?.name || "",
    code: initialLeaveType?.code || "",
    annualDays: String(initialLeaveType?.annualDays ?? 14),
    isPaid: initialLeaveType ? initialLeaveType.isPaid !== false : true,
    requiresApproval: initialLeaveType ? initialLeaveType.requiresApproval !== false : true,
    allowCarryOver: Boolean(initialLeaveType?.allowCarryOver),
    maxCarryOverDays: String(initialLeaveType?.maxCarryOverDays ?? 0),
    isActive: initialLeaveType ? initialLeaveType.isActive !== false : true,
  });

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        schoolId,
        name: form.name.trim(),
        code: form.code.trim() || undefined,
        annualDays: Number(form.annualDays),
        isPaid: form.isPaid,
        requiresApproval: form.requiresApproval,
        allowCarryOver: form.allowCarryOver,
        maxCarryOverDays: form.allowCarryOver ? Number(form.maxCarryOverDays || 0) : 0,
        isActive: form.isActive,
      };
      return isEdit
        ? updateLeaveType({ ...payload, leaveTypeId: initialLeaveType.id })
        : createLeaveType(payload);
    },
    onSuccess: () => {
      notifySuccess(isEdit ? "Leave type updated" : "Leave type created");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to save leave type"),
  });

  return (
    <StaffModal
      icon={CalendarPlus}
      eyebrow="Leave Policy"
      title={isEdit ? `Edit ${initialLeaveType.name}` : "Add leave type"}
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="lt-modal-form"
            disabled={mutation.isPending || !form.name.trim()}
          >
            {mutation.isPending ? "Saving…" : "Save leave type"}
          </Button>
        </div>
      }
    >
      <form
        id="lt-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-3">
          <Field htmlFor="lt-name" label="Leave type name" required>
            <input
              id="lt-name"
              required
              value={form.name}
              onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="lt-code" label="Code">
            <input
              id="lt-code"
              value={form.code}
              onChange={(e) => setForm((f) => ({ ...f, code: e.target.value }))}
              placeholder="e.g. ANNUAL"
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="lt-days" label="Annual days" required>
            <input
              id="lt-days"
              type="number"
              min="1"
              max="365"
              required
              value={form.annualDays}
              onChange={(e) => setForm((f) => ({ ...f, annualDays: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-xs font-semibold text-deep">
            <input
              type="checkbox"
              checked={form.isPaid}
              onChange={(e) => setForm((f) => ({ ...f, isPaid: e.target.checked }))}
              className="size-4 rounded border-line text-forest"
            />
            Paid leave (deducts from annual entitlement)
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-deep">
            <input
              type="checkbox"
              checked={form.requiresApproval}
              onChange={(e) => setForm((f) => ({ ...f, requiresApproval: e.target.checked }))}
              className="size-4 rounded border-line text-forest"
            />
            Requires approval workflow
          </label>
          <label className="flex items-center gap-2 text-xs font-semibold text-deep">
            <input
              type="checkbox"
              checked={form.allowCarryOver}
              onChange={(e) => setForm((f) => ({ ...f, allowCarryOver: e.target.checked }))}
              className="size-4 rounded border-line text-forest"
            />
            Allow unused days carry-over
          </label>
          {form.allowCarryOver ? (
            <Field htmlFor="lt-co" label="Max carry-over days">
              <input
                id="lt-co"
                type="number"
                min="0"
                max="90"
                value={form.maxCarryOverDays}
                onChange={(e) => setForm((f) => ({ ...f, maxCarryOverDays: e.target.value }))}
                className={inputControlClass}
              />
            </Field>
          ) : null}
        </div>
      </form>
    </StaffModal>
  );
}

export function LeaveRequestModal({
  schoolId,
  canSelectStaff = false,
  fixedStaffId = "",
  meta = {},
  onClose,
  onCompleted,
}) {
  const leaveTypes = (meta.leaveTypes || []).filter((lt) => lt.isActive !== false);
  const staffOptions = meta.staffOptions || [];
  const today = new Date().toISOString().slice(0, 10);

  const [form, setForm] = useState({
    staffId: fixedStaffId || staffOptions[0]?.id || "",
    leaveTypeId: leaveTypes[0]?.id || "",
    startDate: today,
    endDate: today,
    coverStaffId: "",
    reason: "",
  });

  const computedDays = useMemo(
    () => calculateWeekdaysPreview(form.startDate, form.endDate),
    [form.startDate, form.endDate],
  );

  const mutation = useMutation({
    mutationFn: () =>
      createLeaveRequest({
        schoolId,
        staffId: canSelectStaff ? form.staffId : fixedStaffId || undefined,
        leaveTypeId: form.leaveTypeId,
        startDate: form.startDate,
        endDate: form.endDate,
        coverStaffId: form.coverStaffId || null,
        reason: form.reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess("Leave request submitted");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to submit leave request"),
  });

  return (
    <StaffModal
      icon={CalendarPlus}
      eyebrow="Leave Management"
      title="Submit leave request"
      subtitle="Checks leave balances and prevents overlapping requests automatically."
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:items-center sm:justify-between">
          <span className="text-xs font-medium text-muted tabular-nums">
            Working days requested: <strong className="text-deep">{computedDays}</strong>
          </span>
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
            <Button
              type="submit"
              form="lr-modal-form"
              disabled={
                mutation.isPending || !form.leaveTypeId || !form.reason.trim() || computedDays <= 0
              }
            >
              {mutation.isPending ? "Submitting…" : "Submit leave request"}
            </Button>
          </div>
        </div>
      }
    >
      <form
        id="lr-modal-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <div className="grid gap-4 sm:grid-cols-2">
          {canSelectStaff ? (
            <Field htmlFor="lr-staff" label="Staff member" required>
              <select
                id="lr-staff"
                value={form.staffId}
                onChange={(e) => setForm((f) => ({ ...f, staffId: e.target.value }))}
                className={selectControlClass}
              >
                {staffOptions.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.staffNo})
                  </option>
                ))}
              </select>
            </Field>
          ) : null}
          <Field htmlFor="lr-type" label="Leave type" required>
            <select
              id="lr-type"
              value={form.leaveTypeId}
              onChange={(e) => setForm((f) => ({ ...f, leaveTypeId: e.target.value }))}
              className={selectControlClass}
            >
              {leaveTypes.map((lt) => (
                <option key={lt.id} value={lt.id}>
                  {lt.name} ({lt.annualDays}d/yr)
                </option>
              ))}
            </select>
          </Field>
          <Field htmlFor="lr-start" label="Start date" required>
            <input
              id="lr-start"
              type="date"
              required
              value={form.startDate}
              onChange={(e) => setForm((f) => ({ ...f, startDate: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
          <Field htmlFor="lr-end" label="End date" required>
            <input
              id="lr-end"
              type="date"
              required
              value={form.endDate}
              onChange={(e) => setForm((f) => ({ ...f, endDate: e.target.value }))}
              className={inputControlClass}
            />
          </Field>
        </div>
        <Field htmlFor="lr-cover" label="Suggested cover staff">
          <select
            id="lr-cover"
            value={form.coverStaffId}
            onChange={(e) => setForm((f) => ({ ...f, coverStaffId: e.target.value }))}
            className={selectControlClass}
          >
            <option value="">None specified</option>
            {staffOptions
              .filter((s) => s.id !== form.staffId)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.fullName} ({s.staffNo})
                </option>
              ))}
          </select>
        </Field>
        <Field htmlFor="lr-reason" label="Reason" required>
          <textarea
            id="lr-reason"
            rows={2}
            required
            value={form.reason}
            onChange={(e) => setForm((f) => ({ ...f, reason: e.target.value }))}
            className={textareaControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}

export function LeaveReviewModal({
  schoolId,
  request,
  decision = "APPROVE",
  staffOptions = [],
  onClose,
  onCompleted,
}) {
  const isApprove = decision === "APPROVE";
  const [coverStaffId, setCoverStaffId] = useState(request?.coverStaffId || "");
  const [note, setNote] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      isApprove
        ? approveLeaveRequest({
            schoolId,
            requestId: request.id,
            coverStaffId: coverStaffId || null,
            note: note.trim() || undefined,
          })
        : rejectLeaveRequest({
            schoolId,
            requestId: request.id,
            note: note.trim() || undefined,
          }),
    onSuccess: () => {
      notifySuccess(isApprove ? "Leave request approved" : "Leave request rejected");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to process leave decision"),
  });

  return (
    <StaffModal
      icon={CheckCircle2}
      eyebrow="Leave Decision"
      title={isApprove ? `Approve leave · ${request.staffName}` : `Reject leave · ${request.staffName}`}
      subtitle={`${request.leaveTypeName} · ${request.startDate} to ${request.endDate} (${request.daysRequested}d)`}
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="button"
            variant={isApprove ? "primary" : "danger"}
            disabled={mutation.isPending}
            onClick={() => mutation.mutate()}
          >
            {mutation.isPending
              ? "Processing…"
              : isApprove
                ? "Confirm approval"
                : "Reject request"}
          </Button>
        </div>
      }
    >
      <div className="space-y-4">
        <p className="text-xs leading-5 text-muted">
          Reason provided: <span className="text-deep">{request.reason}</span>
        </p>
        {isApprove ? (
          <Field htmlFor="lrev-cover" label="Cover staff member">
            <select
              id="lrev-cover"
              value={coverStaffId}
              onChange={(e) => setCoverStaffId(e.target.value)}
              className={selectControlClass}
            >
              <option value="">No cover assigned</option>
              {staffOptions
                .filter((s) => s.id !== request.staffProfileId)
                .map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.fullName} ({s.staffNo})
                  </option>
                ))}
            </select>
          </Field>
        ) : null}
        <Field htmlFor="lrev-note" label="Review note">
          <textarea
            id="lrev-note"
            rows={2}
            value={note}
            onChange={(e) => setNote(e.target.value)}
            placeholder={isApprove ? "Optional approval or handover note" : "Reason for declining"}
            className={textareaControlClass}
          />
        </Field>
      </div>
    </StaffModal>
  );
}

export function LeaveBalanceAdjustModal({
  schoolId,
  balance,
  onClose,
  onCompleted,
}) {
  const [entitledDays, setEntitledDays] = useState(String(balance?.entitledDays ?? 21));
  const [carriedForwardDays, setCarriedForwardDays] = useState(
    String(balance?.carriedForwardDays ?? 0),
  );

  const mutation = useMutation({
    mutationFn: () =>
      adjustLeaveBalance({
        schoolId,
        staffId: balance.staffId,
        leaveTypeId: balance.leaveTypeId,
        year: balance.year,
        entitledDays: Number(entitledDays),
        carriedForwardDays: Number(carriedForwardDays || 0),
      }),
    onSuccess: () => {
      notifySuccess("Leave balance adjusted");
      onCompleted?.();
      onClose();
    },
    onError: (err) => notifyError(err, "Unable to adjust leave balance"),
  });

  return (
    <StaffModal
      icon={CalendarPlus}
      eyebrow="Entitlement Adjustment"
      title={`${balance.staffName} · ${balance.leaveTypeName} (${balance.year})`}
      onClose={onClose}
      footer={
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <SecondaryButton onClick={onClose} disabled={mutation.isPending} />
          <Button
            type="submit"
            form="lb-adj-form"
            disabled={mutation.isPending}
          >
            {mutation.isPending ? "Saving…" : "Save adjustment"}
          </Button>
        </div>
      }
    >
      <form
        id="lb-adj-form"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
        className="grid gap-4 sm:grid-cols-2"
      >
        <Field htmlFor="lb-ent" label="Annual entitled days" required>
          <input
            id="lb-ent"
            type="number"
            min="0"
            max="365"
            required
            value={entitledDays}
            onChange={(e) => setEntitledDays(e.target.value)}
            className={inputControlClass}
          />
        </Field>
        <Field htmlFor="lb-car" label="Carried forward days">
          <input
            id="lb-car"
            type="number"
            min="0"
            max="120"
            value={carriedForwardDays}
            onChange={(e) => setCarriedForwardDays(e.target.value)}
            className={inputControlClass}
          />
        </Field>
      </form>
    </StaffModal>
  );
}
