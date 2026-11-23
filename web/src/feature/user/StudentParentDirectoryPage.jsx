import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Baby,
  Building2,
  Check,
  KeyRound,
  Link2,
  Eye,
  Pencil,
  Plus,
  Power,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { LinkSearchFieldset } from "../../components/ui/LinkSearchFieldset.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { SchoolContextNotice } from "../../components/ui/SchoolContextNotice.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  getCurrentSchool,
  getSchool,
  listSchoolBranches,
} from "../../lib/schoolApi.js";
import {
  createParent,
  createStudent,
  listParents,
  listUsers,
  setUserActive,
  updateParent,
} from "../../lib/userApi.js";
import { listStudents } from "../../lib/studentsApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { useDebouncedValue } from "../../lib/useDebouncedValue.js";

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none transition focus:border-forest focus:ring-2 focus:ring-mint";
const labelClass = "grid gap-1.5 text-xs font-semibold text-deep";
const relationLabels = {
  MOTHER: "Mother",
  FATHER: "Father",
  GUARDIAN: "Guardian",
};
const rowActionClass =
  "grid size-11 place-items-center rounded-lg text-muted transition hover:bg-mint/40 hover:text-forest focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none lg:size-9";
const rowDangerActionClass =
  "grid size-11 place-items-center rounded-lg text-muted transition hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none lg:size-9";

function initialsOf(fullName) {
  const parts = (fullName || "").trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "—";
  const last = parts.length > 1 ? parts.at(-1).charAt(0) : "";
  return `${parts[0].charAt(0)}${last}`.toUpperCase();
}

