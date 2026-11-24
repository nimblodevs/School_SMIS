import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRightLeft,
  Baby,
  BusFront,
  CalendarDays,
  Ellipsis,
  GraduationCap,
  LogOut,
  Pencil,
  PhoneCall,
  ShieldCheck,
  Trophy,
  UsersRound,
} from "lucide-react";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { academicsApi } from "../../lib/admissionsApi.js";
import { getStudentActivities } from "../../lib/cocurricularApi.js";
import { listSchoolBranches } from "../../lib/schoolApi.js";
import {
  getStudent,
  setStudentActive,
  setStudentLifecycle,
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
import {
  ageInYears,
  formatDate,
  formatDateTime,
  formatAge,
} from "../../utils/date.js";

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
  TRANSFERRED_OUT: "Transferred out",
  GRADUATED: "Graduated",
  WITHDRAWN: "Withdrawn",
  EXPELLED: "Expelled",
  SUSPENDED: "Suspended",
};

function DetailRow({ label, value }) {
  return (
    <div className="flex flex-col gap-1 border-b border-line/60 py-2.5 last:border-b-0 min-[380px]:flex-row min-[380px]:items-start min-[380px]:justify-between min-[380px]:gap-4">
      <dt className="shrink-0 text-xs font-semibold text-muted">{label}</dt>
      <dd className="min-w-0 break-words text-sm text-deep min-[380px]:text-right">
        {value || "—"}
      </dd>
    </div>
  );
}

function MoveToClassForm({ years, classes, currentPlacement, saving, onSubmitted }) {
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
      className="grid gap-3 rounded-2xl bg-page/70 p-4 sm:grid-cols-2 xl:grid-cols-4"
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
          className="min-h-11 w-full rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark disabled:opacity-50 sm:min-h-10"
        >
          {saving
            ? "Saving…"
            : currentPlacement?.academicYearId === academicYearId
              ? "Move to class"
              : currentPlacement
                ? "Promote student"
                : "Place student"}
        </button>
      </div>
    </form>
  );
}

