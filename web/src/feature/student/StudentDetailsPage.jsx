import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  Baby,
  CalendarDays,
  GraduationCap,
  Pencil,
  PhoneCall,
  ShieldCheck,
  UsersRound,
} from "lucide-react";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { academicsApi } from "../../lib/admissionsApi.js";
import { listSchoolBranches } from "../../lib/schoolApi.js";
import {
  getStudent,
  setStudentActive,
  setStudentPlacement,
  setStudentSuspension,
  updateStudent,
} from "../../lib/studentsApi.js";
import { useAuth } from "../../lib/useAuth.js";
import {
  ModalShell,
  StudentForm,
} from "./StudentForm.jsx";
import { StudentSuspensionDialog } from "./StudentSuspensionDialog.jsx";
import { inputClass as fieldInputClass } from "./studentFormStyles.js";
import { ageInYears, formatDate, formatAge } from "../../utils/date.js";

const relationLabels = {
  MOTHER: "Mother",
  FATHER: "Father",
  GUARDIAN: "Guardian",
};
const bloodGroupLabels = {
  A_POSITIVE: "A+",
  A_NEGATIVE: "A-",
  B_POSITIVE: "B+",
  B_NEGATIVE: "B-",
  AB_POSITIVE: "AB+",
  AB_NEGATIVE: "AB-",
  O_POSITIVE: "O+",
  O_NEGATIVE: "O-",
};
const enrollmentStatusLabels = {
  ACTIVE: "Current",
  COMPLETED: "Completed",
  TRANSFERRED: "Moved / transferred",
  GRADUATED: "Graduated",
  WITHDRAWN: "Withdrawn",
};

function DetailRow({ label, value }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-line/60 py-2.5 last:border-b-0">
      <dt className="text-xs font-semibold text-muted">{label}</dt>
      <dd className="text-right text-sm text-deep">{value || "—"}</dd>
    </div>
  );
}

