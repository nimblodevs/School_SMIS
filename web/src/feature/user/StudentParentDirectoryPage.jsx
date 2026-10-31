import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Baby,
  Check,
  Plus,
  Search,
  UsersRound,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { SchoolContextNotice } from "../../components/ui/SchoolContextNotice.jsx";
import { formatSchoolName } from "../../lib/formatSchoolName.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  getCurrentSchool,
  getSchool,
  listSchoolBranches,
  listSchools,
} from "../../lib/schoolApi.js";
import { createParent, createStudent, listUsers } from "../../lib/userApi.js";
import { useAuth } from "../../lib/useAuth.js";

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none transition focus:border-forest focus:ring-2 focus:ring-mint";
const labelClass = "grid gap-1.5 text-xs font-semibold text-deep";

function PersonForm({
  type,
  schoolId,
  branches,
  branchId: actorBranchId,
  branchLocked,
  students,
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
        <label className={labelClass}>
          Username
          <input
            className={inputClass}
            value={values.username}
            onChange={setField("username")}
            required
            minLength={3}
            maxLength={100}
            pattern="[A-Za-z0-9._-]+"
          />
        </label>
        <label className={labelClass}>
          Email address
          <input
            className={inputClass}
            type="email"
            value={values.email}
            onChange={setField("email")}
            required
          />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className={labelClass}>
          First name
          <input
            className={inputClass}
            value={values.firstName}
            onChange={setField("firstName")}
            required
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
            value={values.lastName}
            onChange={setField("lastName")}
            required
          />
        </label>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className={labelClass}>
          Phone number
          <input
            className={inputClass}
            type="tel"
            value={values.phone}
            onChange={setField("phone")}
            minLength={7}
          />
        </label>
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
        <label className={labelClass}>
          {values.identityType === "nationalIdNumber"
            ? "National ID (optional)"
            : "Passport number (optional)"}
          <input
            className={inputClass}
            value={
              values.identityType === "nationalIdNumber"
                ? values.nationalIdNumber
                : values.passportNumber
            }
            onChange={setField(values.identityType)}
            minLength={5}
          />
        </label>
      </div>
      {isStudent ? (
        <>
          <div className="grid gap-3 sm:grid-cols-3">
            <label className={labelClass}>
              Admission number
              <input
                className={inputClass}
                value={values.admissionNo}
                onChange={setField("admissionNo")}
                placeholder="Auto-generated if blank"
              />
            </label>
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
          <label className={labelClass}>
            Birth certificate number (optional)
            <input
              className={inputClass}
              value={values.birthCertificateNumber}
              onChange={setField("birthCertificateNumber")}
              minLength={5}
            />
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
          <fieldset className="rounded-2xl border border-line p-3">
            <legend className="px-1 text-xs font-semibold text-deep">
              Link students
            </legend>
            {students.length ? (
              <div className="max-h-40 space-y-1 overflow-y-auto">
                {students.map((student) => (
                  <label
                    key={student.id}
                    className="flex cursor-pointer items-center gap-2 rounded-lg px-2 py-2 text-xs text-deep hover:bg-page"
                  >
                    <input
                      type="checkbox"
                      checked={values.studentIds.includes(student.id)}
                      onChange={() => toggleStudent(student.id)}
                      className="accent-forest"
                    />
                    <span className="min-w-0 flex-1 truncate">
                      {student.fullName}
                    </span>
                    <span className="shrink-0 text-muted">
                      {student.admissionNo || ""}
                    </span>
                  </label>
                ))}
              </div>
            ) : (
              <p className="py-2 text-xs text-muted">
                No students are available to link yet.
              </p>
            )}
          </fieldset>
        </>
      )}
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
          className="inline-flex min-h-10 items-center justify-center gap-2 rounded-xl bg-forest px-5 text-sm font-bold text-on-forest hover:bg-deep disabled:opacity-60"
        >
          <Check aria-hidden="true" className="size-4" />
          {saving ? "Creating…" : `Create ${isStudent ? "student" : "parent"}`}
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
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [page, setPage] = useState(1);
  const schoolQuery = useQuery({
    queryKey: ["schools", "people-scope"],
    queryFn: () => listSchools({ page: 1, pageSize: 100, isActive: true }),
    enabled: isPlatformAdmin,
  });
  const selectedSchoolId = isPlatformAdmin ? schoolId : actor?.schoolId;
  const schools = schoolQuery.data?.data?.schools || [];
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
    enabled: Boolean(selectedSchoolId && isStudent),
  });
  const branches = branchesQuery.data || [];
  const usersQuery = useQuery({
    queryKey: ["managed-users", selectedSchoolId, type, search, page],
    queryFn: () =>
      listUsers(
        {
          schoolId: selectedSchoolId,
          role: type,
          search,
          page,
          pageSize: 25,
        },
        {},
      ),
    enabled: Boolean(selectedSchoolId),
  });
  const studentsQuery = useQuery({
    queryKey: ["managed-users", selectedSchoolId, "student-links"],
    queryFn: () =>
      listUsers(
        { schoolId: selectedSchoolId, role: "STUDENT", page: 1, pageSize: 100 },
        {},
      ),
    enabled: Boolean(selectedSchoolId && !isStudent && isCreateOpen),
  });
  const users = usersQuery.data?.data?.users || [];
  const students = useMemo(
    () => studentsQuery.data?.data?.users || [],
    [studentsQuery.data],
  );
  const pagination = usersQuery.data?.data;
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
    },
    onError: notifyError,
  });

  const title = isStudent ? "Student directory" : "Parent directory";
  const Icon = isStudent ? Baby : UsersRound;

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="relative overflow-hidden rounded-[2rem] bg-sidebar p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
              <Icon aria-hidden="true" className="size-4" />
              School community
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              {title}
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/65">
              {isStudent
                ? "Keep student accounts, admissions details, and branch assignments together."
                : "Manage guardian access and connect parents with their students."}
            </p>
          </div>
          <button
            type="button"
            onClick={() => setIsCreateOpen(true)}
            disabled={!selectedSchoolId}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-mint-strong px-4 text-sm font-bold text-forest transition hover:bg-white disabled:opacity-50"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add {isStudent ? "student" : "parent"}
          </button>
        </div>
      </header>

      {isPlatformAdmin ? (
        <label className={labelClass}>
          School
          <select
            className={inputClass}
            value={schoolId}
            onChange={(event) => {
              setSchoolId(event.target.value);
              setPage(1);
              window.sessionStorage.setItem(
                "schoolSmisSupportSchoolId",
                event.target.value,
              );
            }}
            disabled={schoolQuery.isPending}
          >
            <option value="">Select a school</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>
                {formatSchoolName(school.schoolName)} · {school.schoolCode}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-line p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div>
            <h2 className="font-semibold text-deep">{title}</h2>
            <p className="mt-1 text-xs text-muted">
              {pagination?.total || 0} account
              {pagination?.total === 1 ? "" : "s"}
            </p>
          </div>
          <label className="relative w-full sm:max-w-xs">
            <span className="sr-only">Search {title.toLowerCase()}</span>
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              className={`${inputClass} pl-9`}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or phone"
            />
          </label>
        </div>

        {!selectedSchoolId ? (
          <p className="px-5 py-14 text-center text-sm text-muted">
            Choose a school to view its {isStudent ? "students" : "parents"}.
          </p>
        ) : usersQuery.isPending ? (
          <LoadingState label={`Loading ${title.toLowerCase()}…`} />
        ) : usersQuery.error ? (
          <div className="p-5 text-sm text-error" role="alert">
            {usersQuery.error.message}
          </div>
        ) : users.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Icon aria-hidden="true" className="mx-auto size-8 text-muted/50" />
            <p className="mt-3 text-sm font-semibold text-deep">
              No {isStudent ? "students" : "parents"} found
            </p>
            <p className="mt-1 text-xs text-muted">
              Add an account or try another search.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line/70">
            {users.map((account) => (
              <article
                key={account.id}
                className="flex items-center gap-3 px-4 py-4 transition hover:bg-page/60 sm:px-5"
              >
                <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/45 text-forest">
                  <Icon aria-hidden="true" className="size-4.5" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-deep">
                    {account.fullName}
                  </p>
                  <p className="mt-0.5 truncate text-xs text-muted">
                    {account.email}
                    {account.phone ? ` · ${account.phone}` : ""}
                  </p>
                </div>
                <span
                  className={`hidden rounded-full px-2.5 py-1 text-[10px] font-semibold sm:inline-flex ${
                    account.isActive
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {account.isActive ? "Active" : "Inactive"}
                </span>
                <Link
                  to={`/users/${account.id}`}
                  className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-semibold text-forest hover:bg-mint/30"
                >
                  Details
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </Link>
              </article>
            ))}
          </div>
        )}

        {pagination?.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
            <span>
              Page {pagination.page} of {pagination.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                className="rounded-lg border border-line px-3 py-2 font-semibold text-deep disabled:opacity-40"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.totalPages}
                onClick={() => setPage((current) => current + 1)}
                className="rounded-lg border border-line px-3 py-2 font-semibold text-deep disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {isCreateOpen ? (
        <div
          className="fixed inset-0 z-[70] grid place-items-center overflow-y-auto bg-deep/45 p-4 backdrop-blur-sm"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setIsCreateOpen(false);
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="person-form-title"
            className="my-auto max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl border border-line bg-white p-5 shadow-2xl sm:p-7"
          >
            <div className="mb-5 flex items-start justify-between gap-4">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-forest">
                  New school account
                </p>
                <h2
                  id="person-form-title"
                  className="mt-1 text-xl font-semibold text-deep"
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
                className="grid size-9 place-items-center rounded-xl border border-line text-muted hover:bg-page"
              >
                <X aria-hidden="true" className="size-4" />
              </button>
            </div>
            {studentsQuery.isError ? (
              <p role="alert" className="mb-3 text-sm text-error">
                Could not load students for parent linking:{" "}
                {studentsQuery.error.message}
              </p>
            ) : null}
            <SchoolContextNotice
              school={selectedSchool}
              isLoading={selectedSchoolQuery.isPending}
              error={selectedSchoolQuery.error}
            />
            {!isStudent && studentsQuery.isPending ? (
              <p className="mb-3 text-xs text-muted">
                Loading students available to link…
              </p>
            ) : null}
            {branchesQuery.isError ? (
              <p role="alert" className="mb-3 text-sm text-error">
                Could not load branch assignments: {branchesQuery.error.message}
              </p>
            ) : null}
            <PersonForm
              type={type}
              schoolId={selectedSchoolId}
              branches={branches}
              branchId={actor?.branchId}
              branchLocked={branchLocked}
              students={students}
              saving={createMutation.isPending}
              onCancel={() => setIsCreateOpen(false)}
              onSubmit={(body) => createMutation.mutate(body)}
            />
          </section>
        </div>
      ) : null}
    </div>
  );
}
