import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Baby, Pencil, Plus, Search } from "lucide-react";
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
  const [classFilter, setClassFilter] = useState("all");
  const [streamFilter, setStreamFilter] = useState("all");
  const [branchFilter, setBranchFilter] = useState("all");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [editTarget, setEditTarget] = useState(null);
  const [statusTarget, setStatusTarget] = useState(null);
  const [suspensionTarget, setSuspensionTarget] = useState(null);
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

  const studentsQuery = useQuery({
    queryKey: [
      "students",
      selectedSchoolId,
      search,
      page,
      statusFilter,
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
      <header className="relative overflow-hidden rounded-[2rem] bg-sidebar p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
              <Baby aria-hidden="true" className="size-4" />
              Student management
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Students
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/65">
              Every enrolled and manually added student, with class placement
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
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl bg-mint-strong px-4 text-sm font-bold text-forest transition hover:bg-white disabled:opacity-50"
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

      <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
        <div className="flex flex-col gap-4 border-b border-line p-4 sm:p-5">
          <div>
            <h2 className="font-semibold text-deep">Student register</h2>
            <p className="mt-1 text-xs text-muted">
              {pagination?.total || 0} student
              {pagination?.total === 1 ? "" : "s"}
            </p>
          </div>
          <div className="grid w-full gap-3 lg:grid-cols-[minmax(20rem,1fr)_auto] lg:items-center lg:gap-4">
            <div className="min-w-0">
              <InputField
                label="Search students"
                type="search"
                icon={Search}
                className="h-12"
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
              />
            </div>
            <div className="grid gap-3 sm:grid-cols-2 lg:flex lg:shrink-0 lg:items-center">
              <select
                aria-label="Status filter"
                className={`${inputClass} h-12 bg-surface py-0 lg:w-36`}
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                <option value="true">Active only</option>
                <option value="false">Inactive only</option>
              </select>
              <select
                aria-label="Class filter"
                className={`${inputClass} h-12 bg-surface py-0 lg:w-36`}
                value={classFilter}
                onChange={(event) => {
                  setClassFilter(event.target.value);
                  setStreamFilter("all");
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
                className={`${inputClass} h-12 bg-surface py-0 lg:w-36`}
                value={streamFilter}
                onChange={(event) => {
                  setStreamFilter(event.target.value);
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
                  className={`${inputClass} h-12 bg-surface py-0 lg:w-40`}
                  value={branchFilter}
                  onChange={(event) => {
                    setBranchFilter(event.target.value);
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
          <div className="overflow-x-auto">
            <table className="w-full min-w-[62rem] text-left text-sm">
              <thead className="border-b border-line bg-page/70 text-xs font-semibold uppercase tracking-wide text-muted">
                <tr>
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
                          <span className="text-muted">Not placed</span>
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
                            student.isSuspended
                              ? "bg-error-soft text-error"
                              : student.isActive
                                ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-600"
                          }`}
                        >
                          {student.isSuspended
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
                          <button
                            type="button"
                            onClick={() => setStatusTarget(student)}
                            className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 text-xs font-semibold ${
                              student.isActive
                                ? "border-error/40 text-error hover:bg-error-soft"
                                : "border-line text-forest hover:bg-mint/30"
                            }`}
                          >
                            {student.isActive ? "Deactivate" : "Reactivate"}
                          </button>
                          <button
                            type="button"
                            onClick={() => setSuspensionTarget(student)}
                            className={`inline-flex min-h-9 items-center rounded-lg border px-2.5 text-xs font-semibold ${
                              student.isSuspended
                                ? "border-line text-forest hover:bg-mint/30"
                                : "border-error/40 text-error hover:bg-error-soft"
                            }`}
                          >
                            {student.isSuspended ? "Lift suspension" : "Suspend"}
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}

        {pagination?.pageCount > 1 ? (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
            <span>
              Page {pagination.page} of {pagination.pageCount}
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
                disabled={page >= pagination.pageCount}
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