function StudentLifecycleForm({ status, saving, onSubmitted }) {
  const [reason, setReason] = useState("");
  const isGraduation = status === "GRADUATED";
  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (reason.trim().length >= 3) onSubmitted(reason.trim());
      }}
    >
      <p className="text-sm leading-6 text-muted">
        {isGraduation
          ? "Mark this student as graduated. Their student record and academic history will remain available as alumni history."
          : "Withdraw this student from the school. Their student record and academic history will be retained."}
      </p>
      <label className="grid gap-1.5 text-xs font-semibold text-deep">
        Reason
        <textarea
          className={`${fieldInputClass} h-auto min-h-24 py-3`}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          minLength={3}
          maxLength={500}
          required
        />
      </label>
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={reason.trim().length < 3 || saving}
          className={`min-h-11 w-full rounded-xl px-4 text-sm font-bold transition disabled:opacity-50 sm:min-h-10 sm:w-auto ${
            isGraduation
              ? "bg-forest text-on-forest hover:bg-forest-dark"
              : "bg-error text-on-error hover:bg-error/90"
          }`}
        >
          {saving ? "Saving…" : isGraduation ? "Confirm graduation" : "Confirm withdrawal"}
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
  const [lifecycleTarget, setLifecycleTarget] = useState("");
  const [activeProfileSection, setActiveProfileSection] = useState("overview");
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
  const cocurricularQuery = useQuery({
    queryKey: ["cocurricular", "student-activities", selectedSchoolId, studentId],
    queryFn: ({ signal }) =>
      getStudentActivities(studentId, { schoolId: selectedSchoolId, signal }),
    enabled: Boolean(selectedSchoolId && studentId && student),
  });
  const cocurricularData = cocurricularQuery.data;
  const years = yearsQuery.data?.data?.items || [];
  const classes = classesQuery.data?.data?.items || [];
  const currentPlacement =
    (student?.placements || []).find(
      (placement) => placement.status === "ACTIVE",
    ) || null;
  const historyPlacements = (student?.placements || []).filter(
    (placement) => placement.status !== "ACTIVE",
  );
  const closeActionsMenu = (event) => {
    event.currentTarget.closest("details")?.removeAttribute("open");
  };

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
  const lifecycleMutation = useMutation({
    mutationFn: (reason) =>
      setStudentLifecycle(
        studentId,
        lifecycleTarget,
        reason,
        selectedSchoolId,
      ),
    onSuccess: async () => {
      setLifecycleTarget("");
      notifySuccess(
        lifecycleTarget === "GRADUATED"
          ? "Student marked as graduated. Alumni history is retained."
          : "Student withdrawn. Their history is retained.",
      );
      await invalidateStudent();
    },
    onError: notifyError,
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
      <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap sm:items-center sm:justify-between">
        <button
          type="button"
          onClick={() => navigate("/students")}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-3 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:min-h-10 sm:w-auto"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to students
        </button>
        {student ? (
          <div className="flex flex-wrap items-center gap-2 sm:justify-end">
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:min-h-10 sm:flex-initial"
            >
              <Pencil aria-hidden="true" className="size-4" />
              Edit details
            </button>
            {student.lifecycleStatus === "ACTIVE" &&
            student.isActive &&
            !student.isSuspended ? (
              <Link
                to={`/transport?studentId=${student.id}`}
                className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl bg-forest px-3.5 text-sm font-bold text-on-forest transition hover:bg-forest-dark sm:min-h-10 sm:flex-initial"
              >
                <BusFront aria-hidden="true" className="size-4" />
                Assign transport
              </Link>
            ) : null}
            <Link
              to={`/transitions?studentId=${student.id}`}
              className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:min-h-10 sm:flex-initial"
            >
              <ArrowRightLeft aria-hidden="true" className="size-4" />
              Manage transition
            </Link>
            <details className="relative">
              <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-xl border border-line bg-white px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:min-h-10">
                <Ellipsis aria-hidden="true" className="size-4" />
                More
              </summary>
              <div className="absolute right-0 z-30 mt-2 grid min-w-48 max-w-[calc(100vw-2rem)] gap-1 rounded-xl border border-line bg-white p-1.5 shadow-xl">
                {student.lifecycleStatus === "ACTIVE" ? (
                  <>
                    <button
                      type="button"
                      onClick={(event) => {
                        closeActionsMenu(event);
                        setStatusDialogOpen(true);
                      }}
                      className="min-h-11 rounded-lg px-3 py-2 text-left text-xs font-semibold text-deep hover:bg-page sm:min-h-9"
                    >
                      {student.isActive ? "Deactivate" : "Reactivate"}
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        closeActionsMenu(event);
                        setLifecycleTarget("WITHDRAWN");
                      }}
                      className="min-h-11 rounded-lg px-3 py-2 text-left text-xs font-semibold text-error hover:bg-error-soft sm:min-h-9"
                    >
                      <LogOut aria-hidden="true" className="mr-2 inline size-3.5" />
                      Withdraw student
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        closeActionsMenu(event);
                        setLifecycleTarget("GRADUATED");
                      }}
                      className="min-h-11 rounded-lg px-3 py-2 text-left text-xs font-semibold text-forest hover:bg-mint/30 sm:min-h-9"
                    >
                      <GraduationCap
                        aria-hidden="true"
                        className="mr-2 inline size-3.5"
                      />
                      Graduate student
                    </button>
                    <button
                      type="button"
                      onClick={(event) => {
                        closeActionsMenu(event);
                        setSuspensionDialogOpen(true);
                      }}
                      className="min-h-11 rounded-lg px-3 py-2 text-left text-xs font-semibold text-deep hover:bg-page sm:min-h-9"
                    >
                      {student.isSuspended ? "Lift suspension" : "Suspend"}
                    </button>
                  </>
                ) : (
                  <span className="px-3 py-2 text-xs text-muted">
                    No additional actions
                  </span>
                )}
              </div>
            </details>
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
          <header className="rounded-3xl border border-line/80 bg-gradient-to-r from-white via-white to-mint/20 p-4 shadow-sm sm:p-5">
            <div className="flex items-center gap-3.5">
              <div
                aria-hidden="true"
                className="grid size-14 shrink-0 place-items-center rounded-2xl bg-forest text-lg font-bold text-on-forest shadow-sm sm:size-16 sm:text-xl"
              >
                {student.fullName
                  .split(/\s+/)
                  .slice(0, 2)
                  .map((name) => name[0])
                  .join("")
                  .toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.14em] text-muted">
                  <Baby aria-hidden="true" className="size-3.5 text-forest" />
                  Student details
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-2">
                  <h1 className="break-words text-xl font-bold tracking-tight text-deep sm:text-2xl">
                    {student.fullName}
                  </h1>
                  <span
                    className={`inline-flex rounded-full px-2.5 py-1 text-[11px] font-bold ${
                      student.lifecycleStatus === "GRADUATED"
                        ? "bg-sky-100 text-sky-800"
                        : student.lifecycleStatus === "TRANSFERRED_OUT"
                          ? "bg-slate-200 text-slate-800"
                          : student.lifecycleStatus === "WITHDRAWN"
                            ? "bg-amber-100 text-amber-900"
                            : student.lifecycleStatus === "EXPELLED"
                              ? "bg-error-soft text-error"
                              : student.lifecycleStatus === "SUSPENDED" ||
                                  student.isSuspended
                                ? "bg-amber-100 text-amber-900"
                                : student.isActive
                                  ? "bg-emerald-100 text-emerald-800"
                                  : "bg-slate-200 text-slate-700"
                    }`}
                  >
                    {student.lifecycleStatus === "GRADUATED"
                      ? "Alumni"
                      : student.lifecycleStatus === "TRANSFERRED_OUT"
                        ? "Transferred Out"
                        : student.lifecycleStatus === "WITHDRAWN"
                          ? "Withdrawn"
                          : student.lifecycleStatus === "EXPELLED"
                            ? "Expelled"
                            : student.lifecycleStatus === "SUSPENDED" ||
                                student.isSuspended
                              ? "Suspended"
                              : student.isActive
                                ? "Active"
                                : "Inactive"}
                  </span>
                  {student.isRepeating ? (
                    <span className="inline-flex rounded-full bg-amber-100 px-2.5 py-1 text-[11px] font-bold text-amber-900">
                      Repeating
                    </span>
                  ) : null}
                </div>
                <p className="mt-1 break-words text-xs text-muted sm:text-sm">
                  {student.admissionNo || "No admission number"}
                  {currentPlacement
                    ? ` · ${currentPlacement.className}${currentPlacement.streamName ? ` ${currentPlacement.streamName}` : ""}`
                    : ""}
                  {student.branchName ? ` · ${student.branchName}` : ""}
                  {student.admissionDate
                    ? ` · Admitted ${formatDate(student.admissionDate)}`
                    : ""}
                </p>
              </div>
            </div>
            {student.isSuspended && student.suspensionReason ? (
              <p className="mt-3 rounded-xl border border-error/15 bg-error-soft/60 px-4 py-3 text-sm text-error">
                <span className="font-semibold">Suspension reason:</span>{" "}
                {student.suspensionReason}
              </p>
            ) : null}
          </header>

          <nav
            aria-label="Student details sections"
            className="-mx-1 flex gap-1 overflow-x-auto border-b border-line px-1"
          >
            {[
              ["overview", "Overview"],
              ["parent-guardian", "Parent/Guardian"],
              ["academic", "Academic"],
              ["cocurricular", "Co-curricular"],
              ["transport", "Transport"],
              ["fees", "Fees"],
              ["documents", "Documents"],
              ["activity", "Activity"],
            ].map(([sectionId, label]) => (
              <a
                key={sectionId}
                href={`#${sectionId}`}
                onClick={() => setActiveProfileSection(sectionId)}
                className={`inline-flex min-h-11 shrink-0 items-center border-b-2 px-3 py-2 text-xs font-semibold transition ${
                  activeProfileSection === sectionId
                    ? "border-forest text-forest"
                    : "border-transparent text-muted hover:text-deep"
                }`}
              >
                {label}
              </a>
            ))}
          </nav>

          <div id="overview" className="grid scroll-mt-24 gap-5 lg:grid-cols-3">
            <section className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm">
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
              <div
                id="academic"
                className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
              >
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
                {student.lifecycleStatus !== "ACTIVE" ? (
                  <p className="mt-4 rounded-xl bg-page px-4 py-3 text-xs text-muted">
                    This student has left the school. Placement history is read-only.
                  </p>
                ) : yearsQuery.isPending || classesQuery.isPending ? (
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
                      currentPlacement={currentPlacement}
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

              <div
                id="activity"
                className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-semibold text-deep">Lifecycle history</h2>
                  <Link
                    to={`/transitions?studentId=${student.id}`}
                    className="text-xs font-semibold text-forest hover:underline"
                  >
                    Manage transitions
                  </Link>
                </div>
                {student.statusHistory?.length ? (
                  <ol className="mt-3 space-y-2.5">
                    {student.statusHistory.map((change) => (
                      <li
                        key={change.id}
                        className="rounded-2xl border border-line/70 bg-page/40 px-4 py-3 text-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <p className="font-semibold text-deep">
                            {{
                              PROMOTION: "Promoted to next class",
                              REPETITION: "Repeated class level",
                              GRADUATION: "Graduated",
                              TRANSFER_OUT: "Transferred out",
                              TRANSFER_IN: "Transferred in",
                              SUSPENSION: "Suspended",
                              WITHDRAWAL: "Withdrawn",
                              EXPULSION: "Expelled",
                              REINSTATEMENT: "Reinstated",
                              RE_ADMISSION: "Re-admitted",
                              REVERSAL: "Status reversed",
                            }[change.type] || change.type}
                          </p>
                          <span className="text-muted tabular-nums">
                            {change.effectiveDate || formatDate(change.createdAt)}
                          </span>
                        </div>
                        <p className="mt-1 text-muted">
                          {change.fromStatus} → {change.toStatus}
                          {change.referenceNo ? ` · Ref: ${change.referenceNo}` : ""}
                        </p>
                        {change.reason ? (
                          <p className="mt-1 text-deep/90">Reason: {change.reason}</p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                ) : null}
                {student.lifecycleEvents?.length ? (
                  <ol className="mt-3 space-y-3">
                    {student.lifecycleEvents.map((event) => (
                      <li
                        key={event.id}
                        className="rounded-2xl border border-line/70 px-4 py-3 text-xs"
                      >
                        <p className="font-semibold text-deep">
                          {{
                            PROMOTION: "Promoted to a new academic year",
                            REPETITION: "Repeated class level",
                            PLACEMENT_ASSIGNED: "Initial class placement",
                            CLASS_TRANSFER: "Moved to another class or stream",
                            BRANCH_TRANSFER: "Transferred between school branches",
                            WITHDRAWN: "Withdrawn from school",
                            GRADUATED: "Graduated",
                            SUSPENDED: "Suspended",
                            REINSTATEMENT: "Reinstated",
                            TRANSFER_OUT: "Transferred out",
                            EXPULSION: "Expelled",
                            RE_ADMISSION: "Re-admitted",
                            REVERSAL: "Status reversed",
                          }[event.eventType] || event.eventType}
                        </p>
                        {event.fromBranchName || event.toBranchName ? (
                          <p className="mt-1 text-muted">
                            {event.fromBranchName} → {event.toBranchName}
                          </p>
                        ) : null}
                        {event.fromStreamId ||
                        event.toStreamId ||
                        event.toClassName ? (
                          <p className="mt-1 text-muted">
                            {event.fromClassName || event.fromStreamName
                              ? `${event.fromClassName || "—"} · ${event.fromStreamName || "—"} → `
                              : ""}
                            {event.toClassName || "—"} ·{" "}
                            {event.toStreamName || "—"}
                          </p>
                        ) : null}
                        {event.fromAcademicYear || event.toAcademicYear ? (
                          <p className="mt-1 text-muted">
                            {event.fromAcademicYear
                              ? `${event.fromAcademicYear} → `
                              : ""}
                            {event.toAcademicYear}
                          </p>
                        ) : null}
                        {event.reason ? (
                          <p className="mt-1 text-muted">Reason: {event.reason}</p>
                        ) : null}
                        <p className="mt-1 text-muted">
                        {formatDateTime(event.createdAt)}
                          {event.actorName ? ` · ${event.actorName}` : ""}
                        </p>
                      </li>
                    ))}
                  </ol>
                ) : !student.statusHistory?.length ? (
                  <p className="mt-3 text-xs text-muted">
                    No promotion, transfer, withdrawal, or graduation history recorded.
                  </p>
                ) : null}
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
              <div
                id="parent-guardian"
                className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
              >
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

              <div
                id="transport"
                className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
              >
                <h2 className="flex items-center gap-2 font-semibold text-deep">
                  <BusFront aria-hidden="true" className="size-4 text-forest" />
                  Transport
                </h2>
                <p className="mt-2 text-xs leading-relaxed text-muted">
                  View or update this student’s route, pickup point, and shift
                  in the transport register.
                </p>
                {student.lifecycleStatus === "ACTIVE" &&
                student.isActive &&
                !student.isSuspended ? (
                  <Link
                    to={`/transport?studentId=${student.id}`}
                    className="mt-3 inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-forest px-3 text-xs font-bold text-on-forest transition hover:bg-forest-dark sm:min-h-9"
                  >
                    <BusFront aria-hidden="true" className="size-3.5" />
                    Assign transport
                  </Link>
                ) : (
                  <p className="mt-3 text-xs text-muted">
                    Transport can only be assigned to active, non-suspended students.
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
                    className="mt-3 inline-flex min-h-11 items-center gap-1 rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30 sm:min-h-9"
                  >
                    Open account
                  </Link>
                ) : null}
              </div>
            </section>
          </div>

          <section
            id="cocurricular"
            className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
          >
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="flex items-center gap-2 font-semibold text-deep">
                  <Trophy aria-hidden="true" className="size-4 text-forest" />
                  {cocurricularData?.reportCardSection?.sectionTitle ||
                    "Co-curricular participation & achievements"}
                </h2>
                <p className="mt-1 text-xs text-muted">
                  Report card section pulled from club/sport memberships,
                  session attendance, and awards.
                </p>
              </div>
              <Link
                to="/cocurricular"
                className="inline-flex min-h-9 items-center rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30"
              >
                Open Co-curricular
              </Link>
            </div>

            {cocurricularQuery.isPending ? (
              <p className="mt-4 text-xs text-muted">
                Loading co-curricular records…
              </p>
            ) : cocurricularData ? (
              <div className="mt-4 grid gap-4 md:grid-cols-2">
                <div className="rounded-2xl border border-line/70 bg-page/60 p-4">
                  <div className="flex items-baseline justify-between gap-2">
                    <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                      Memberships
                    </h3>
                    <span className="text-xs font-semibold tabular-nums text-forest">
                      Attendance:{" "}
                      {cocurricularData.reportCardSection?.attendanceRate ?? 0}% (
                      {cocurricularData.reportCardSection?.sessionsAttended || 0}
                      /
                      {cocurricularData.reportCardSection?.sessionsRecorded || 0})
                    </span>
                  </div>
                  {cocurricularData.memberships?.length ? (
                    <ul className="mt-3 space-y-2 text-xs">
                      {cocurricularData.memberships.map((m) => (
                        <li
                          key={m.id}
                          className="flex items-center justify-between gap-2"
                        >
                          <span className="font-semibold text-deep">
                            {m.activityName} · {m.role}
                          </span>
                          <span className="text-muted">
                            {m.termName} ({m.status})
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-xs text-muted">
                      Not enrolled in any clubs or sports yet.
                    </p>
                  )}
                </div>

                <div className="rounded-2xl border border-line/70 bg-page/60 p-4">
                  <h3 className="text-xs font-bold uppercase tracking-wide text-muted">
                    Report card achievements
                  </h3>
                  {cocurricularData.achievements?.length ? (
                    <ul className="mt-3 space-y-2 text-xs">
                      {cocurricularData.achievements.map((ach) => (
                        <li
                          key={ach.id}
                          className="flex items-baseline justify-between gap-2"
                        >
                          <div>
                            <p className="font-semibold text-deep">
                              {ach.title}
                            </p>
                            <p className="text-muted">
                              {[ach.activityName, ach.level, ach.position]
                                .filter(Boolean)
                                .join(" · ")}
                            </p>
                          </div>
                          <span className="shrink-0 tabular-nums text-muted">
                            {formatDate(ach.date)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="mt-3 text-xs text-muted">
                      No co-curricular achievements recorded yet.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <p className="mt-4 text-xs text-muted">
                Co-curricular participation records are not available yet.
              </p>
            )}
          </section>

          <div className="grid gap-4 md:grid-cols-2">
            <section
              id="fees"
              className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
            >
              <h2 className="font-semibold text-deep">Fees</h2>
              <p className="mt-2 text-sm text-muted">
                Fee account details are not available in this student profile yet.
              </p>
            </section>
            <section
              id="documents"
              className="scroll-mt-24 rounded-3xl border border-line/80 bg-white p-5 shadow-sm"
            >
              <h2 className="font-semibold text-deep">Documents</h2>
              <p className="mt-2 text-sm text-muted">
                Student documents will appear here when document management is enabled.
              </p>
            </section>
          </div>

          {isEditOpen ? (
            <ModalShell
              eyebrow="Student register"
              title={`Edit ${student.fullName}`}
              description="Branch changes are recorded as internal transfers. Academic placement is managed below."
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

          {lifecycleTarget ? (
            <ModalShell
              eyebrow="Student lifecycle"
              title={lifecycleTarget === "GRADUATED" ? "Graduate student" : "Withdraw student"}
              description="This lifecycle change is recorded and cannot be undone from this page."
              onClose={() => setLifecycleTarget("")}
            >
              <StudentLifecycleForm
                status={lifecycleTarget}
                saving={lifecycleMutation.isPending}
                onSubmitted={(reason) => lifecycleMutation.mutate(reason)}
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
