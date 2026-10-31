import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Eye,
  Pencil,
  Plus,
  Power,
  RefreshCw,
  Search,
  ShieldCheck,
  SlidersHorizontal,
  UsersRound,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { SchoolContextNotice } from "../../components/ui/SchoolContextNotice.jsx";
import {
  getCurrentSchool,
  getSchool,
  listSchoolBranches,
  listSchools,
} from "../../lib/schoolApi.js";
import { formatSchoolName } from "../../lib/formatSchoolName.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { useAuth } from "../../lib/useAuth.js";
import {
  createUser,
  listUsers,
  setUserActive,
  updateUser,
} from "../../lib/userApi.js";

const userQueryKeys = {
  all: ["managed-users"],
  list: (schoolId, filters) => ["managed-users", schoolId, filters],
};

const roleLabels = {
  ADMIN: "School admin",
  BRANCH_ADMIN: "Branch admin",
  TEACHER: "Teacher",
  STAFF: "Staff",
  MANAGER: "Manager",
  BURSAR: "Bursar",
  STUDENT: "Student",
  PARENT: "Parent",
};

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none transition focus:border-forest focus:ring-2 focus:ring-mint";
const labelClass = "grid gap-1.5 text-xs font-semibold text-deep";

function userInitials(name) {
  return (
    name
      ?.split(/\s+/)
      .filter(Boolean)
      .slice(0, 2)
      .map((part) => part[0].toUpperCase())
      .join("") || "U"
  );
}

function Modal({ title, children, onClose, schoolContext }) {
  return (
    <div
      className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-deep/45 p-4 backdrop-blur-sm"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="user-modal-title"
        className="my-auto w-full max-w-2xl rounded-3xl border border-line bg-white p-5 shadow-2xl sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <div>
            <h2
              id="user-modal-title"
              className="text-xl font-semibold text-deep"
            >
              {title}
            </h2>
            <p className="mt-1 text-sm text-muted">
              Account changes are scoped to this school and its branches.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-line text-muted hover:bg-page"
          >
            ×
          </button>
        </div>
        {schoolContext ? (
          <SchoolContextNotice
            school={schoolContext.school}
            isLoading={schoolContext.isLoading}
            error={schoolContext.error}
          />
        ) : null}
        {children}
      </section>
    </div>
  );
}