function MoveToClassForm({ years, classes, saving, onSubmitted }) {
  const [academicYearId, setAcademicYearId] = useState("");
  const [classLevelId, setClassLevelId] = useState("");
  const [streamId, setStreamId] = useState("");
  const streams = useMemo(
    () => classes.find((level) => level.id === classLevelId)?.streams || [],
    [classes, classLevelId],
  );
  const canSubmit = Boolean(academicYearId && streamId);

  const submit = (event) => {
    event.preventDefault();
    if (!canSubmit) return;
    onSubmitted({ academicYearId, streamId });
  };

  return (
    <form
      onSubmit={submit}
      className="grid gap-3 rounded-2xl bg-page/70 p-4 sm:grid-cols-4"
    >
      <label className="grid gap-1.5 text-xs font-semibold text-deep">
        Academic year
        <select
          className={fieldInputClass}
          value={academicYearId}
          onChange={(event) => setAcademicYearId(event.target.value)}
        >
          <option value="">Select year</option>
          {years.map((year) => (
            <option key={year.id} value={year.id}>
              {year.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-deep">
        Class
        <select
          className={fieldInputClass}
          value={classLevelId}
          onChange={(event) => {
            setClassLevelId(event.target.value);
            setStreamId("");
          }}
        >
          <option value="">Select class</option>
          {classes.map((level) => (
            <option key={level.id} value={level.id}>
              {level.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1.5 text-xs font-semibold text-deep">
        Stream
        <select
          className={fieldInputClass}
          value={streamId}
          onChange={(event) => setStreamId(event.target.value)}
          disabled={!classLevelId}
        >
          <option value="">Select stream</option>
          {streams.map((stream) => (
            <option key={stream.id} value={stream.id}>
              {stream.name}
            </option>
          ))}
        </select>
      </label>
      <div className="flex items-end">
        <button
          type="submit"
          disabled={!canSubmit || saving}
          className="min-h-10 w-full rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-deep disabled:opacity-50"
        >
          {saving ? "Moving…" : "Move to class"}
        </button>
      </div>
    </form>
  );
}

export function StudentDetailsPage() {
  const { studentId } = useParams();
  const navigate = useNavigate();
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
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [statusDialogOpen, setStatusDialogOpen] = useState(false);
  const [suspensionDialogOpen, setSuspensionDialogOpen] = useState(false);
  const selectedSchoolId = isPlatformAdmin ? schoolId : actor?.schoolId;

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () =>
      setSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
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

  const detailsQuery = useQuery({
    queryKey: ["students", selectedSchoolId, "detail", studentId],
    queryFn: ({ signal }) => getStudent(studentId, selectedSchoolId, { signal }),
    enabled: Boolean(selectedSchoolId && studentId),
  });
  const student = detailsQuery.data?.data;
  const studentAge = student ? ageInYears(student.dateOfBirth) : null;
  const branchesQuery = useQuery({
    queryKey: ["schools", selectedSchoolId, "branches"],
    queryFn: () => listSchoolBranches(selectedSchoolId),
    enabled: Boolean(selectedSchoolId && isEditOpen),
  });
  const yearsQuery = useQuery({
    queryKey: ["tenant", selectedSchoolId, "admission-years"],
    queryFn: () => academicsApi.listYears(selectedSchoolId),
    enabled: Boolean(selectedSchoolId && studentId),
  });
  const classesQuery = useQuery({
    queryKey: ["tenant", selectedSchoolId, "admission-classes"],
    queryFn: () => academicsApi.listClasses(selectedSchoolId),
    enabled: Boolean(selectedSchoolId && studentId),
  });
  const years = yearsQuery.data?.data?.items || [];
  const classes = classesQuery.data?.data?.items || [];
  const currentPlacement =
    (student?.placements || []).find(
      (placement) => placement.status === "ACTIVE",
    ) || null;
  const historyPlacements = (student?.placements || []).filter(
    (placement) => placement.status !== "ACTIVE",
  );

  const invalidateStudent = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["students"] }),
      queryClient.invalidateQueries({
        queryKey: ["students", selectedSchoolId, "detail", studentId],
      }),
    ]);
  };
  const updateMutation = useMutation({
    mutationFn: (body) => updateStudent(studentId, body, selectedSchoolId),
    onSuccess: async () => {
      setIsEditOpen(false);
      notifySuccess("Student details updated.");
      await invalidateStudent();
    },
    onError: notifyError,
  });
  const placementMutation = useMutation({
    mutationFn: (body) => setStudentPlacement(studentId, body, selectedSchoolId),
    onSuccess: async () => {
      notifySuccess("Class placement updated.", {
        description: "The previous enrollment is now part of the history.",
      });
      await invalidateStudent();
    },
    onError: notifyError,
  });
  const statusMutation = useMutation({
    mutationFn: (isActive) =>
      setStudentActive(studentId, isActive, selectedSchoolId),
    onSuccess: async (_result, isActive) => {
      setStatusDialogOpen(false);
      notifySuccess(
        isActive
          ? "Student record reactivated."
          : "Student record deactivated.",
      );
      await invalidateStudent();
    },
    onError: (error) => {
      setStatusDialogOpen(false);
      notifyError(error);
    },
  });
  const suspensionMutation = useMutation({
    mutationFn: ({ isSuspended, reason }) =>
      setStudentSuspension(studentId, isSuspended, reason, selectedSchoolId),
    onSuccess: async (_result, { isSuspended }) => {
      setSuspensionDialogOpen(false);
      notifySuccess(
        isSuspended
          ? "Student suspended. Linked parent accounts are blocked from access."
          : "Student suspension lifted.",
      );
      await invalidateStudent();
    },
    onError: (error) => {
      setSuspensionDialogOpen(false);
      notifyError(error);
    },
  });

  if (!selectedSchoolId) {
    return (
      <PageContainer width="wide">
        <p className="rounded-3xl border border-line bg-white px-5 py-14 text-center text-sm text-muted">
          Choose a school in the top navigation to view this student.
        </p>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="wide" className="space-y-6">
      <div className="flex items-center justify-between gap-4">
        <button
          type="button"
          onClick={() => navigate("/students")}
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-forest transition hover:bg-mint/30"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to students
        </button>
        {student ? (
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30"
            >
              <Pencil aria-hidden="true" className="size-4" />
              Edit details
            </button>
            <button
              type="button"
              onClick={() => setStatusDialogOpen(true)}
              className={`inline-flex min-h-10 items-center rounded-xl border px-3.5 text-sm font-semibold transition ${
                student.isActive
                  ? "border-error/40 bg-white text-error hover:bg-error-soft"
                  : "border-line bg-white text-forest hover:bg-mint/30"
              }`}
            >
              {student.isActive ? "Deactivate" : "Reactivate"}
            </button>
            <button
              type="button"
              onClick={() => setSuspensionDialogOpen(true)}
              className={`inline-flex min-h-10 items-center rounded-xl border px-3.5 text-sm font-semibold transition ${
                student.isSuspended
                  ? "border-line bg-white text-forest hover:bg-mint/30"
                  : "border-error/40 bg-white text-error hover:bg-error-soft"
              }`}
            >
              {student.isSuspended ? "Lift suspension" : "Suspend"}
            </button>
          </div>
        ) : null}
      </div>

      {detailsQuery.isPending ? (
        <LoadingState label="Loading student details…" />
      ) : detailsQuery.isError ? (
        <RetryState
          label="Student details unavailable"
          onRetry={() => detailsQuery.refetch()}
        />
      ) : student ? (
        <>
          <header className="relative overflow-hidden rounded-[2rem] bg-sidebar p-6 text-white shadow-xl sm:p-8">
            <div
              aria-hidden="true"
              className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
            />
            <div className="relative flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
                  <Baby aria-hidden="true" className="size-4" />
                  Student profile
                </p>
                <h1 className="mt-2 text-3xl font-semibold tracking-tight">
                  {student.fullName}
                </h1>
                <p className="mt-2 text-sm text-white/70">
                  {student.admissionNo || "No admission number"}
                  {student.branchName ? ` · ${student.branchName}` : ""}
                  {student.admissionDate
                    ? ` · Admitted ${formatDate(student.admissionDate)}`
                    : ""}
                </p>
              </div>
              <span
                className={`inline-flex w-fit rounded-full px-3 py-1.5 text-xs font-bold ${
                  student.isSuspended
                    ? "bg-error-soft text-error"
                    : student.isActive
                      ? "bg-emerald-100 text-emerald-800"
                      : "bg-slate-200 text-slate-700"
                }`}
              >
                {student.isSuspended
                  ? "Suspended"
                  : student.isActive
                    ? "Active"
                    : "Inactive"}
              </span>
            </div>
            {student.isSuspended && student.suspensionReason ? (
              <p className="relative mt-4 rounded-xl border border-white/15 bg-white/10 px-4 py-3 text-sm text-white/90">
                <span className="font-semibold">Suspension reason:</span>{" "}
                {student.suspensionReason}
              </p>
            ) : null}
          </header>

          <div className="grid gap-5 lg:grid-cols-3">
            <section className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
              <h2 className="flex items-center gap-2 font-semibold text-deep">
                <ShieldCheck aria-hidden="true" className="size-4 text-forest" />
                Personal details
              </h2>
              <dl className="mt-3">
                <DetailRow label="Full name" value={student.fullName} />
                <DetailRow
                  label="Gender"
                  value={
                    student.gender
                      ? student.gender.charAt(0) +
                        student.gender.slice(1).toLowerCase()
                      : null
                  }
                />
                <DetailRow
                  label="Date of birth"
                  value={formatDate(student.dateOfBirth)}
                />
                <DetailRow
                  label="Age"
                  value={
                    studentAge === null ? null : formatAge(student.dateOfBirth)
                  }
                />
                <DetailRow
                  label="Blood group"
                  value={bloodGroupLabels[student.bloodGroup]}
                />
                <DetailRow label="Admission no" value={student.admissionNo} />
                <DetailRow
                  label="Admission date"
                  value={formatDate(student.admissionDate)}
                />
                <DetailRow
                  label="National ID"
                  value={student.nationalIdNumber}
                />
                <DetailRow
                  label="Passport no"
                  value={student.passportNumber}
                />
                <DetailRow
                  label="Birth certificate"
                  value={student.birthCertificateNumber}
                />
                <DetailRow label="Branch" value={student.branchName} />
                <DetailRow
                  label="Login account"
                  value={student.userId ? "Linked" : "No account (record only)"}
                />
              </dl>
            </section>

            <section className="space-y-5">
              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-semibold text-deep">
                  <GraduationCap
                    aria-hidden="true"
                    className="size-4 text-forest"
                  />
                  Academic placement
                </h2>
                {currentPlacement ? (
                  <div className="mt-3 rounded-2xl bg-mint/40 p-4">
                    <p className="text-sm font-bold text-forest">
                      {currentPlacement.className}
                      {currentPlacement.streamName
                        ? ` · ${currentPlacement.streamName}`
                        : ""}
                    </p>
                    <p className="mt-1 flex items-center gap-1.5 text-xs text-deep/80">
                      <CalendarDays aria-hidden="true" className="size-3.5" />
                      {currentPlacement.academicYear}
                    </p>
                  </div>
                ) : (
                  <p className="mt-3 rounded-2xl border border-dashed border-line px-4 py-6 text-center text-xs text-muted">
                    This student is not placed in a class yet.
                  </p>
                )}
                {yearsQuery.isPending || classesQuery.isPending ? (
                  <p className="mt-4 text-xs text-muted">
                    Loading placement options…
                  </p>
                ) : years.length && classes.length ? (
                  <div className="mt-4">
                    <p className="mb-2 text-xs font-semibold text-deep">
                      {currentPlacement ? "Move to another class" : "Place in a class"}
                    </p>
                    <MoveToClassForm
                      years={years}
                      classes={classes}
                      saving={placementMutation.isPending}
                      onSubmitted={(body) => placementMutation.mutate(body)}
                    />
                  </div>
                ) : (
                  <p className="mt-4 text-xs text-muted">
                    Add academic years and classes first to place this student.
                  </p>
                )}
              </div>

              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-deep">Placement history</h2>
                {historyPlacements.length ? (
                  <ol className="mt-3 space-y-3">
                    {historyPlacements.map((placement) => (
                      <li
                        key={placement.enrollmentId}
                        className="flex items-start justify-between gap-3 rounded-2xl border border-line/70 px-4 py-3 text-xs"
                      >
                        <div>
                          <p className="font-semibold text-deep">
                            {placement.className}
                            {placement.streamName
                              ? ` · ${placement.streamName}`
                              : ""}
                          </p>
                          <p className="mt-0.5 text-muted">
                            {placement.academicYear}
                            {placement.enrolledAt
                              ? ` · since ${String(placement.enrolledAt).slice(0, 10)}`
                              : ""}
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-slate-100 px-2 py-1 font-semibold text-slate-600">
                          {enrollmentStatusLabels[placement.status] ||
                            placement.status}
                        </span>
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-xs text-muted">
                    No previous class placements recorded.
                  </p>
                )}
              </div>
            </section>

            <section className="space-y-5">
              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="flex items-center gap-2 font-semibold text-deep">
                  <UsersRound aria-hidden="true" className="size-4 text-forest" />
                  Guardians
                </h2>
                {student.guardians?.length ? (
                  <ul className="mt-3 space-y-3">
                    {student.guardians.map((guardian) => (
                      <li
                        key={guardian.id}
                        className="rounded-2xl border border-line/70 px-4 py-3"
                      >
                        <div className="flex items-center justify-between gap-3">
                          <p className="text-sm font-semibold text-deep">
                            {guardian.name}
                          </p>
                          <div className="flex shrink-0 items-center gap-1.5">
                            {guardian.isPrimaryContact ? (
                              <span className="rounded-full bg-mint/50 px-2 py-0.5 text-[10px] font-bold text-forest">
                                Primary
                              </span>
                            ) : null}
                            <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-semibold text-muted">
                              {relationLabels[guardian.relation] ||
                                guardian.relation ||
                                "Guardian"}
                            </span>
                          </div>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-xs text-muted">
                          <PhoneCall
                            aria-hidden="true"
                            className="size-3.5 text-forest"
                          />
                          {guardian.phone || "No phone on record"}
                        </p>
                        {guardian.email ? (
                          <p className="mt-0.5 truncate text-xs text-muted">
                            {guardian.email}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="mt-3 text-xs text-muted">
                    No guardians are linked to this student yet.
                  </p>
                )}
              </div>

              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-deep">Admission origin</h2>
                {student.application ? (
                  <div className="mt-3 rounded-2xl bg-page/70 px-4 py-3 text-xs">
                    <p className="font-semibold text-deep">
                      {student.application.applicationNo}
                    </p>
                    <p className="mt-1 text-muted">
                      {student.application.status} ·{" "}
                      {student.application.academicYear}
                    </p>
                    <Link
                      to="/admissions"
                      className="mt-2 inline-block font-semibold text-forest hover:underline"
                    >
                      View in admissions
                    </Link>
                  </div>
                ) : (
                  <p className="mt-3 text-xs text-muted">
                    This student was added directly and has no linked
                    admission application.
                  </p>
                )}
              </div>

              <div className="rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
                <h2 className="font-semibold text-deep">Account access</h2>
                <p className="mt-3 text-xs leading-relaxed text-muted">
                  {student.userId
                    ? "This student record is linked to a login account. Manage the account from the users directory."
                    : "Student records created here are register entries only. To give this student a login account, create one from the users directory and link it to this record."}
                </p>
                {student.userId ? (
                  <Link
                    to={`/users/${student.userId}`}
                    className="mt-3 inline-flex min-h-9 items-center gap-1 rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30"
                  >
                    Open account
                  </Link>
                ) : null}
              </div>
            </section>
          </div>

          {isEditOpen ? (
            <ModalShell
              eyebrow="Student register"
              title={`Edit ${student.fullName}`}
              description="Admission number and class placement are updated from this page's placement form."
              onClose={() => setIsEditOpen(false)}
            >
              <StudentForm
                key={student.id}
                mode="edit"
                initial={student}
                branches={branchesQuery.data || []}
                branchLocked={branchLocked}
                years={years}
                classes={classes}
                saving={updateMutation.isPending}
                onCancel={() => setIsEditOpen(false)}
                onSubmit={(body) => updateMutation.mutate(body)}
              />
            </ModalShell>
          ) : null}

          {statusDialogOpen ? (
            <ConfirmationDialog
              title={
                student.isActive
                  ? `Deactivate ${student.fullName}?`
                  : `Reactivate ${student.fullName}?`
              }
              description={
                student.isActive
                  ? "The student record will be marked inactive and hidden from default listings. Enrollment history and guardian links are kept."
                  : "The student record will be active again and included in default listings."
              }
              confirmLabel={student.isActive ? "Deactivate" : "Reactivate"}
              isDestructive={student.isActive}
              isPending={statusMutation.isPending}
              onConfirm={() => statusMutation.mutate(!student.isActive)}
              onCancel={() => setStatusDialogOpen(false)}
            />
          ) : null}
          {suspensionDialogOpen ? (
            <StudentSuspensionDialog
              studentName={student.fullName}
              isSuspended={student.isSuspended}
              isPending={suspensionMutation.isPending}
              onConfirm={(reason) =>
                suspensionMutation.mutate({
                  isSuspended: !student.isSuspended,
                  ...(reason === undefined ? {} : { reason }),
                })
              }
              onCancel={() => setSuspensionDialogOpen(false)}
            />
          ) : null}
        </>
      ) : null}
    </PageContainer>
  );
}

export default StudentDetailsPage;
