import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Baby,
  Building2,
  CheckCircle2,
  Pencil,
  Plus,
  Search,
  ShieldAlert,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { SchoolContextNotice } from "../../components/ui/SchoolContextNotice.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { academicsApi } from "../../lib/admissionsApi.js";
import {
  getCurrentSchool,
  getSchool,
  listSchoolBranches,
} from "../../lib/schoolApi.js";
import {
  createStudent,
  listStudents,
  promoteStudents,
  setStudentActive,
  setStudentSuspension,
  updateStudent,
} from "../../lib/studentsApi.js";
import { listParents } from "../../lib/userApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { useDebouncedValue } from "../../lib/useDebouncedValue.js";
import { ModalShell, StudentForm } from "./StudentForm.jsx";
import { StudentSuspensionDialog } from "./StudentSuspensionDialog.jsx";
import { inputClass } from "./studentFormStyles.js";
import { ageInYears, formatDate, formatAge } from "../../utils/date.js";

const relationLabels = {
  MOTHER: "Mother",
  FATHER: "Father",
  GUARDIAN: "Guardian",
};

function BulkPromotionForm({ years, classes, selectedCount, saving, onSubmit }) {
  const [academicYearId, setAcademicYearId] = useState("");
  const [classLevelId, setClassLevelId] = useState("");
  const [streamId, setStreamId] = useState("");
  const streams = useMemo(
    () => classes.find((level) => level.id === classLevelId)?.streams || [],
    [classes, classLevelId],
  );

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (academicYearId && streamId) onSubmit({ academicYearId, streamId });
      }}
    >
      <p className="text-sm text-muted">
        Promote {selectedCount} selected students into the same class and stream
        for the next academic year. Their previous enrollments remain in history.
      </p>
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="grid gap-1.5 text-xs font-semibold text-deep">
          Academic year
          <select
            className={inputClass}
            value={academicYearId}
            onChange={(event) => setAcademicYearId(event.target.value)}
            required
          >
            <option value="">Select year</option>
            {years.map((year) => (
              <option key={year.id} value={year.id}>{year.name}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-deep">
          Class
          <select
            className={inputClass}
            value={classLevelId}
            onChange={(event) => {
              setClassLevelId(event.target.value);
              setStreamId("");
            }}
            required
          >
            <option value="">Select class</option>
            {classes.map((level) => (
              <option key={level.id} value={level.id}>{level.name}</option>
            ))}
          </select>
        </label>
        <label className="grid gap-1.5 text-xs font-semibold text-deep">
          Stream
          <select
            className={inputClass}
            value={streamId}
            onChange={(event) => setStreamId(event.target.value)}
            disabled={!classLevelId}
            required
          >
            <option value="">Select stream</option>
            {streams.map((stream) => (
              <option key={stream.id} value={stream.id}>{stream.name}</option>
            ))}
          </select>
        </label>
      </div>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={!academicYearId || !streamId || saving}
          className="min-h-11 w-full rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark disabled:opacity-50 sm:min-h-10 sm:w-auto"
        >
          {saving ? "Promoting…" : `Promote ${selectedCount} students`}
        </button>
      </div>
    </form>
  );
}

export function StudentsPage() {
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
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
  const [lifecycleStatusFilter, setLifecycleStatusFilter] = useState("all");
  const [classFilter, setClassFilter] = useState("all");
  const [streamFilter, setStreamFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [suspensionTarget, setSuspensionTarget] = useState(null);
  const [selectedStudentIds, setSelectedStudentIds] = useState([]);
  const [isPromotionOpen, setIsPromotionOpen] = useState(false);
  const [guardianSearch, setGuardianSearch] = useState("");
  const debouncedGuardianSearch = useDebouncedValue(guardianSearch);
  const [page, setPage] = useState(1);
  const selectedSchoolId = isPlatformAdmin ? schoolId : actor?.schoolId;
  const selectedSchoolQuery = useQuery({
    queryKey: ["schools", "detail", selectedSchoolId],
    queryFn: () =>
      isPlatformAdmin ? getSchool(selectedSchoolId) : getCurrentSchool(),
    enabled: Boolean(selectedSchoolId),
  });
  const bulkPromotionMutation = useMutation({
    mutationFn: (placement) =>
      promoteStudents(selectedEligibleIds, placement, selectedSchoolId),
    onSuccess: async (result) => {
      setIsPromotionOpen(false);
      setSelectedStudentIds([]);
      notifySuccess(`${result?.data?.promoted || selectedEligibleIds.length} students promoted.`);
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: notifyError,
  });

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () => {
      setSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
      setSelectedStudentIds([]);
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

  const studentsQuery = useQuery({
    queryKey: [
      "students",
      selectedSchoolId,
      search,
      page,
      statusFilter,
      lifecycleStatusFilter,
      classFilter,
      streamFilter,
      branchFilter,
    ],
    queryFn: ({ signal }) =>
      listStudents(
        {
          schoolId: selectedSchoolId,
          search,
          isActive: statusFilter,
          lifecycleStatus: lifecycleStatusFilter,
          classLevelId: classFilter !== "all" ? classFilter : undefined,
          streamId: streamFilter !== "all" ? streamFilter : undefined,
          branchId: branchFilter !== "all" ? branchFilter : undefined,
          page,
          pageSize: 25,
        },
        { signal },
      ),
    enabled: Boolean(selectedSchoolId),
  });
  const pagination = studentsQuery.data?.data;
  const students = pagination?.items || [];
  const eligibleStudents = students.filter(
    (student) =>
      student.isActive &&
      student.lifecycleStatus === "ACTIVE" &&
      Boolean(student.placement),
  );
  const selectedEligibleIds = selectedStudentIds.filter((studentId) =>
    eligibleStudents.some((student) => student.id === studentId),
  );
  const allEligibleSelected =
    eligibleStudents.length > 0 &&
    eligibleStudents.every((student) => selectedStudentIds.includes(student.id));

  const branchesQuery = useQuery({
    queryKey: ["schools", selectedSchoolId, "branches"],
    queryFn: () => listSchoolBranches(selectedSchoolId),
    enabled: Boolean(selectedSchoolId),
  });
  const branches = branchesQuery.data || [];
  const yearsQuery = useQuery({
    queryKey: ["tenant", selectedSchoolId, "admission-years"],
    queryFn: () => academicsApi.listYears(selectedSchoolId),
    enabled: Boolean(selectedSchoolId),
  });
  const years = yearsQuery.data?.data?.items || [];
  const classesQuery = useQuery({
    queryKey: ["tenant", selectedSchoolId, "admission-classes"],
    queryFn: () => academicsApi.listClasses(selectedSchoolId),
    enabled: Boolean(selectedSchoolId),
  });
  const classes = classesQuery.data?.data?.items || [];
  const guardiansQuery = useQuery({
    queryKey: [
      "parents-directory",
      selectedSchoolId,
      "guardian-links",
      debouncedGuardianSearch,
    ],
    queryFn: () =>
      listParents(
        {
          schoolId: selectedSchoolId,
          search: debouncedGuardianSearch || undefined,
          isActive: "all",
          pageSize: 50,
        },
        {},
      ),
    enabled: Boolean(selectedSchoolId && isCreateOpen),
  });
  const guardians = useMemo(
    () =>
      (guardiansQuery.data?.data?.parents || []).map((parent) => ({
        id: parent.id,
        name: parent.fullName,
        detail: [
          relationLabels[parent.relation] || parent.relation,
          parent.phone,
        ]
          .filter(Boolean)
          .join(" · "),
      })),
    [guardiansQuery.data],
  );

  const createMutation = useMutation({
    mutationFn: (body) => createStudent(body, selectedSchoolId),
    onSuccess: async (result) => {
      setIsCreateOpen(false);
      setGuardianSearch("");
      setSearch("");
      setPage(1);
      notifySuccess("Student record created.", {
        description: `Admission number ${result?.data?.admissionNo || "assigned"}.`,
      });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: notifyError,
  });
  const updateMutation = useMutation({
    mutationFn: ({ studentId, body }) =>
      updateStudent(studentId, body, selectedSchoolId),
    onSuccess: async () => {
      setEditTarget(null);
      notifySuccess("Student record updated.", {
        description: "The student list is up to date.",
      });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: notifyError,
  });
  const statusMutation = useMutation({
    mutationFn: ({ studentId, isActive }) =>
      setStudentActive(studentId, isActive, selectedSchoolId),
    onSuccess: async (_result, { isActive }) => {
      notifySuccess(
        isActive
          ? "Student record reactivated."
          : "Student record deactivated.",
      );
      setStatusTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (error) => {
      setStatusTarget(null);
      notifyError(error);
    },
  });
  const suspensionMutation = useMutation({
    mutationFn: ({ studentId, isSuspended, reason }) =>
      setStudentSuspension(studentId, isSuspended, reason, selectedSchoolId),
    onSuccess: async (_result, { isSuspended }) => {
      notifySuccess(
        isSuspended
          ? "Student suspended. Linked parent accounts are blocked from access."
          : "Student suspension lifted.",
      );
      setSuspensionTarget(null);
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: (error) => {
      setSuspensionTarget(null);
      notifyError(error);
    },
  });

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
              <Baby aria-hidden="true" className="size-4" />
              Student management
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              Students
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-5 text-white/65">
              Current and former students, academic progress, branch transfers,
              and guardian links in one register.
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setGuardianSearch("");
              setIsCreateOpen(true);
            }}
            disabled={!selectedSchoolId}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-mint-strong px-4 text-sm font-bold text-forest transition hover:bg-white disabled:opacity-50 sm:w-auto"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add student
          </button>
        </div>
      </header>

      <SchoolContextNotice
        school={selectedSchoolQuery.data}
        isLoading={selectedSchoolQuery.isPending}
      />

      <section
        aria-label="Student register summary"
        className="grid gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4"
      >
        {[
          {
            label: "Matching students",
            value: pagination?.total,
            icon: UsersRound,
            detail: "Based on current filters",
          },
          {
            label: "Active on this page",
            value: students.filter((student) => student.isActive).length,
            icon: CheckCircle2,
            detail: "Current page",
          },
          {
            label: "Suspended on this page",
            value: students.filter((student) => student.isSuspended).length,
            icon: ShieldAlert,
            detail: "Current page",
          },
          {
            label: "Branches",
            value: branches.length,
            icon: Building2,
            detail: "Available for this school",
          },
        ].map(({ label, value, icon: Icon, detail }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-forest">
              <Icon aria-hidden="true" className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-muted">{label}</p>
              <p className="mt-0.5 text-xl font-semibold tracking-tight text-deep">
                {studentsQuery.isPending || value === undefined
                  ? "—"
                  : value.toLocaleString()}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-muted">{detail}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-line p-4 sm:p-5">
          <div>
            <h2 className="font-semibold text-deep">Student register</h2>
            <p className="mt-1 text-xs text-muted">
              {pagination?.total || 0} student
              {pagination?.total === 1 ? "" : "s"}
            </p>
          </div>
          <div className="grid w-full gap-3 xl:grid-cols-[minmax(18rem,1fr)_auto] xl:items-center xl:gap-4">
            <div className="min-w-0">
              <InputField
                label="Search students"
                type="search"
                icon={Search}
                className="h-12"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setSelectedStudentIds([]);
                  setPage(1);
                }}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:flex xl:flex-wrap xl:items-center">
              <select
                aria-label="Status filter"
                className={`${inputClass} h-12 bg-surface py-0 xl:w-36`}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setSelectedStudentIds([]);
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                <option value="true">Active only</option>
                <option value="false">Inactive only</option>
              </select>
              <select
                aria-label="Lifecycle filter"
                className={`${inputClass} h-12 bg-surface py-0 xl:w-40`}
                value={lifecycleStatusFilter}
                onChange={(event) => {
                  setLifecycleStatusFilter(event.target.value);
                  setSelectedStudentIds([]);
                  setPage(1);
                }}
              >
                <option value="all">All lifecycle statuses</option>
                <option value="ACTIVE">Current students</option>
                <option value="WITHDRAWN">Withdrawn</option>
                <option value="GRADUATED">Graduated / alumni</option>
              </select>
              <select
                aria-label="Class filter"
                className={`${inputClass} h-12 bg-surface py-0 xl:w-36`}
                value={classFilter}
                onChange={(event) => {
                  setClassFilter(event.target.value);
                  setStreamFilter("all");
                  setSelectedStudentIds([]);
                  setPage(1);
                }}
              >
                <option value="all">All classes</option>
                {classes.map((level) => (
                  <option key={level.id} value={level.id}>
                    {level.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Stream filter"
                className={`${inputClass} h-12 bg-surface py-0 xl:w-36`}
                value={streamFilter}
                onChange={(event) => {
                  setStreamFilter(event.target.value);
                  setSelectedStudentIds([]);
                  setPage(1);
                }}
                disabled={classFilter === "all"}
              >
                <option value="all">All streams</option>
                {(classes.find((level) => level.id === classFilter)?.streams ||
                  []).map((stream) => (
                  <option key={stream.id} value={stream.id}>
                    {stream.name}
                  </option>
                ))}
              </select>
              {branchLocked ? null : (
                <select
                  aria-label="Branch filter"
                  className={`${inputClass} h-12 bg-surface py-0 xl:w-40`}
                  value={branchFilter}
                  onChange={(event) => {
                    setBranchFilter(event.target.value);
                    setSelectedStudentIds([]);
                    setPage(1);
                  }}
                >
                  <option value="all">All branches</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
          {selectedEligibleIds.length ? (
            <div className="flex flex-col gap-3 rounded-2xl border border-mint-strong/40 bg-mint/20 px-4 py-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
              <p className="text-sm font-semibold text-deep">
                {selectedEligibleIds.length} current student
                {selectedEligibleIds.length === 1 ? "" : "s"} selected
              </p>
              <button
                type="button"
                onClick={() => setIsPromotionOpen(true)}
                className="min-h-11 w-full rounded-lg bg-forest px-3.5 text-xs font-bold text-on-forest transition hover:bg-forest-dark sm:min-h-9 sm:w-auto"
              >
                Promote selected
              </button>
            </div>
          ) : null}
        </div>

        {!selectedSchoolId ? (
          <p className="px-5 py-14 text-center text-sm text-muted">
            Choose a school in the top navigation to view its students.
          </p>
        ) : studentsQuery.isPending ? (
          <LoadingState label="Loading students…" />
        ) : studentsQuery.isError ? (
          <RetryState
            label="Student register unavailable"
            onRetry={() => studentsQuery.refetch()}
          />
        ) : students.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <Baby aria-hidden="true" className="mx-auto size-8 text-muted/50" />
            <p className="mt-3 text-sm font-semibold text-deep">
              No students found
            </p>
            <p className="mt-1 text-xs text-muted">
              Add a student record, enroll an accepted applicant, or try
              another search.
            </p>
          </div>
        ) : (
          <>
            <div className="md:hidden">
              {eligibleStudents.length > 0 ? (
                <div className="flex items-center justify-between border-b border-line/70 bg-page/70 px-4 py-2.5 text-xs font-semibold text-muted">
                  <label className="inline-flex min-h-9 cursor-pointer items-center gap-2.5 text-deep">
                    <input
                      type="checkbox"
                      aria-label="Select all eligible students on this page"
                      checked={allEligibleSelected}
                      onChange={(event) => {
                        const eligibleIds = eligibleStudents.map(({ id }) => id);
                        setSelectedStudentIds((current) =>
                          event.target.checked
                            ? [...new Set([...current, ...eligibleIds])]
                            : current.filter((id) => !eligibleIds.includes(id)),
                        );
                      }}
                      className="size-4 accent-forest"
                    />
                    Select eligible students
                  </label>
                  <span>{eligibleStudents.length} eligible</span>
                </div>
              ) : null}
              <ul className="divide-y divide-line/70">
                {students.map((student) => {
                  const age = ageInYears(student.dateOfBirth);
                  const canPromote =
                    student.isActive &&
                    student.lifecycleStatus === "ACTIVE" &&
                    Boolean(student.placement);
                  return (
                    <li key={student.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="flex min-w-0 items-start gap-3">
                          <label className="grid size-8 shrink-0 place-items-center pt-0.5">
                            <input
                              type="checkbox"
                              aria-label={`Select ${student.fullName} for promotion`}
                              checked={selectedStudentIds.includes(student.id)}
                              disabled={!canPromote}
                              onChange={(event) =>
                                setSelectedStudentIds((current) =>
                                  event.target.checked
                                    ? [...current, student.id]
                                    : current.filter((id) => id !== student.id),
                                )
                              }
                              className="size-4 accent-forest"
                            />
                          </label>
                          <div className="min-w-0">
                            <Link
                              to={`/students/${student.id}`}
                              className="break-words font-semibold text-forest hover:underline"
                            >
                              {student.fullName}
                            </Link>
                            <p className="mt-0.5 text-xs font-medium text-deep">
                              {student.admissionNo || "No admission no."}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              {student.gender || "Gender not set"}
                              {student.dateOfBirth
                                ? ` · Born ${formatDate(student.dateOfBirth)}`
                                : ""}
                            </p>
                          </div>
                        </div>
                        <span
                          className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                            student.lifecycleStatus === "GRADUATED"
                              ? "bg-sky-50 text-sky-700"
                              : student.lifecycleStatus === "WITHDRAWN"
                                ? "bg-amber-50 text-amber-800"
                                : student.isSuspended
                                  ? "bg-error-soft text-error"
                                  : student.isActive
                                    ? "bg-emerald-50 text-emerald-700"
                                    : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {student.lifecycleStatus === "GRADUATED"
                            ? "Alumni"
                            : student.lifecycleStatus === "WITHDRAWN"
                              ? "Withdrawn"
                              : student.isSuspended
                                ? "Suspended"
                                : student.isActive
                                  ? "Active"
                                  : "Inactive"}
                        </span>
                      </div>

                      <dl className="grid grid-cols-1 gap-2.5 pl-11 text-xs min-[380px]:grid-cols-2">
                        <div>
                          <dt className="text-muted">Class / stream</dt>
                          <dd className="mt-0.5 font-medium text-deep">
                            {student.placement ? (
                              <>
                                {student.placement.className}
                                {student.placement.streamName
                                  ? ` · ${student.placement.streamName}`
                                  : ""}
                                <span className="block text-[11px] font-normal text-muted">
                                  {student.placement.academicYear}
                                </span>
                              </>
                            ) : (
                              <span className="font-normal text-muted">
                                {student.lifecycleStatus === "ACTIVE"
                                  ? "Not placed"
                                  : "No current enrollment"}
                              </span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Age</dt>
                          <dd className="mt-0.5 font-medium text-deep">
                            {age === null ? (
                              <span className="font-normal text-muted">Not set</span>
                            ) : (
                              formatAge(student.dateOfBirth)
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Branch</dt>
                          <dd className="mt-0.5 font-medium text-deep">
                            {student.branchName || (
                              <span className="font-normal text-muted">School-wide</span>
                            )}
                          </dd>
                        </div>
                        <div>
                          <dt className="text-muted">Guardians</dt>
                          <dd className="mt-0.5 font-medium text-deep">
                            {student.guardians?.length ? (
                              <>
                                {student.guardians[0].name}
                                {student.guardians.length > 1 ? (
                                  <span className="block text-[11px] font-normal text-muted">
                                    +{student.guardians.length - 1} more
                                  </span>
                                ) : null}
                              </>
                            ) : (
                              <span className="font-normal text-muted">
                                No guardian linked
                              </span>
                            )}
                          </dd>
                        </div>
                      </dl>

                      <div className="flex flex-wrap gap-2 pl-11 pt-1">
                        <button
                          type="button"
                          onClick={() => setEditTarget(student)}
                          className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                          Edit
                        </button>
                        {student.lifecycleStatus === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => setStatusTarget(student)}
                            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-xs font-semibold ${
                              student.isActive
                                ? "border-error/40 text-error hover:bg-error-soft"
                                : "border-line text-forest hover:bg-mint/30"
                            }`}
                          >
                            {student.isActive ? "Deactivate" : "Reactivate"}
                          </button>
                        ) : null}
                        {student.lifecycleStatus === "ACTIVE" ? (
                          <button
                            type="button"
                            onClick={() => setSuspensionTarget(student)}
                            className={`inline-flex min-h-11 flex-1 items-center justify-center rounded-xl border px-3 text-xs font-semibold ${
                              student.isSuspended
                                ? "border-line text-forest hover:bg-mint/30"
                                : "border-error/40 text-error hover:bg-error-soft"
                            }`}
                          >
                            {student.isSuspended ? "Lift suspension" : "Suspend"}
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[62rem] text-left text-sm">
                <thead className="border-b border-line bg-page/70 text-xs font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="w-10 px-4 py-3">
                      <input
                        type="checkbox"
                        aria-label="Select all eligible students on this page"
                        checked={allEligibleSelected}
                        disabled={!eligibleStudents.length}
                        onChange={(event) => {
                          const eligibleIds = eligibleStudents.map(({ id }) => id);
                          setSelectedStudentIds((current) =>
                            event.target.checked
                              ? [...new Set([...current, ...eligibleIds])]
                              : current.filter((id) => !eligibleIds.includes(id)),
                          );
                        }}
                        className="size-4 accent-forest"
                      />
                    </th>
                    <th className="px-5 py-3">Admission no</th>
                    <th className="px-3 py-3">Student</th>
                    <th className="px-3 py-3">Age</th>
                    <th className="px-3 py-3">Class / stream</th>
                    <th className="px-3 py-3">Branch</th>
                    <th className="px-3 py-3">Guardians</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {students.map((student) => {
                    const age = ageInYears(student.dateOfBirth);
                    return (
                      <tr key={student.id} className="transition hover:bg-page/50">
                        <td className="px-4 py-4">
                          <input
                            type="checkbox"
                            aria-label={`Select ${student.fullName} for promotion`}
                            checked={selectedStudentIds.includes(student.id)}
                            disabled={
                              !student.isActive ||
                              student.lifecycleStatus !== "ACTIVE" ||
                              !student.placement
                            }
                            onChange={(event) =>
                              setSelectedStudentIds((current) =>
                                event.target.checked
                                  ? [...current, student.id]
                                  : current.filter((id) => id !== student.id),
                              )
                            }
                            className="size-4 accent-forest"
                          />
                        </td>
                        <td className="px-5 py-4 font-semibold text-deep">
                          {student.admissionNo || "—"}
                        </td>
                        <td className="px-3 py-4">
                          <Link
                            to={`/students/${student.id}`}
                            className="font-semibold text-forest hover:underline"
                          >
                            {student.fullName}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted">
                            {student.gender || "Gender not set"}
                            {student.dateOfBirth
                              ? ` · Born ${formatDate(student.dateOfBirth)}`
                              : ""}
                          </p>
                        </td>
                        <td className="px-3 py-4 text-xs text-deep">
                          {age === null ? (
                            <span className="text-muted">Not set</span>
                          ) : (
                            <span className="font-semibold">
                              {formatAge(student.dateOfBirth)}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-4 text-xs text-deep">
                          {student.placement ? (
                            <>
                              <p className="font-semibold">
                                {student.placement.className}
                                {student.placement.streamName
                                  ? ` · ${student.placement.streamName}`
                                  : ""}
                              </p>
                              <p className="mt-0.5 text-muted">
                                {student.placement.academicYear}
                              </p>
                            </>
                          ) : (
                            <span className="text-muted">
                              {student.lifecycleStatus === "ACTIVE"
                                ? "Not placed"
                                : "No current enrollment"}
                            </span>
                          )}
                        </td>
                        <td className="px-3 py-4 text-xs text-deep">
                          {student.branchName || (
                            <span className="text-muted">School-wide</span>
                          )}
                        </td>
                        <td className="px-3 py-4 text-xs text-deep">
                          {student.guardians?.length ? (
                            <>
                              <p className="font-semibold">
                                {student.guardians[0].name}
                              </p>
                              {student.guardians.length > 1 ? (
                                <p className="mt-0.5 text-muted">
                                  +{student.guardians.length - 1} more
                                </p>
                              ) : null}
                            </>
                          ) : (
                            <span className="text-muted">No guardian linked</span>
                          )}
                        </td>
                        <td className="px-3 py-4">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-1 text-[10px] font-semibold ${
                              student.lifecycleStatus === "GRADUATED"
                                ? "bg-sky-50 text-sky-700"
                                : student.lifecycleStatus === "WITHDRAWN"
                                  ? "bg-amber-50 text-amber-800"
                                  : student.isSuspended
                                ? "bg-error-soft text-error"
                                : student.isActive
                                  ? "bg-emerald-50 text-emerald-700"
                                : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            {student.lifecycleStatus === "GRADUATED"
                              ? "Alumni"
                              : student.lifecycleStatus === "WITHDRAWN"
                                ? "Withdrawn"
                                : student.isSuspended
                              ? "Suspended"
                              : student.isActive
                                ? "Active"
                                : "Inactive"}
                          </span>
                        </td>
                        <td className="px-5 py-4">
                          <div className="flex justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => setEditTarget(student)}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-2.5 text-xs font-semibold text-forest hover:bg-mint/30"
                            >
                              <Pencil aria-hidden="true" className="size-3.5" />
                              Edit
                            </button>
                            {student.lifecycleStatus === "ACTIVE" ? <button
                              type="button"
                              onClick={() => setStatusTarget(student)}
                              className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 text-xs font-semibold ${
                                student.isActive
                                  ? "border-error/40 text-error hover:bg-error-soft"
                                  : "border-line text-forest hover:bg-mint/30"
                              }`}
                            >
                              {student.isActive ? "Deactivate" : "Reactivate"}
                            </button> : null}
                            {student.lifecycleStatus === "ACTIVE" ? <button
                              type="button"
                              onClick={() => setSuspensionTarget(student)}
                              className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 text-xs font-semibold ${
                                student.isSuspended
                                  ? "border-line text-forest hover:bg-mint/30"
                                  : "border-error/40 text-error hover:bg-error-soft"
                              }`}
                            >
                              {student.isSuspended ? "Lift suspension" : "Suspend"}
                            </button> : null}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </>
        )}

        {pagination?.pageCount > 1 ? (
          <div className="flex flex-col gap-3 border-t border-line px-4 py-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <span>
              Page {pagination.page} of {pagination.pageCount}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => {
                  setSelectedStudentIds([]);
                  setPage((current) => current - 1);
                }}
                className="min-h-11 flex-1 rounded-lg border border-line px-3.5 py-2 font-semibold text-deep disabled:opacity-40 sm:min-h-9 sm:flex-initial"
              >
                Previous
              </button>
              <button
                type="button"
                disabled={page >= pagination.pageCount}
                onClick={() => {
                  setSelectedStudentIds([]);
                  setPage((current) => current + 1);
                }}
                className="min-h-11 flex-1 rounded-lg border border-line px-3.5 py-2 font-semibold text-deep disabled:opacity-40 sm:min-h-9 sm:flex-initial"
              >
                Next
              </button>
            </div>
          </div>
        ) : null}
      </section>

      {isCreateOpen ? (
        <ModalShell
          eyebrow="Student register"
          title="Add a student"
          description="Creates the student record only — no sign-in account is added."
          onClose={() => {
            setIsCreateOpen(false);
            setGuardianSearch("");
          }}
        >
          <StudentForm
            mode="create"
            branches={branches}
            branchLocked={branchLocked}
            years={years}
            classes={classes}
            guardianLink={{
              items: guardians,
              isLoading: guardiansQuery.isFetching,
              search: guardianSearch,
              onSearchChange: setGuardianSearch,
            }}
            saving={createMutation.isPending}
            onCancel={() => {
              setIsCreateOpen(false);
              setGuardianSearch("");
            }}
            onSubmit={(body) => createMutation.mutate(body)}
          />
        </ModalShell>
      ) : null}

      {editTarget ? (
        <ModalShell
          eyebrow="Student register"
          title={`Edit ${editTarget.fullName}`}
          description="Admission number and class placement are managed on the student details page."
          onClose={() => setEditTarget(null)}
        >
          <StudentForm
            key={editTarget.id}
            mode="edit"
            initial={editTarget}
            branches={branches}
            branchLocked={branchLocked}
            years={years}
            classes={classes}
            saving={updateMutation.isPending}
            onCancel={() => setEditTarget(null)}
            onSubmit={(body) =>
              updateMutation.mutate({ studentId: editTarget.id, body })
            }
          />
        </ModalShell>
      ) : null}

      {isPromotionOpen ? (
        <ModalShell
          eyebrow="Student lifecycle"
          title="Promote students"
          description="Create the next academic-year enrollment for each selected student."
          onClose={() => setIsPromotionOpen(false)}
        >
          <BulkPromotionForm
            years={years}
            classes={classes}
            selectedCount={selectedEligibleIds.length}
            saving={bulkPromotionMutation.isPending}
            onSubmit={(placement) =>
              bulkPromotionMutation.mutate(placement)
            }
          />
        </ModalShell>
      ) : null}

      {statusTarget ? (
        <ConfirmationDialog
          title={
            statusTarget.isActive
              ? `Deactivate ${statusTarget.fullName}?`
              : `Reactivate ${statusTarget.fullName}?`
          }
          description={
            statusTarget.isActive
              ? "The student record will be marked inactive and hidden from default listings. Enrollment history and guardian links are kept."
              : "The student record will be active again and included in default listings."
          }
          confirmLabel={statusTarget.isActive ? "Deactivate" : "Reactivate"}
          isDestructive={statusTarget.isActive}
          isPending={statusMutation.isPending}
          onConfirm={() =>
            statusMutation.mutate({
              studentId: statusTarget.id,
              isActive: !statusTarget.isActive,
            })
          }
          onCancel={() => setStatusTarget(null)}
        />
      ) : null}
      {suspensionTarget ? (
        <StudentSuspensionDialog
          studentName={suspensionTarget.fullName}
          isSuspended={suspensionTarget.isSuspended}
          isPending={suspensionMutation.isPending}
          onConfirm={(reason) =>
            suspensionMutation.mutate({
              studentId: suspensionTarget.id,
              isSuspended: !suspensionTarget.isSuspended,
              ...(reason === undefined ? {} : { reason }),
            })
          }
          onCancel={() => setSuspensionTarget(null)}
        />
      ) : null}
    </PageContainer>
  );
}

export default StudentsPage;