function AccountForm({
  actor,
  schoolId,
  branches,
  account,
  onCancel,
  onSubmit,
  saving,
}) {
  const [role, setRole] = useState(account?.role || "TEACHER");
  const [values, setValues] = useState(() => ({
    username: account?.username || "",
    email: account?.email || "",
    phone: account?.phone || "",
    fullName: account?.fullName || "",
    firstName: account?.firstName || "",
    middleName: account?.middleName || "",
    lastName: account?.lastName || "",
    hireDate: new Date().toISOString().slice(0, 10),
    identityType: "nationalIdNumber",
    identityNumber: "",
    branchId: account?.branchId || actor?.branchId || "",
    branchAdminTitle: account?.branchAdminTitle || "HEAD_TEACHER",
    department: "",
    jobTitle: "",
  }));
  const isEditing = Boolean(account);
  const canCreateBranchAdmin =
    actor?.role === "ADMIN" || actor?.role === "SUPER_ADMIN";
  const isBranchAdmin = role === "BRANCH_ADMIN";
  const isEmployee = role === "TEACHER" || role === "STAFF";
  const editsEmployeeName =
    isEditing && ["EMPLOYEE", "STUDENT"].includes(account.profileType);
  const isLocalBranchAdmin = actor?.role === "BRANCH_ADMIN";
  const roleOptions = isEditing
    ? account.profileType === "EMPLOYEE"
      ? ["TEACHER", "STAFF", "MANAGER", "BURSAR"]
      : account.profileType === "STUDENT"
        ? ["STUDENT"]
        : account.profileType === "PARENT"
          ? ["PARENT"]
          : ["ADMIN", "BRANCH_ADMIN"]
    : isLocalBranchAdmin
      ? ["TEACHER", "STAFF"]
      : ["TEACHER", "STAFF", "BRANCH_ADMIN"];
  const assignableRoleOptions = roleOptions.filter(
    (candidate) =>
      !(
        isLocalBranchAdmin &&
        ["MANAGER", "BURSAR", "ADMIN", "BRANCH_ADMIN"].includes(candidate)
      ),
  );
  const setField = (field) => (event) =>
    setValues((previous) => ({ ...previous, [field]: event.target.value }));
  const submit = (event) => {
    event.preventDefault();
    const common = {
      email: values.email,
      phone: values.phone || undefined,
      ...(actor?.role === "SUPER_ADMIN" ? { schoolId } : {}),
    };
    if (isEditing) {
      onSubmit({
        role,
        ...(editsEmployeeName
          ? {
              firstName: values.firstName,
              middleName: values.middleName || null,
              lastName: values.lastName,
            }
          : { fullName: values.fullName }),
        email: values.email,
        phone: values.phone || null,
        branchId:
          role === "ADMIN"
            ? null
            : isLocalBranchAdmin
              ? actor.branchId
              : values.branchId || null,
        ...(role === "BRANCH_ADMIN"
          ? { branchAdminTitle: values.branchAdminTitle }
          : {}),
      });
      return;
    }
    if (isBranchAdmin) {
      onSubmit({
        role,
        body: {
          ...common,
          username: values.username,
          fullName: values.fullName,
          branchId: values.branchId,
          branchAdminTitle: values.branchAdminTitle,
        },
      });
      return;
    }
    onSubmit({
      role,
      body: {
        ...common,
        username: values.username,
        firstName: values.firstName,
        middleName: values.middleName || undefined,
        lastName: values.lastName,
        hireDate: values.hireDate,
        [values.identityType]: values.identityNumber,
        branchId: isLocalBranchAdmin ? actor.branchId : values.branchId || null,
        ...(role === "STAFF"
          ? { department: values.department, jobTitle: values.jobTitle }
          : {}),
      },
    });
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      {!isEditing ? (
        <label className={labelClass}>
          Account role
          <select
            className={inputClass}
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            <option value="TEACHER">Teacher</option>
            <option value="STAFF">Staff member</option>
            {canCreateBranchAdmin ? (
              <option value="BRANCH_ADMIN">Branch administrator</option>
            ) : null}
          </select>
        </label>
      ) : isEditing && assignableRoleOptions.length > 1 ? (
        <label className={labelClass}>
          Assign role
          <select
            className={inputClass}
            value={role}
            onChange={(event) => setRole(event.target.value)}
          >
            {assignableRoleOptions.map((value) => (
              <option key={value} value={value}>
                {roleLabels[value] || value}
              </option>
            ))}
          </select>
          <span className="font-normal text-muted">
            Available roles match this account&apos;s existing profile type.
            Role changes will sign the account out.
          </span>
        </label>
      ) : (
        <div className="rounded-xl bg-page px-3 py-2.5 text-sm font-semibold text-deep">
          {roleLabels[account.role] || account.role}
          <span className="ml-2 text-xs font-normal text-muted">
            Role and permissions are managed by the system.
          </span>
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        {!isEditing ? (
          <label className={labelClass}>
            Username
            <input
              className={inputClass}
              required
              minLength={3}
              maxLength={100}
              pattern="[A-Za-z0-9._-]+"
              value={values.username}
              onChange={setField("username")}
            />
          </label>
        ) : !editsEmployeeName ? (
          <label className={labelClass}>
            Full name
            <input
              className={inputClass}
              required
              minLength={2}
              value={values.fullName}
              onChange={setField("fullName")}
            />
          </label>
        ) : null}
        <label className={labelClass}>
          Email
          <input
            className={inputClass}
            type="email"
            required
            value={values.email}
            onChange={setField("email")}
          />
        </label>
        <label className={labelClass}>
          Phone
          <input
            className={inputClass}
            type="tel"
            minLength={7}
            value={values.phone}
            onChange={setField("phone")}
          />
        </label>
      </div>
      {editsEmployeeName ? (
        <div className="grid gap-3 sm:grid-cols-3">
          <label className={labelClass}>
            First name
            <input
              className={inputClass}
              required
              value={values.firstName}
              onChange={setField("firstName")}
            />
          </label>
          <label className={labelClass}>
            Middle name
            <input
              className={inputClass}
              value={values.middleName}
              onChange={setField("middleName")}
            />
          </label>
          <label className={labelClass}>
            Last name
            <input
              className={inputClass}
              required
              value={values.lastName}
              onChange={setField("lastName")}
            />
          </label>
        </div>
      ) : null}
      {isBranchAdmin && !isEditing ? (
        <>
          <label className={labelClass}>
            Full name
            <input
              className={inputClass}
              required
              minLength={2}
              value={values.fullName}
              onChange={setField("fullName")}
            />
          </label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Branch
              <select
                className={inputClass}
                required
                value={values.branchId}
                onChange={setField("branchId")}
                disabled={isLocalBranchAdmin}
              >
                <option value="">Select a branch</option>
                {branches.map((branch) => (
                  <option key={branch.id} value={branch.id}>
                    {branch.name}
                  </option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Designation
              <select
                className={inputClass}
                value={values.branchAdminTitle}
                onChange={setField("branchAdminTitle")}
              >
                <option value="HEAD_TEACHER">Head teacher</option>
                <option value="PRINCIPAL">Principal</option>
                <option value="BRANCH_ADMIN">Branch admin</option>
              </select>
            </label>
          </div>
        </>
      ) : null}
      {!isEditing && isEmployee ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={labelClass}>
              First name
              <input
                className={inputClass}
                required
                value={values.firstName}
                onChange={setField("firstName")}
              />
            </label>
            <label className={labelClass}>
              Middle name
              <input
                className={inputClass}
                value={values.middleName}
                onChange={setField("middleName")}
              />
            </label>
            <label className={labelClass}>
              Last name
              <input
                className={inputClass}
                required
                value={values.lastName}
                onChange={setField("lastName")}
              />
            </label>
          </div>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className={labelClass}>
              Hire date
              <input
                className={inputClass}
                type="date"
                required
                value={values.hireDate}
                onChange={setField("hireDate")}
              />
            </label>
            <label className={labelClass}>
              ID type
              <select
                className={inputClass}
                value={values.identityType}
                onChange={(event) =>
                  setValues((previous) => ({
                    ...previous,
                    identityType: event.target.value,
                    identityNumber: "",
                  }))
                }
              >
                <option value="nationalIdNumber">National ID</option>
                <option value="passportNumber">Passport</option>
              </select>
            </label>
          </div>
          <label className={labelClass}>
            {values.identityType === "nationalIdNumber"
              ? "National ID number"
              : "Passport number"}
            <input
              className={inputClass}
              required
              minLength={5}
              value={values.identityNumber}
              onChange={setField("identityNumber")}
            />
          </label>
          {role === "STAFF" ? (
            <div className="grid gap-3 sm:grid-cols-2">
              <label className={labelClass}>
                Department
                <input
                  className={inputClass}
                  required
                  value={values.department}
                  onChange={setField("department")}
                />
              </label>
              <label className={labelClass}>
                Job title
                <input
                  className={inputClass}
                  required
                  value={values.jobTitle}
                  onChange={setField("jobTitle")}
                />
              </label>
            </div>
          ) : null}
          <label className={labelClass}>
            Branch assignment
            <select
              className={inputClass}
              value={values.branchId}
              onChange={setField("branchId")}
              disabled={isLocalBranchAdmin}
            >
              <option value="">Unassigned / school-wide</option>
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      {isEditing && role !== "ADMIN" ? (
        <>
          {isBranchAdmin ? (
            <label className={labelClass}>
              Designation
              <select
                className={inputClass}
                value={values.branchAdminTitle}
                onChange={setField("branchAdminTitle")}
              >
                <option value="HEAD_TEACHER">Head teacher</option>
                <option value="PRINCIPAL">Principal</option>
                <option value="BRANCH_ADMIN">Branch admin</option>
              </select>
            </label>
          ) : null}
          <label className={labelClass}>
            Branch assignment
            <select
              className={inputClass}
              value={values.branchId}
              onChange={setField("branchId")}
              required={role === "BRANCH_ADMIN"}
              disabled={isLocalBranchAdmin}
            >
              {role !== "BRANCH_ADMIN" ? (
                <option value="">Unassigned / school-wide</option>
              ) : null}
              {branches.map((branch) => (
                <option key={branch.id} value={branch.id}>
                  {branch.name}
                </option>
              ))}
            </select>
          </label>
        </>
      ) : null}
      <div className="flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-10 rounded-xl border border-line px-4 text-sm font-semibold text-muted hover:bg-page"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={saving}
          className="min-h-10 rounded-xl bg-forest px-5 text-sm font-bold text-on-forest hover:bg-deep disabled:cursor-wait disabled:opacity-60"
        >
          {saving ? "Saving…" : isEditing ? "Save changes" : "Create account"}
        </button>
      </div>
    </form>
  );
}

export function UserDirectoryPage() {
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const isPlatformAdmin =
    actor?.role === "SUPER_ADMIN" && !actor.isImpersonated;
  const isBranchAdmin = actor?.role === "BRANCH_ADMIN";
  const [schoolSearch, setSchoolSearch] = useState("");
  const [schoolId, setSchoolId] = useState(
    () =>
      actor?.schoolId ||
      window.sessionStorage.getItem("schoolSmisSupportSchoolId") ||
      "",
  );
  const [branchId, setBranchId] = useState("all");
  const [search, setSearch] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [role, setRole] = useState("all");
  const [isActive, setIsActive] = useState("all");
  const [page, setPage] = useState(1);
  const [accountToEdit, setAccountToEdit] = useState(null);
  const [accountToConfirmStatus, setAccountToConfirmStatus] = useState(null);
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const schoolsQuery = useQuery({
    queryKey: ["schools", "user-scope", schoolSearch],
    queryFn: () =>
      listSchools({
        page: 1,
        pageSize: 100,
        search: schoolSearch,
        isActive: true,
      }),
    enabled: isPlatformAdmin,
  });
  const schools = schoolsQuery.data?.data?.schools || [];
  const searchTerm = schoolSearch.trim().toLocaleLowerCase();
  const exactMatch = searchTerm
    ? schools.find((school) =>
        [school.schoolName, school.schoolCode, school.schoolSlug]
          .filter(Boolean)
          .some((value) => value.trim().toLocaleLowerCase() === searchTerm),
      )
    : undefined;
  const matchedSchool =
    exactMatch ||
    (searchTerm &&
    !schoolsQuery.isPending &&
    !schoolsQuery.isError &&
    schools.length === 1
      ? schools[0]
      : undefined);
  const selectedSchoolId = isPlatformAdmin
    ? matchedSchool?.id || schoolId
    : actor?.schoolId;
  const selectedSchoolQuery = useQuery({
    queryKey: ["schools", "detail", selectedSchoolId],
    queryFn: () =>
      isPlatformAdmin
        ? getSchool(selectedSchoolId)
        : getCurrentSchool(),
    enabled:
      Boolean(selectedSchoolId) &&
      (!isPlatformAdmin ||
        !schools.some((school) => school.id === selectedSchoolId)),
  });
  const selectedSchool =
    schools.find((school) => school.id === selectedSchoolId) ||
    selectedSchoolQuery.data;
  const branchesQuery = useQuery({
    queryKey: ["schools", selectedSchoolId, "branches"],
    queryFn: () => listSchoolBranches(selectedSchoolId),
    enabled: Boolean(selectedSchoolId),
  });
  const branches = branchesQuery.data || [];

  useEffect(() => {
    const timeout = window.setTimeout(
      () => setDebouncedSearch(search.trim()),
      250,
    );
    return () => window.clearTimeout(timeout);
  }, [search]);

  useEffect(() => {
    if (schoolsQuery.error) notifyError(schoolsQuery.error);
  }, [schoolsQuery.error]);
  useEffect(() => {
    if (selectedSchoolQuery.error) notifyError(selectedSchoolQuery.error);
  }, [selectedSchoolQuery.error]);
  useEffect(() => {
    if (isPlatformAdmin && selectedSchoolId) {
      window.sessionStorage.setItem(
        "schoolSmisSupportSchoolId",
        selectedSchoolId,
      );
    }
  }, [isPlatformAdmin, selectedSchoolId]);
  useEffect(() => {
    if (branchesQuery.error) notifyError(branchesQuery.error);
  }, [branchesQuery.error]);

  const activeBranchId = isBranchAdmin ? actor?.branchId : branchId;
  const filters = {
    branchId: activeBranchId === "all" ? undefined : activeBranchId,
    role,
    isActive,
    search: debouncedSearch,
    page,
    pageSize: 25,
  };
  const usersQuery = useQuery({
    queryKey: userQueryKeys.list(selectedSchoolId, filters),
    queryFn: () => listUsers({ ...filters, schoolId: selectedSchoolId }),
    enabled: Boolean(selectedSchoolId),
  });
  const users = usersQuery.data?.data?.users || [];
  const pagination = usersQuery.data?.data;
  const branchName = (id) =>
    branches.find((branch) => branch.id === id)?.name || "Unassigned";
  const canCreate = ["ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"].includes(
    actor?.role,
  );
  const canManageAccount = (account) =>
    account.role !== "SUPER_ADMIN" &&
    (actor?.role === "SUPER_ADMIN" || account.role !== "ADMIN") &&
    (!isBranchAdmin ||
      (account.branchId === actor.branchId &&
        ["TEACHER", "STAFF", "STUDENT"].includes(account.role)));

  const hasActiveFilters =
    Boolean(search.trim()) ||
    role !== "all" ||
    isActive !== "all" ||
    (!isBranchAdmin && branchId !== "all");
  const clearFilters = () => {
    setSearch("");
    setDebouncedSearch("");
    setRole("all");
    setIsActive("all");
    setBranchId("all");
    setPage(1);
  };

  const closeForms = () => {
    setIsCreateOpen(false);
    setAccountToEdit(null);
  };
  const invalidateUsers = async () => {
    await queryClient.invalidateQueries({ queryKey: userQueryKeys.all });
    await queryClient.invalidateQueries({ queryKey: ["impersonation-users"] });
  };
  const createMutation = useMutation({
    mutationFn: ({ role: userRole, body }) => createUser(userRole, body),
    onSuccess: async () => {
      closeForms();
      notifySuccess("Account created. Temporary sign-in details were sent.");
      await invalidateUsers();
    },
    onError: notifyError,
  });
  const updateMutation = useMutation({
    mutationFn: (body) => updateUser(accountToEdit.id, body, selectedSchoolId),
    onSuccess: async () => {
      closeForms();
      notifySuccess("User details updated.");
      await invalidateUsers();
    },
    onError: notifyError,
  });
  const statusMutation = useMutation({
    mutationFn: ({ userId, nextActive }) =>
      setUserActive(userId, nextActive, selectedSchoolId),
    onSuccess: async (_result, variables) => {
      notifySuccess(
        variables.nextActive ? "Account activated." : "Account deactivated.",
      );
      await invalidateUsers();
      setAccountToConfirmStatus(null);
    },
    onError: (error) => {
      notifyError(error);
      setAccountToConfirmStatus(null);
    },
  });

  if (!selectedSchoolId && !isPlatformAdmin) {
    return (
      <section className="rounded-3xl border border-error-border bg-error-soft p-6">
        <h1 className="text-xl font-semibold text-deep">
          User directory unavailable
        </h1>
        <p role="alert" className="mt-2 text-sm text-error">
          This account is not assigned to a school.
        </p>
      </section>
    );
  }

  return (
    <div className="mx-auto w-full max-w-6xl space-y-7">
      <header className="relative isolate overflow-hidden rounded-[2rem] bg-sidebar text-white shadow-[0_25px_65px_-40px_rgba(13,47,34,0.8)]">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 -z-10 opacity-80"
          style={{
            background:
              "radial-gradient(circle at 86% 5%, rgba(102,190,137,0.34), transparent 34%), radial-gradient(circle at 5% 110%, rgba(232,244,238,0.1), transparent 38%)",
          }}
        />
        <div className="flex flex-col gap-6 p-6 sm:p-8 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-mint-strong">
              School management
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight sm:text-4xl">
              User directory
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-6 text-white/65">
              Browse, search, and manage school accounts, branch access, and
              sign-in status from one place.
            </p>
          </div>
          {canCreate ? (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              disabled={!selectedSchoolId}
              className="inline-flex min-h-11 items-center justify-center gap-2 self-start rounded-xl bg-mint-strong px-4 text-sm font-semibold text-forest transition hover:bg-white focus-visible:ring-4 focus-visible:ring-mint-strong/50 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 lg:self-auto"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add a user
            </button>
          ) : null}
        </div>
      </header>

      <section
        aria-label="User directory statistics"
        className="grid gap-3 sm:grid-cols-3"
      >
        {[
          {
            label: "Matching accounts",
            value: pagination?.total ?? 0,
            icon: UsersRound,
          },
          {
            label: "Available branches",
            value: branches.length,
            icon: Building2,
          },
          {
            label: "Results on this page",
            value: users.length,
            icon: Search,
          },
        ].map(({ label, value, icon: Icon }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-forest">
              <Icon aria-hidden="true" className="size-[18px]" />
            </span>
            <div>
              <p className="text-[11px] font-semibold text-muted">{label}</p>
              <p className="mt-0.5 text-xl font-semibold tracking-tight text-deep">
                {value.toLocaleString()}
              </p>
            </div>
          </article>
        ))}
      </section>

      {isPlatformAdmin ? (
        <section className="rounded-3xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)] sm:p-5">
          <div className="mb-3 flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-xl bg-mint/45 text-forest">
              <Building2 aria-hidden="true" className="size-4" />
            </span>
            <div>
              <h2 className="text-xs font-semibold text-deep">
                Support workspace
              </h2>
              <p className="text-[11px] text-muted">
                Choose the school whose accounts you want to manage.
              </p>
            </div>
          </div>
          <div className="grid gap-3 sm:grid-cols-[minmax(12rem,0.8fr)_minmax(16rem,1.2fr)]">
            <label className={labelClass}>
              Find a school
              <input
                className={inputClass}
                value={schoolSearch}
                onChange={(event) => setSchoolSearch(event.target.value)}
                placeholder="Search school name or code"
              />
            </label>
            <label className={labelClass}>
              Selected school
              <select
                className={inputClass}
                value={selectedSchoolId || ""}
                onChange={(event) => {
                  setSchoolId(event.target.value);
                  setSchoolSearch("");
                  setBranchId("all");
                  setPage(1);
                  window.sessionStorage.setItem(
                    "schoolSmisSupportSchoolId",
                    event.target.value,
                  );
                }}
                disabled={schoolsQuery.isPending}
              >
                <option value="">
                  {schoolsQuery.isPending
                    ? "Loading schools…"
                    : "Select a school"}
                </option>
                {schoolId &&
                !schools.some((school) => school.id === schoolId) ? (
                  <option value={schoolId}>
                    {selectedSchoolQuery.data?.schoolName ||
                      (selectedSchoolQuery.isPending
                        ? "Loading selected school…"
                        : "Selected school")}
                  </option>
                ) : null}
                {schools.map((school) => (
                  <option key={school.id} value={school.id}>
                    {formatSchoolName(school.schoolName)} · {school.schoolCode}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </section>
      ) : null}

      {isBranchAdmin ? (
        <div className="flex items-start gap-3 rounded-2xl border border-forest/10 bg-mint/30 px-4 py-3.5 text-sm text-forest">
          <span className="mt-0.5 grid size-8 shrink-0 place-items-center rounded-xl bg-white/70">
            <ShieldCheck aria-hidden="true" className="size-4" />
          </span>
          <span>
            <span className="block font-semibold">
              Branch workspace · {branchName(actor.branchId)}
            </span>
            <span className="mt-0.5 block text-xs text-forest/75">
              You can manage eligible accounts in this branch. Roles and
              permissions are assigned by the system.
            </span>
          </span>
        </div>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-line bg-white shadow-[0_18px_50px_-38px_rgba(13,47,34,0.45)]">
        <div className="border-b border-line p-5 sm:p-6">
          <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
            <div>
              <h2 className="text-base font-semibold text-deep">All users</h2>
              <p className="mt-1 text-xs text-muted">
                Search by name, email, or phone and filter by account access.
              </p>
            </div>
            <div
              className={`grid gap-3 sm:grid-cols-2 xl:min-w-[42rem] ${
                isBranchAdmin
                  ? "xl:grid-cols-[minmax(15rem,1fr)_auto]"
                  : "xl:grid-cols-[minmax(15rem,1fr)_auto_auto]"
              }`}
            >
              <label className="relative min-w-0">
                <span className="sr-only">Search users</span>
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  className={`${inputClass} h-11 bg-page/50 !py-0 !pr-10 !pl-10 focus:bg-white`}
                  value={search}
                  onChange={(event) => {
                    setSearch(event.target.value);
                    setPage(1);
                  }}
                  placeholder="Search by name, email, or phone"
                  disabled={!selectedSchoolId}
                />
                {search ? (
                  <button
                    type="button"
                    onClick={() => {
                      setSearch("");
                      setDebouncedSearch("");
                      setPage(1);
                    }}
                    aria-label="Clear search"
                    className="absolute right-2 top-1/2 grid size-8 -translate-y-1/2 place-items-center rounded-lg text-muted transition hover:bg-page hover:text-deep"
                  >
                    <X aria-hidden="true" className="size-4" />
                  </button>
                ) : null}
              </label>
              {!isBranchAdmin ? (
                <label className="relative">
                  <span className="sr-only">Filter by branch</span>
                  <SlidersHorizontal
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                  />
                  <select
                    className={`${inputClass} h-11 appearance-none py-0 pr-9 pl-9 text-xs font-semibold`}
                    value={branchId}
                    onChange={(event) => {
                      setBranchId(event.target.value);
                      setPage(1);
                    }}
                    disabled={!selectedSchoolId || branchesQuery.isPending}
                  >
                    <option value="all">All branches</option>
                    <option value="unassigned">School-wide / unassigned</option>
                    {branches.map((branch) => (
                      <option key={branch.id} value={branch.id}>
                        {branch.name}
                      </option>
                    ))}
                  </select>
                </label>
              ) : null}
              <label className="relative">
                <span className="sr-only">Filter by role</span>
                <UsersRound
                  aria-hidden="true"
                  className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
                />
                <select
                  className={`${inputClass} h-11 appearance-none py-0 pr-9 pl-9 text-xs font-semibold`}
                  value={role}
                  onChange={(event) => {
                    setRole(event.target.value);
                    setPage(1);
                  }}
                  disabled={!selectedSchoolId}
                >
                  <option value="all">All roles</option>
                  {Object.entries(roleLabels).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              className="inline-flex w-fit items-center gap-1 rounded-xl bg-page p-1"
              role="group"
              aria-label="Filter by account status"
            >
              {[
                ["all", "All accounts"],
                ["true", "Active"],
                ["false", "Inactive"],
              ].map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={isActive === value}
                  onClick={() => {
                    setIsActive(value);
                    setPage(1);
                  }}
                  className={`min-h-8 rounded-lg px-3 text-xs font-semibold transition ${
                    isActive === value
                      ? "bg-white text-forest shadow-sm"
                      : "text-muted hover:text-deep"
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div className="flex min-h-8 items-center justify-between gap-3 sm:justify-end">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={clearFilters}
                  className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest transition hover:text-deep"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Clear filters
                </button>
              ) : (
                <span className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                  <SlidersHorizontal aria-hidden="true" className="size-3.5" />
                  Filter accounts
                </span>
              )}
              <button
                type="button"
                onClick={() => usersQuery.refetch()}
                disabled={!selectedSchoolId || usersQuery.isFetching}
                aria-label="Refresh user list"
                className="inline-flex min-h-9 items-center gap-2 rounded-lg border border-line px-3 text-xs font-semibold text-deep transition hover:bg-page disabled:cursor-wait disabled:opacity-50"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={`size-3.5 ${usersQuery.isFetching ? "animate-spin" : ""}`}
                />
                <span className="hidden sm:inline">
                  {usersQuery.isFetching ? "Refreshing…" : "Refresh"}
                </span>
              </button>
            </div>
          </div>
        </div>

        {!selectedSchoolId ? (
          <div className="rounded-2xl border border-dashed border-line bg-page/60 px-5 py-12 text-center text-sm text-muted">
            Select a school to view its users.
          </div>
        ) : usersQuery.isPending ? (
          <LoadingState label="Loading school users…" />
        ) : usersQuery.error ? (
          <div className="rounded-2xl border border-error-border bg-error-soft p-5 text-sm text-error">
            <p>{usersQuery.error.message}</p>
            <button
              type="button"
              onClick={() => usersQuery.refetch()}
              className="mt-3 inline-flex items-center gap-2 font-bold"
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              Try again
            </button>
          </div>
        ) : users.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-line bg-page/60 px-5 py-12 text-center">
            <UsersRound
              aria-hidden="true"
              className="mx-auto size-8 text-muted/60"
            />
            <p className="mt-3 text-sm font-semibold text-deep">
              No users found
            </p>
            <p className="mt-1 text-xs text-muted">
              Try changing the filters or add an account for this school.
            </p>
            {hasActiveFilters ? (
              <button
                type="button"
                onClick={clearFilters}
                className="mt-4 rounded-lg px-3 py-2 text-xs font-bold text-forest hover:bg-mint/40"
              >
                Clear filters
              </button>
            ) : null}
          </div>
        ) : (
          <>
            <div className="hidden overflow-x-auto rounded-b-3xl lg:block">
              <table className="w-full border-collapse text-left">
                <thead className="border-b border-line bg-page/70">
                  <tr>
                    {[
                      "User",
                      "Role",
                      "Branch",
                      "Last sign-in",
                      "Status",
                      "Actions",
                    ].map((heading) => (
                      <th
                        key={heading}
                        scope="col"
                        className="whitespace-nowrap px-4 py-3.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted"
                      >
                        {heading}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {users.map((account) => {
                    const canManage = canManageAccount(account);
                    return (
                      <tr
                        key={account.id}
                        className="group bg-white transition-colors hover:bg-page/45"
                      >
                        <td className="px-4 py-3.5">
                          <div className="flex min-w-48 items-center gap-3">
                            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/45 text-xs font-bold text-forest ring-1 ring-forest/5">
                              {userInitials(account.fullName)}
                            </span>
                            <span className="min-w-0">
                              <Link
                                to={`/users/${account.id}`}
                                className="block truncate text-sm font-semibold text-deep transition hover:text-forest"
                              >
                                {account.fullName}
                              </Link>
                              <span className="mt-0.5 block truncate text-xs text-muted">
                                {account.email}
                              </span>
                            </span>
                          </div>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex rounded-full bg-mint/50 px-2.5 py-1 text-[11px] font-semibold text-forest">
                            {roleLabels[account.role] || account.role}
                            {account.branchAdminTitle &&
                            account.branchAdminTitle !== "BRANCH_ADMIN"
                              ? ` · ${
                                  account.branchAdminTitle === "HEAD_TEACHER"
                                    ? "Head teacher"
                                    : "Principal"
                                }`
                              : ""}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-deep">
                          {branchName(account.branchId)}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted">
                          <span className="inline-flex items-center gap-1.5">
                            <Clock3
                              aria-hidden="true"
                              className="size-3.5 text-muted/70"
                            />
                            {account.lastLoginAt
                              ? new Date(
                                  account.lastLoginAt,
                                ).toLocaleDateString()
                              : "Never"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                              account.isActive
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`size-1.5 rounded-full ${
                                account.isActive
                                  ? "bg-emerald-500"
                                  : "bg-slate-400"
                              }`}
                            />
                            {account.isActive ? "Active" : "Inactive"}
                          </span>
                          {account.mustChangePassword ? (
                            <p className="mt-1 text-[10px] text-muted">
                              Password change required
                            </p>
                          ) : null}
                        </td>
                        <td className="px-4 py-3.5">
                          {canManage ? (
                            <div className="flex items-center justify-end gap-1.5">
                              <Link
                                to={`/users/${account.id}`}
                                aria-label={`View ${account.fullName}`}
                                title="View details"
                                className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-mint/40 hover:text-forest focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                              >
                                <Eye aria-hidden="true" className="size-4" />
                              </Link>
                              <button
                                type="button"
                                onClick={() => setAccountToEdit(account)}
                                aria-label={`Edit ${account.fullName}`}
                                title="Edit account"
                                className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-mint/40 hover:text-forest focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                              >
                                <Pencil aria-hidden="true" className="size-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  setAccountToConfirmStatus(account)
                                }
                                disabled={statusMutation.isPending}
                                aria-label={`${account.isActive ? "Deactivate" : "Activate"} ${account.fullName}`}
                                title={
                                  account.isActive
                                    ? "Deactivate account"
                                    : "Activate account"
                                }
                                className="grid size-9 place-items-center rounded-lg text-muted transition hover:bg-rose-50 hover:text-rose-700 focus-visible:ring-2 focus-visible:ring-rose-500 focus-visible:outline-none disabled:opacity-50"
                              >
                                <Power aria-hidden="true" className="size-4" />
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted">
                              Read only
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <div className="divide-y divide-line/70 lg:hidden">
              {users.map((account) => {
                const canManage = canManageAccount(account);
                return (
                  <article key={account.id} className="p-4">
                    <div className="flex items-start gap-3">
                      <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-mint/45 text-xs font-bold text-forest">
                        {userInitials(account.fullName)}
                      </span>
                      <div className="min-w-0 flex-1">
                        <Link
                          to={`/users/${account.id}`}
                          className="block truncate text-sm font-semibold text-deep hover:text-forest"
                        >
                          {account.fullName}
                        </Link>
                        <p className="mt-0.5 truncate text-xs text-muted">
                          {account.email}
                        </p>
                        {account.phone ? (
                          <p className="mt-0.5 text-xs text-muted">
                            {account.phone}
                          </p>
                        ) : null}
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-1 text-[10px] font-semibold ${
                          account.isActive
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${
                            account.isActive ? "bg-emerald-500" : "bg-slate-400"
                          }`}
                        />
                        {account.isActive ? "Active" : "Inactive"}
                      </span>
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2">
                      <span className="rounded-full bg-mint/50 px-2.5 py-1 text-[10px] font-semibold text-forest">
                        {roleLabels[account.role] || account.role}
                      </span>
                      <span className="rounded-full bg-page px-2.5 py-1 text-[10px] font-medium text-muted">
                        {branchName(account.branchId)}
                      </span>
                      {account.mustChangePassword ? (
                        <span className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700">
                          Password update required
                        </span>
                      ) : null}
                    </div>
                    <div className="mt-3 flex items-center justify-between border-t border-line/70 pt-3">
                      <span className="text-[11px] text-muted">
                        {account.lastLoginAt
                          ? `Last seen ${new Date(account.lastLoginAt).toLocaleDateString()}`
                          : "Never signed in"}
                      </span>
                      <div className="flex items-center gap-1">
                        <Link
                          to={`/users/${account.id}`}
                          className="inline-flex min-h-9 items-center gap-1 rounded-lg px-2.5 text-xs font-semibold text-forest hover:bg-mint/40"
                        >
                          View
                          <ArrowRight aria-hidden="true" className="size-3.5" />
                        </Link>
                        {canManage ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setAccountToEdit(account)}
                              className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-muted hover:bg-page hover:text-deep"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAccountToConfirmStatus(account)
                              }
                              disabled={statusMutation.isPending}
                              className="min-h-9 rounded-lg px-2.5 text-xs font-semibold text-muted hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                            >
                              {account.isActive ? "Deactivate" : "Activate"}
                            </button>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>

            <div className="flex flex-col gap-3 border-t border-line bg-page/45 px-4 py-3.5 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
              <p aria-live="polite">
                Showing{" "}
                <span className="font-semibold text-deep">
                  {(page - 1) * (pagination?.pageSize || 25) + 1}–
                  {(page - 1) * (pagination?.pageSize || 25) + users.length}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-deep">
                  {pagination?.total || 0}
                </span>{" "}
                accounts
              </p>
              <div className="flex items-center justify-between gap-2 sm:justify-end">
                <button
                  type="button"
                  onClick={() => setPage((value) => Math.max(1, value - 1))}
                  disabled={page <= 1 || usersQuery.isFetching}
                  aria-label="Previous page"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-deep transition hover:bg-page disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  <span className="hidden sm:inline">Previous</span>
                </button>
                <span className="min-w-20 text-center font-medium">
                  {pagination?.page || page} /{" "}
                  {Math.max(1, pagination?.totalPages || 1)}
                </span>
                <button
                  type="button"
                  onClick={() => setPage((value) => value + 1)}
                  disabled={
                    page >= (pagination?.totalPages || 1) ||
                    usersQuery.isFetching
                  }
                  aria-label="Next page"
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-deep transition hover:bg-page disabled:cursor-not-allowed disabled:opacity-40"
                >
                  <span className="hidden sm:inline">Next</span>
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              </div>
            </div>
          </>
        )}
      </section>

      {accountToConfirmStatus ? (
        <ConfirmationDialog
          title={`${accountToConfirmStatus.isActive ? "Deactivate" : "Activate"} ${accountToConfirmStatus.fullName}'s account?`}
          description={
            accountToConfirmStatus.isActive
              ? "This user will no longer be able to sign in until the account is activated again."
              : "This user will be able to sign in to their account again."
          }
          confirmLabel={
            accountToConfirmStatus.isActive
              ? "Deactivate account"
              : "Activate account"
          }
          isDestructive={accountToConfirmStatus.isActive}
          isPending={statusMutation.isPending}
          onConfirm={() =>
            statusMutation.mutate({
              userId: accountToConfirmStatus.id,
              nextActive: !accountToConfirmStatus.isActive,
            })
          }
          onCancel={() => setAccountToConfirmStatus(null)}
        />
      ) : null}
      {isCreateOpen ? (
        <Modal
          title="Create a school account"
          onClose={closeForms}
          schoolContext={{
            school: selectedSchool,
            isLoading: selectedSchoolQuery.isPending,
            error: selectedSchoolQuery.error,
          }}
        >
          <AccountForm
            actor={actor}
            schoolId={selectedSchoolId}
            branches={branches}
            saving={createMutation.isPending}
            onCancel={closeForms}
            onSubmit={(payload) => createMutation.mutate(payload)}
          />
        </Modal>
      ) : null}
      {accountToEdit ? (
        <Modal title="Edit user account" onClose={closeForms}>
          <AccountForm
            actor={actor}
            schoolId={selectedSchoolId}
            branches={branches}
            account={accountToEdit}
            saving={updateMutation.isPending}
            onCancel={closeForms}
            onSubmit={(payload) => updateMutation.mutate(payload)}
          />
        </Modal>
      ) : null}
    </div>
  );
}