/** Guardians without a login account show an amber badge; parents keep the dot style. */
function LoginBadge({ row, isStudent }) {
  if (!isStudent && !row.userId) {
    return (
      <span className="inline-flex whitespace-nowrap rounded-full bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700">
        No login
      </span>
    );
  }
  const isActive = isStudent ? row.isActive : row.accountActive;
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
        isActive ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
      }`}
    >
      <span
        aria-hidden="true"
        className={`size-1.5 rounded-full ${
          isActive ? "bg-emerald-500" : "bg-slate-400"
        }`}
      />
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

function DirectoryRowActions({ row, isStudent, onEdit, onToggleStatus }) {
  const accountUserId = isStudent ? row.id : row.userId;
  return (
    <div className="flex items-center justify-end gap-1">
      {!isStudent ? (
        <button
          type="button"
          onClick={() => onEdit(row)}
          aria-label={`Edit ${row.fullName}`}
          title="Edit guardian record"
          className={rowActionClass}
        >
          <Pencil aria-hidden="true" className="size-4" />
        </button>
      ) : null}
      {!isStudent && row.userId ? (
        <button
          type="button"
          onClick={() => onToggleStatus(row)}
          aria-label={`${row.accountActive ? "Deactivate" : "Reactivate"} ${row.fullName}`}
          title={row.accountActive ? "Deactivate login" : "Reactivate login"}
          className={rowDangerActionClass}
        >
          <Power aria-hidden="true" className="size-4" />
        </button>
      ) : null}
      {!isStudent ? (
        <Link
          to={`/parents/${row.id}`}
          aria-label={`View ${row.fullName}`}
          title="View parent details"
          className={rowActionClass}
        >
          <Eye aria-hidden="true" className="size-4" />
        </Link>
      ) : null}
      {accountUserId ? (
        <Link
          to={`/users/${accountUserId}`}
          aria-label={`Open ${isStudent ? "student" : "account"} for ${row.fullName}`}
          title={isStudent ? "Open student record" : "Open login account"}
          className={rowActionClass}
        >
          <ArrowRight aria-hidden="true" className="size-4" />
        </Link>
      ) : null}
    </div>
  );
}

function StudentLinkFieldset({
  legend,
  students,
  selectedIds,
  onToggle,
  search,
  onSearchChange,
  isLoading,
  initialSelections = [],
}) {
  return (
    <LinkSearchFieldset
      legend={legend}
      searchLabel="Search students to link"
      placeholder="Search by name, admission no, or birth certificate"
      selectedNoun="student"
      emptySearchText="No students match that search."
      emptyListText="No students are available to link yet."
      items={students.map((student) => ({
        id: student.id,
        name: student.fullName,
        detail: student.admissionNo,
      }))}
      initialSelections={initialSelections.map((child) => ({
        id: child.id,
        name: child.fullName || child.name,
        detail: child.admissionNo,
      }))}
      selectedIds={selectedIds}
      onToggle={onToggle}
      search={search}
      onSearchChange={onSearchChange}
      isLoading={isLoading}
    />
  );
}

function PersonForm({
  type,
  schoolId,
  branches,
  branchId: actorBranchId,
  branchLocked,
  studentLink,
  saving,
  onCancel,
  onSubmit,
}) {
  const [values, setValues] = useState({
    username: "",
    email: "",
    phone: "",
    firstName: "",
    middleName: "",
    lastName: "",
    branchId: actorBranchId || "",
    admissionNo: "",
    admissionDate: new Date().toISOString().slice(0, 10),
    dateOfBirth: "",
    gender: "",
    identityType: "nationalIdNumber",
    nationalIdNumber: "",
    passportNumber: "",
    birthCertificateNumber: "",
    relation: "MOTHER",
    studentIds: [],
  });
  const setField = (field) => (event) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
  const toggleStudent = (id) =>
    setValues((previous) => ({
      ...previous,
      studentIds: previous.studentIds.includes(id)
        ? previous.studentIds.filter((studentId) => studentId !== id)
        : [...previous.studentIds, id],
    }));
  const isStudent = type === "STUDENT";

  const submit = (event) => {
    event.preventDefault();
    const {
      branchId,
      dateOfBirth,
      gender,
      admissionDate,
      admissionNo,
      birthCertificateNumber,
      identityType,
      nationalIdNumber,
      passportNumber,
      studentIds,
      phone,
      ...common
    } = values;
    const accountFields = {
      ...common,
      ...(phone.trim() ? { phone: phone.trim() } : {}),
    };
    const identityValue =
      identityType === "passportNumber"
        ? passportNumber.trim()
        : nationalIdNumber.trim();
    const identity = identityValue
      ? { [identityType]: identityValue }
      : {};
    onSubmit(
      isStudent
        ? {
            ...accountFields,
            ...identity,
            ...(schoolId ? { schoolId } : {}),
            branchId: branchId || null,
            ...(admissionNo.trim() ? { admissionNo: admissionNo.trim() } : {}),
            ...(birthCertificateNumber.trim()
              ? { birthCertificateNumber: birthCertificateNumber.trim() }
              : {}),
            ...(admissionDate ? { admissionDate } : {}),
            ...(dateOfBirth ? { dateOfBirth } : {}),
            ...(gender ? { gender } : {}),
          }
        : {
            ...accountFields,
            ...identity,
            ...(schoolId ? { schoolId } : {}),
            relation: values.relation,
            studentIds,
          },
    );
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <InputField
          label="Username"
          value={values.username}
          onChange={setField("username")}
          required
          minLength={3}
          maxLength={100}
          pattern="[A-Za-z0-9._-]+"
        />
        <InputField
          label="Email address"
          type="email"
          value={values.email}
          onChange={setField("email")}
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <InputField
          label="First name"
          value={values.firstName}
          onChange={setField("firstName")}
          required
        />
        <InputField
          label="Middle name"
          value={values.middleName}
          onChange={setField("middleName")}
        />
        <InputField
          label="Last name"
          value={values.lastName}
          onChange={setField("lastName")}
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <InputField
          label="Phone number"
          type="tel"
          value={values.phone}
          onChange={setField("phone")}
          minLength={7}
        />
        <label className={labelClass}>
          ID type
          <select
            className={inputClass}
            value={values.identityType}
            onChange={setField("identityType")}
          >
            <option value="nationalIdNumber">National ID</option>
            <option value="passportNumber">Passport</option>
          </select>
        </label>
        <InputField
          label={
            values.identityType === "nationalIdNumber"
              ? "National ID (optional)"
              : "Passport number (optional)"
          }
          value={
            values.identityType === "nationalIdNumber"
              ? values.nationalIdNumber
              : values.passportNumber
          }
          onChange={setField(values.identityType)}
          minLength={5}
        />
      </div>
      {isStudent ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <InputField
              label="Admission number"
              value={values.admissionNo}
              onChange={setField("admissionNo")}
              hint="Auto-generated if blank"
            />
            <label className={labelClass}>
              Admission date
              <input
                className={inputClass}
                type="date"
                value={values.admissionDate}
                onChange={setField("admissionDate")}
              />
            </label>
            <label className={labelClass}>
              Date of birth
              <input
                className={inputClass}
                type="date"
                value={values.dateOfBirth}
                onChange={setField("dateOfBirth")}
              />
            </label>
          </div>
          <InputField
            label="Birth certificate number"
            value={values.birthCertificateNumber}
            onChange={setField("birthCertificateNumber")}
            required
            minLength={5}
          />
          <label className={labelClass}>
            Branch assignment
            <select
              className={inputClass}
              value={values.branchId}
              onChange={setField("branchId")}
              disabled={branchLocked}
            >
              <option value="">School-wide / unassigned</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
          <label className={labelClass}>
            Gender
            <select
              className={inputClass}
              value={values.gender}
              onChange={setField("gender")}
            >
              <option value="">Not specified</option>
              <option value="FEMALE">Female</option>
              <option value="MALE">Male</option>
              <option value="OTHER">Other</option>
            </select>
          </label>
          {schoolId ? (
            <input type="hidden" name="schoolId" value={schoolId} />
          ) : null}
        </>
      ) : (
        <>
          <label className={labelClass}>
            Relationship to student
            <select
              className={inputClass}
              value={values.relation}
              onChange={setField("relation")}
            >
              <option value="MOTHER">Mother</option>
              <option value="FATHER">Father</option>
              <option value="GUARDIAN">Guardian</option>
            </select>
          </label>
          <StudentLinkFieldset
            legend="Link students"
            students={studentLink.students}
            selectedIds={values.studentIds}
            onToggle={toggleStudent}
            search={studentLink.search}
            onSearchChange={studentLink.onSearchChange}
            isLoading={studentLink.isLoading}
          />
        </>
      )}
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-muted hover:bg-page sm:min-h-10"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-bold text-on-forest hover:bg-forest-dark disabled:opacity-60 sm:min-h-10"
        >
          <Check aria-hidden="true" className="size-4" />
          {saving ? "Creating…" : `Create ${isStudent ? "student" : "parent"}`}
        </button>
      </div>
    </form>
  );
}

export function EditParentForm({
  initial,
  branches,
  branchLocked,
  studentLink,
  saving,
  onCancel,
  onSubmit,
}) {
  const [values, setValues] = useState(() => ({
    firstName: initial.firstName || "",
    middleName: initial.middleName || "",
    lastName: initial.lastName || "",
    email: initial.email || "",
    phone: initial.phone || "",
    branchId: initial.branchId || "",
    relation: initial.relation || "GUARDIAN",
    studentIds: (initial.linkedStudents || []).map((child) => child.id),
  }));
  const setField = (field) => (event) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
  const toggleStudent = (id) =>
    setValues((previous) => ({
      ...previous,
      studentIds: previous.studentIds.includes(id)
        ? previous.studentIds.filter((studentId) => studentId !== id)
        : [...previous.studentIds, id],
    }));

  const submit = (event) => {
    event.preventDefault();
    onSubmit({
      firstName: values.firstName.trim(),
      middleName: values.middleName.trim() || null,
      lastName: values.lastName.trim(),
      email: values.email.trim() ? values.email.trim().toLowerCase() : null,
      phone: values.phone.trim() || null,
      ...(branchLocked
        ? {}
        : { branchId: values.branchId || null }),
      relation: values.relation,
      studentIds: values.studentIds,
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <InputField
          label="First name"
          value={values.firstName}
          onChange={setField("firstName")}
          required
        />
        <InputField
          label="Middle name"
          value={values.middleName}
          onChange={setField("middleName")}
        />
        <InputField
          label="Last name"
          value={values.lastName}
          onChange={setField("lastName")}
          required
        />
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <InputField
          label="Email address"
          type="email"
          value={values.email}
          onChange={setField("email")}
        />
        <InputField
          label="Phone number"
          type="tel"
          value={values.phone}
          onChange={setField("phone")}
          minLength={7}
        />
        <label className={labelClass}>
          Relationship to student
          <select
            className={inputClass}
            value={values.relation}
            onChange={setField("relation")}
          >
            <option value="MOTHER">Mother</option>
            <option value="FATHER">Father</option>
            <option value="GUARDIAN">Guardian</option>
          </select>
        </label>
        <label className={labelClass}>
          Branch assignment
          <select
            className={inputClass}
            value={values.branchId}
            onChange={setField("branchId")}
            disabled={branchLocked}
          >
            <option value="">School-wide / unassigned</option>
            {branches.map((branch) => (
              <option key={branch.id} value={branch.id}>
                {branch.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <StudentLinkFieldset
        legend="Linked students"
        students={studentLink.students}
        selectedIds={values.studentIds}
        onToggle={toggleStudent}
        initialSelections={initial.linkedStudents || []}
        search={studentLink.search}
        onSearchChange={studentLink.onSearchChange}
        isLoading={studentLink.isLoading}
      />
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-xl border border-line px-4 text-sm font-semibold text-muted hover:bg-page sm:min-h-10"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-bold text-on-forest hover:bg-forest-dark disabled:opacity-60 sm:min-h-10"
        >
          <Check aria-hidden="true" className="size-4" />
          {saving ? "Saving…" : "Save changes"}
        </button>
      </div>
    </form>
  );
}

export function StudentParentDirectoryPage({ type }) {
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const isStudent = type === "STUDENT";
  const isPlatformAdmin =
    actor?.role === "SUPER_ADMIN" && !actor.isImpersonated;
  const branchLocked = actor?.role === "BRANCH_ADMIN";
  const [schoolId, setSchoolId] = useState(
    () =>
      actor?.schoolId ||
      window.sessionStorage.getItem("schoolSmisSupportSchoolId") ||
      "",
  );
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [relationFilter, setRelationFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [linkSearch, setLinkSearch] = useState("");
  const debouncedLinkSearch = useDebouncedValue(linkSearch);
  const [page, setPage] = useState(1);
  const selectedSchoolId = isPlatformAdmin ? schoolId : actor?.schoolId;
  const selectedSchoolQuery = useQuery({
    queryKey: ["schools", "detail", selectedSchoolId],
    queryFn: () =>
      isPlatformAdmin
        ? getSchool(selectedSchoolId)
        : getCurrentSchool(),
    enabled: Boolean(selectedSchoolId),
  });
  const selectedSchool = selectedSchoolQuery.data;

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () => {
      setSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
      setPage(1);
    };
    window.addEventListener(
      "schoolSmisSupportScopeChanged",
      handleSupportScopeChange,
    );
    return () =>
      window.removeEventListener(
        "schoolSmisSupportScopeChanged",
        handleSupportScopeChange,
      );
  }, [isPlatformAdmin]);
  useEffect(() => {
    if (!isCreateOpen && !editTarget) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setIsCreateOpen(false);
        setEditTarget(null);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isCreateOpen, editTarget]);
  const branchesQuery = useQuery({
    queryKey: ["schools", selectedSchoolId, "branches"],
    queryFn: () => listSchoolBranches(selectedSchoolId),
    enabled: Boolean(selectedSchoolId),
  });
  const branches = branchesQuery.data || [];
  const accountsQuery = useQuery({
    queryKey: [
      "managed-users",
      selectedSchoolId,
      type,
      search,
      page,
      statusFilter,
      branchFilter,
    ],
    queryFn: () =>
      listUsers(
        {
          schoolId: selectedSchoolId,
          role: type,
          search,
          isActive: statusFilter,
          branchId: branchFilter !== "all" ? branchFilter : undefined,
          page,
          pageSize: 25,
        },
        {},
      ),
    enabled: Boolean(selectedSchoolId) && isStudent,
  });
  // Parent directory reads the parents table so guardians captured on
  // applications (no login account) appear alongside parent accounts.
  const parentsQuery = useQuery({
    queryKey: [
      "parents-directory",
      selectedSchoolId,
      search,
      page,
      statusFilter,
      relationFilter,
      branchFilter,
    ],
    queryFn: () =>
      listParents(
        {
          schoolId: selectedSchoolId,
          search,
          isActive: statusFilter,
          relation: relationFilter !== "all" ? relationFilter : undefined,
          branchId: branchFilter !== "all" ? branchFilter : undefined,
          page,
          pageSize: 25,
        },
        {},
      ),
    enabled: Boolean(selectedSchoolId) && !isStudent,
  });
  const linkStudentsQuery = useQuery({
    queryKey: [
      "students",
      selectedSchoolId,
      "link-search",
      debouncedLinkSearch,
    ],
    queryFn: () =>
      listStudents(
        {
          schoolId: selectedSchoolId,
          search: debouncedLinkSearch || undefined,
          isActive: "true",
          page: 1,
          pageSize: 50,
        },
        {},
      ),
    enabled: Boolean(
      selectedSchoolId && !isStudent && (isCreateOpen || editTarget),
    ),
  });
  const directoryQuery = isStudent ? accountsQuery : parentsQuery;
  const accounts = accountsQuery.data?.data?.users || [];
  const parents = parentsQuery.data?.data?.parents || [];
  const rows = isStudent ? accounts : parents;
  const students = useMemo(
    () => linkStudentsQuery.data?.data?.items || [],
    [linkStudentsQuery.data],
  );
  const studentLink = {
    students,
    isLoading: linkStudentsQuery.isFetching,
    search: linkSearch,
    onSearchChange: setLinkSearch,
  };
  const pagination = directoryQuery.data?.data;
  const createMutation = useMutation({
    mutationFn: (body) =>
      isStudent ? createStudent(body) : createParent(body),
    onSuccess: async () => {
      setIsCreateOpen(false);
      notifySuccess(
        `${isStudent ? "Student" : "Parent"} account created. Temporary sign-in details were sent.`,
      );
      await queryClient.invalidateQueries({
        queryKey: ["managed-users", selectedSchoolId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["parents-directory", selectedSchoolId],
      });
    },
    onError: notifyError,
  });
  const updateMutation = useMutation({
    mutationFn: ({ parentId, body }) =>
      updateParent(parentId, body, selectedSchoolId),
    onSuccess: async () => {
      setEditTarget(null);
      notifySuccess("Parent record updated.", {
        description: "Directory details and student links are up to date.",
      });
      await queryClient.invalidateQueries({
        queryKey: ["parents-directory", selectedSchoolId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["managed-users", selectedSchoolId],
      });
    },
    onError: notifyError,
  });
  const statusMutation = useMutation({
    mutationFn: ({ userId, isActive }) =>
      setUserActive(userId, isActive, selectedSchoolId),
    onSuccess: async (_result, { isActive }) => {
      notifySuccess(
        isActive
          ? "Parent account reactivated."
          : "Parent account deactivated and signed out.",
      );
      setStatusTarget(null);
      await queryClient.invalidateQueries({
        queryKey: ["managed-users", selectedSchoolId],
      });
      await queryClient.invalidateQueries({
        queryKey: ["parents-directory", selectedSchoolId],
      });
    },
    onError: (error) => {
      setStatusTarget(null);
      notifyError(error);
    },
  });

  const title = isStudent ? "Student directory" : "Parent directory";
  const Icon = isStudent ? Baby : UsersRound;
  const branchName = (branchId) =>
    branches.find((branch) => branch.id === branchId)?.name || null;
  const openEdit = (row) => {
    setLinkSearch("");
    setEditTarget(row);
  };

  return (
    <PageContainer width="wide" className="space-y-6">
      <header className="relative overflow-hidden rounded-[1.75rem] bg-sidebar px-5 py-4 text-white shadow-xl sm:px-7 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
              <Icon aria-hidden="true" className="size-4" />
              School community
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              {title}
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-5 text-white/65">
              {isStudent
                ? "Keep student accounts, admissions details, and branch assignments together."
                : "Manage guardian access and connect parents with their students."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setLinkSearch("");
              setIsCreateOpen(true);
            }}
            disabled={!selectedSchoolId}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-mint-strong px-4 text-sm font-bold text-forest transition hover:bg-white disabled:opacity-50 sm:w-auto"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add {isStudent ? "student" : "parent"}
          </button>
        </div>
      </header>

      {!isStudent ? (
        <section
          aria-label="Parent directory summary"
          className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          {[
            {
              label: "Matching guardians",
              value: pagination?.total,
              detail: "Based on current filters",
              SummaryIcon: UsersRound,
            },
            {
              label: "With student links",
              value: rows.filter((parent) => parent.linkedStudents?.length).length,
              detail: "On the current page",
              SummaryIcon: Link2,
            },
            {
              label: "With login access",
              value: rows.filter((parent) => parent.hasAccount).length,
              detail: "On the current page",
              SummaryIcon: KeyRound,
            },
            {
              label: "Branches",
              value: branches.length,
              detail: "Available for this school",
              SummaryIcon: Building2,
            },
          ].map(({ label, value, detail, SummaryIcon }) => (
            <article
              key={label}
              className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)]"
            >
              <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-forest">
                <SummaryIcon aria-hidden="true" className="size-[18px]" />
              </span>
              <div className="min-w-0">
                <p className="truncate text-[11px] font-semibold text-muted">{label}</p>
                <p className="mt-0.5 text-xl font-semibold tracking-tight text-deep">
                  {parentsQuery.isPending || value === undefined
                    ? "—"
                    : value.toLocaleString()}
                </p>
                <p className="mt-0.5 truncate text-[10px] text-muted">{detail}</p>
              </div>
            </article>
          ))}
        </section>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-deep">{title}</h2>
            <p className="mt-1 text-xs text-muted">
              {pagination?.total || 0}{" "}
              {isStudent ? "account" : "guardian record"}
              {(pagination?.total || 0) === 1 ? "" : "s"}
            </p>
          </div>
          <div
            className={`grid w-full gap-3 sm:grid-cols-2 xl:items-start ${
              isStudent
                ? "xl:grid-cols-[minmax(14rem,1fr)_repeat(2,minmax(9rem,auto))]"
                : "xl:grid-cols-[minmax(14rem,1fr)_repeat(3,minmax(9rem,auto))]"
            }`}
          >
            <InputField
              label={`Search ${title.toLowerCase()}`}
              type="search"
              icon={Search}
              className="h-12 w-full"
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              hint="Search name, email, or phone"
            />
            <select
              aria-label="Account status filter"
              className={`${inputClass} h-12`}
              value={statusFilter}
              onChange={(event) => {
                setStatusFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All statuses</option>
              <option value="true">Active only</option>
              <option value="false">Inactive only</option>
              {!isStudent ? (
                <option value="none">No login account</option>
              ) : null}
            </select>
            {!isStudent ? (
              <select
                aria-label="Relationship filter"
                className={`${inputClass} h-12`}
                value={relationFilter}
                onChange={(event) => {
                  setRelationFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All relations</option>
                <option value="MOTHER">Mothers</option>
                <option value="FATHER">Fathers</option>
                <option value="GUARDIAN">Guardians</option>
              </select>
            ) : null}
            <select
              aria-label="Branch filter"
              className={`${inputClass} h-12`}
              value={branchFilter}
              onChange={(event) => {
                setBranchFilter(event.target.value);
                setPage(1);
              }}
            >
              <option value="all">All branches</option>
              <option value="unassigned">Unassigned</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {!selectedSchoolId ? (
          <p className="px-5 py-14 text-center text-sm text-muted">
            Choose a school in the top navigation to view its{" "}
            {isStudent ? "students" : "parents"}.
          </p>
        ) : directoryQuery.isPending ? (
          <LoadingState label={`Loading ${title.toLowerCase()}…`} />
        ) : directoryQuery.isError ? (
          <RetryState
            label={`${isStudent ? "Student" : "Parent"} directory unavailable`}
            onRetry={() => directoryQuery.refetch()}
          />
        ) : rows.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Icon aria-hidden="true" className="mx-auto size-8 text-muted/50" />
            <p className="mt-3 text-sm font-semibold text-deep">
              No {isStudent ? "students" : "parents"} found
            </p>
            <p className="mt-1 text-xs text-muted">
              {isStudent
                ? "Add an account or try another search."
                : "Guardians captured on enrolled applications appear here automatically."}
            </p>
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto lg:block">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-line bg-page/70">
                  <tr>
                    {[
                      isStudent ? "Student" : "Guardian",
                      ...(isStudent
                        ? []
                        : ["Relationship", "Linked students"]),
                      "Branch",
                      isStudent ? "Status" : "Login access",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="whitespace-nowrap px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted"
                      >
                        {heading}
                      </th>
                    ))}
                    <th
                      scope="col"
                      className="px-4 py-3.5 text-right text-[10px] font-bold uppercase tracking-[0.1em] text-muted"
                    >
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {rows.map((row) => (
                    <tr
                      key={row.id}
                      className="bg-white transition-colors hover:bg-page/45"
                    >
                      <td className="px-4 py-3.5">
                        <div className="flex min-w-56 items-center gap-3">
                          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/45 text-xs font-bold text-forest ring-1 ring-forest/5">
                            {initialsOf(row.fullName)}
                          </span>
                          <span className="min-w-0">
                            <Link
                              to={
                                isStudent
                                  ? `/users/${row.id}`
                                  : `/parents/${row.id}`
                              }
                              className="block truncate text-sm font-semibold text-deep transition hover:text-forest"
                            >
                              {row.fullName}
                            </Link>
                            <span className="mt-0.5 block truncate text-xs text-muted">
                              {[row.email, row.phone].filter(Boolean).join(
                                " · ",
                              ) || "No contact details"}
                            </span>
                          </span>
                        </div>
                      </td>
                      {!isStudent ? (
                        <td className="px-4 py-3.5">
                          {row.relation ? (
                            <span className="inline-flex whitespace-nowrap rounded-full bg-mint/50 px-2.5 py-1 text-[11px] font-semibold text-forest">
                              {relationLabels[row.relation] || row.relation}
                            </span>
                          ) : (
                            <span className="text-xs text-muted">Not set</span>
                          )}
                        </td>
                      ) : null}
                      {!isStudent ? (
                        <td className="px-4 py-3.5">
                          {row.linkedStudents?.length ? (
                            <>
                              <p className="flex flex-wrap items-center gap-1.5 text-xs font-semibold text-deep">
                                {row.linkedStudents[0].name}
                                {row.linkedStudents[0].isSuspended ? (
                                  <span className="rounded-full bg-error-soft px-2 py-0.5 text-[10px] font-bold text-error">
                                    Suspended
                                  </span>
                                ) : null}
                              </p>
                              <p className="mt-0.5 text-[11px] text-muted">
                                {[
                                  row.linkedStudents[0].admissionNo,
                                  row.linkedStudents.length > 1
                                    ? `+${row.linkedStudents.length - 1} more`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </p>
                              {row.linkedStudents.some(
                                (child) => child.isSuspended,
                              ) ? (
                                <p className="mt-1 text-[11px] font-semibold text-error">
                                  Suspended:{" "}
                                  {row.linkedStudents
                                    .filter((child) => child.isSuspended)
                                    .map((child) => child.name)
                                    .join(", ")}
                                </p>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-xs text-muted">
                              No students linked
                            </span>
                          )}
                        </td>
                      ) : null}
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-deep">
                        {branchName(row.branchId) || (
                          <span className="text-muted">School-wide</span>
                        )}
                      </td>
                      <td className="px-4 py-3.5">
                        <LoginBadge row={row} isStudent={isStudent} />
                        {!isStudent && row.username ? (
                          <p className="mt-1 text-[10px] text-muted">
                            {row.username}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-3.5">
                        <DirectoryRowActions
                          row={row}
                          isStudent={isStudent}
                          onEdit={openEdit}
                          onToggleStatus={setStatusTarget}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-line/70 lg:hidden">
              {rows.map((row) => (
                <article key={row.id} className="p-4">
                  <div className="flex items-start gap-3">
                    <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint/45 text-xs font-bold text-forest">
                      {initialsOf(row.fullName)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <Link
                        to={isStudent ? `/users/${row.id}` : `/parents/${row.id}`}
                        className="block truncate text-sm font-semibold text-deep hover:text-forest"
                      >
                        {row.fullName}
                      </Link>
                      <p className="mt-0.5 truncate text-xs text-muted">
                        {[row.email, row.phone].filter(Boolean).join(" · ") ||
                          "No contact details"}
                      </p>
                    </div>
                    <LoginBadge row={row} isStudent={isStudent} />
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {!isStudent && row.relation ? (
                      <span className="rounded-full bg-mint/50 px-2.5 py-1 text-[10px] font-semibold text-forest">
                        {relationLabels[row.relation] || row.relation}
                      </span>
                    ) : null}
                    <span className="rounded-full bg-page px-2.5 py-1 text-[10px] font-medium text-muted">
                      {branchName(row.branchId) || "School-wide"}
                    </span>
                    {!isStudent ? (
                      <span className="rounded-full bg-page px-2.5 py-1 text-[10px] font-medium text-muted">
                        {row.linkedStudents?.length
                          ? `${row.linkedStudents.length} student${
                              row.linkedStudents.length === 1 ? "" : "s"
                            } linked`
                          : "No students linked"}
                      </span>
                    ) : null}
                  </div>
                  {row.linkedStudents?.length ? (
                    <p className="mt-2 truncate text-xs text-forest">
                      Guardian of{" "}
                      {row.linkedStudents
                        .slice(0, 2)
                        .map((child) => child.name)
                        .join(", ")}
                      {row.linkedStudents.length > 2
                        ? ` +${row.linkedStudents.length - 2} more`
                        : ""}
                    </p>
                  ) : null}
                  {row.linkedStudents?.some((child) => child.isSuspended) ? (
                    <p className="mt-1 text-xs font-semibold text-error">
                      Suspended:{" "}
                      {row.linkedStudents
                        .filter((child) => child.isSuspended)
                        .map((child) => child.name)
                        .join(", ")}
                    </p>
                  ) : null}
                  <div className="mt-3 border-t border-line/70 pt-3">
                    <DirectoryRowActions
                      row={row}
                      isStudent={isStudent}
                      onEdit={openEdit}
                      onToggleStatus={setStatusTarget}
                    />
                  </div>
                </article>
              ))}
            </div>
          </>
        )}

        {pagination?.totalPages > 1 ? (
          <div className="flex flex-col gap-2 border-t border-line px-4 py-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex justify-between gap-2 sm:justify-end">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="min-h-11 rounded-lg border border-line px-3.5 py-2 font-semibold text-deep disabled:opacity-40 sm:min-h-9 sm:px-3"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="min-h-11 rounded-lg border border-line px-3.5 py-2 font-semibold text-deep disabled:opacity-40 sm:min-h-9 sm:px-3"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {isCreateOpen ? (
        <div
          className="fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsCreateOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="person-form-title"
            className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line/70 px-4 pt-4 pb-3 sm:px-7 sm:pt-7 sm:pb-4">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
                  New school account
                </p>
                <h2
                  id="person-form-title"
                  className="mt-1 text-lg font-semibold text-deep sm:text-xl"
                >
                  Add a {isStudent ? "student" : "parent"}
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Sign-in credentials will be sent to their email address.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsCreateOpen(false)}
                aria-label="Close"
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-page sm:size-9"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 sm:px-7 sm:pt-5 sm:pb-7">
              <SchoolContextNotice
                school={selectedSchool}
                isLoading={selectedSchoolQuery.isPending}
              />
              <PersonForm
                type={type}
                schoolId={selectedSchoolId}
                branches={branches}
                branchId={actor?.branchId}
                branchLocked={branchLocked}
                studentLink={studentLink}
                saving={createMutation.isPending}
                onCancel={() => setIsCreateOpen(false)}
                onSubmit={(body) => createMutation.mutate(body)}
              />
            </div>
          </section>
        </div>
      ) : null}

      {editTarget ? (
        <div
          className="fixed inset-0 z-[70] grid items-end justify-items-center overflow-y-auto bg-[#091410]/65 p-0 backdrop-blur-sm sm:place-items-center sm:p-4"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setEditTarget(null);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="edit-parent-title"
            className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-2xl sm:rounded-3xl"
          >
            <div className="flex shrink-0 items-start justify-between gap-4 border-b border-line/70 px-4 pt-4 pb-3 sm:px-7 sm:pt-7 sm:pb-4">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
                  Manage guardian record
                </p>
                <h2
                  id="edit-parent-title"
                  className="mt-1 text-lg font-semibold text-deep sm:text-xl"
                >
                  Edit parent
                </h2>
                <p className="mt-1 text-sm text-muted">
                  Sign-in username and identity documents cannot be changed
                  here.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditTarget(null)}
                aria-label="Close"
                className="grid size-11 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-page sm:size-9"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            <div className="overflow-y-auto p-4 sm:px-7 sm:pt-5 sm:pb-7">
              <EditParentForm
                key={editTarget.id}
                initial={editTarget}
                branches={branches}
                branchLocked={branchLocked}
                studentLink={studentLink}
                saving={updateMutation.isPending}
                onCancel={() => setEditTarget(null)}
                onSubmit={(body) =>
                  updateMutation.mutate({ parentId: editTarget.id, body })
                }
              />
            </div>
          </section>
        </div>
      ) : null}

      {statusTarget ? (
        <ConfirmationDialog
          title={
            statusTarget.accountActive
              ? `Deactivate ${statusTarget.fullName}?`
              : `Reactivate ${statusTarget.fullName}?`
          }
          description={
            statusTarget.accountActive
              ? "The parent will be signed out immediately and will not be able to sign in again until reactivated. Directory records and student links are kept."
              : "The parent will be able to sign in again with their existing credentials."
          }
          confirmLabel={statusTarget.accountActive ? "Deactivate" : "Reactivate"}
          isDestructive={statusTarget.accountActive}
          isPending={statusMutation.isPending}
          onConfirm={() =>
            statusMutation.mutate({
              userId: statusTarget.userId,
              isActive: !statusTarget.accountActive,
            })
          }
          onCancel={() => setStatusTarget(null)}
        />
      ) : null}
    </PageContainer>
  );
}
