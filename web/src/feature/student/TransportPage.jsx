import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  BusFront,
  Check,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Clock3,
  MapPin,
  Pencil,
  Plus,
  Route,
  Search,
  ShieldAlert,
  UsersRound,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  assignStudentTransport,
  getTransportResources,
  getStudent,
  listStudents,
  listTransportAssignments,
} from "../../lib/studentsApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { ModalShell } from "./StudentForm.jsx";

const pageSize = 10;

const shiftLabels = {
  MORNING: "Morning",
  AFTERNOON: "Afternoon",
  EVENING: "Evening",
};

const selectClass =
  "min-h-12 w-full appearance-none rounded-xl border border-line bg-white px-4 pr-10 text-sm text-deep outline-none transition hover:border-mint-strong focus:border-forest focus:ring-4 focus:ring-mint";

function SelectField({ label, value, options, onChange, disabled = false }) {
  return (
    <label className="relative block min-w-0">
      <span className="sr-only">{label}</span>
      <select
        aria-label={label}
        className={`${selectClass} ${disabled ? "cursor-not-allowed bg-page text-muted" : ""}`}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        disabled={disabled}
      >
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown
        aria-hidden="true"
        className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
      />
    </label>
  );
}

function TransportAssignmentForm({
  assignment,
  initialStudentId,
  schoolId,
  saving,
  onCancel,
  onSubmit,
}) {
  const [values, setValues] = useState(() => ({
    studentId: assignment?.studentId || initialStudentId || "",
    routeId: assignment?.routeId || "",
    pickupLocation: assignment?.pickupLocation || "",
    dropoffLocation: assignment?.dropoffLocation || "",
  }));
  const [studentSearch, setStudentSearch] = useState("");
  const choicesQuery = useQuery({
    queryKey: ["students", schoolId, "transport-choices", studentSearch],
    queryFn: ({ signal }) =>
      listStudents(
        {
          schoolId,
          search: studentSearch,
          isActive: "true",
          lifecycleStatus: "ACTIVE",
          page: 1,
          pageSize: 100,
        },
        { signal },
      ),
    enabled: !assignment,
  });
  const selectedStudentQuery = useQuery({
    queryKey: ["students", schoolId, "detail", values.studentId],
    queryFn: ({ signal }) => getStudent(values.studentId, schoolId, { signal }),
    enabled: Boolean(values.studentId) && !assignment,
  });
  const studentChoices = choicesQuery.data?.data?.items || [];
  const selectedStudent = selectedStudentQuery.data?.data;
  const resourcesQuery = useQuery({
    queryKey: ["students", schoolId, "transport-resources"],
    queryFn: ({ signal }) => getTransportResources(schoolId, { signal }),
  });
  const routes =
    resourcesQuery.data?.data?.routes?.filter(
      (route) =>
        route.isActive &&
        route.vehicleActive &&
        route.shiftActive &&
        (!route.driverId || route.driverActive),
    ) || [];
  const selectedRoute = routes.find((route) => route.id === values.routeId);
  const hasSelectedChoice = studentChoices.some(
    (student) => student.id === values.studentId,
  );
  const setField = (field) => (event) => {
    setValues((current) => ({ ...current, [field]: event.target.value }));
  };
  const canSubmit =
    values.studentId &&
    values.routeId &&
    values.pickupLocation.trim() &&
    values.dropoffLocation.trim();

  return (
    <form
      className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        if (canSubmit) {
          onSubmit({
            ...values,
            pickupLocation: values.pickupLocation.trim(),
            dropoffLocation: values.dropoffLocation.trim(),
          });
        }
      }}
    >
      {assignment ? (
        <div className="flex items-center gap-3 rounded-2xl bg-page p-4">
          <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint/50 text-forest">
            <UsersRound aria-hidden="true" className="size-5" />
          </span>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold text-deep">
              {assignment.studentName}
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {assignment.admissionNo || "No admission number"}
            </p>
          </div>
        </div>
      ) : (
        <>
          <InputField
            label="Search students"
            icon={Search}
            value={studentSearch}
            onChange={(event) => setStudentSearch(event.target.value)}
            autoComplete="off"
          />
          <label className="grid gap-1.5 text-xs font-semibold text-deep">
            Student
            <select
              className={selectClass}
              value={values.studentId}
              onChange={setField("studentId")}
              required
            >
              <option value="">
                {choicesQuery.isPending
                  ? "Loading students…"
                  : "Select student"}
              </option>
              {selectedStudent && !hasSelectedChoice ? (
                <option value={selectedStudent.id}>
                  {selectedStudent.fullName} ·{" "}
                  {selectedStudent.admissionNo || "No admission number"}
                </option>
              ) : null}
              {studentChoices
                .filter((student) => !student.isSuspended)
                .map((student) => (
                  <option key={student.id} value={student.id}>
                    {student.fullName} ·{" "}
                    {student.admissionNo || "No admission number"}
                  </option>
                ))}
            </select>
            {choicesQuery.isError ? (
              <span role="alert" className="text-xs font-medium text-error">
                Student options could not be loaded.
              </span>
            ) : null}
          </label>
        </>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="grid gap-1.5 text-xs font-semibold text-deep">
          Route
          <select
            className={selectClass}
            value={values.routeId}
            onChange={setField("routeId")}
            required
          >
            <option value="">
              {resourcesQuery.isPending ? "Loading routes…" : "Select route"}
            </option>
            {routes.map((route) => (
              <option key={route.id} value={route.id}>
                {route.name} · {route.shiftName} · {route.vehicleRegistration}
              </option>
            ))}
          </select>
        </label>
        {selectedRoute ? (
          <div className="flex min-h-12 items-center rounded-xl bg-page px-4 text-xs text-deep">
            <BusFront aria-hidden="true" className="mr-2 size-4 text-forest" />
            {selectedRoute.vehicleRegistration} · {selectedRoute.shiftName}
            {selectedRoute.driverName
              ? ` · ${selectedRoute.driverName}`
              : " · No driver assigned"}
          </div>
        ) : null}
        <InputField
          label="Pickup point"
          value={values.pickupLocation}
          onChange={setField("pickupLocation")}
          maxLength={150}
          required
        />
        <InputField
          label="Drop-off point"
          value={values.dropoffLocation}
          onChange={setField("dropoffLocation")}
          maxLength={150}
          required
        />
      </div>
      <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 w-full rounded-xl border border-line px-4 text-sm font-semibold text-deep transition hover:bg-page sm:min-h-10 sm:w-auto"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={!canSubmit || saving}
          className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50 sm:min-h-10 sm:w-auto"
        >
          {saving ? (
            "Saving…"
          ) : (
            <>
              <Check aria-hidden="true" className="size-4" />
              {assignment ? "Save changes" : "Assign transport"}
            </>
          )}
        </button>
      </div>
    </form>
  );
}

export function TransportPage() {
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const [searchParams] = useSearchParams();
  const initialStudentId = searchParams.get("studentId") || "";
  const [search, setSearch] = useState("");
  const [routeName, setRouteName] = useState("");
  const [shift, setShift] = useState("");
  const [page, setPage] = useState(1);
  const [assignmentToEdit, setAssignmentToEdit] = useState(null);
  const [isAssignOpen, setIsAssignOpen] = useState(() =>
    Boolean(initialStudentId),
  );
  const schoolId =
    actor?.role === "SUPER_ADMIN" && !actor.isImpersonated
      ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
      : actor?.schoolId || "";
  const assignmentsQuery = useQuery({
    queryKey: [
      "students",
      schoolId,
      "transport",
      { page, pageSize, search, routeName, shift },
    ],
    queryFn: ({ signal }) =>
      listTransportAssignments(
        { schoolId, page, pageSize, search, routeName, shift },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });
  const assignmentsData = assignmentsQuery.data?.data;
  const assignments = assignmentsData?.items || [];
  const routes = assignmentsData?.routes || [];
  const shifts = assignmentsData?.shifts || [];
  const summary = assignmentsData?.summary || {};
  const pageCount = assignmentsData?.pageCount || 1;
  const assignmentMutation = useMutation({
    mutationFn: (body) => assignStudentTransport(body, schoolId),
    onSuccess: async () => {
      setIsAssignOpen(false);
      setAssignmentToEdit(null);
      notifySuccess("Transport assignment saved.");
      await queryClient.invalidateQueries({
        queryKey: ["students", schoolId, "transport"],
      });
      await queryClient.invalidateQueries({ queryKey: ["students"] });
    },
    onError: notifyError,
  });

  const openNewAssignment = () => {
    setAssignmentToEdit(null);
    setIsAssignOpen(true);
  };
  const closeAssignment = () => {
    setIsAssignOpen(false);
    setAssignmentToEdit(null);
  };
  const changeFilter = (setter) => (value) => {
    setter(value);
    setPage(1);
  };
  const firstItem = assignmentsData?.total ? (page - 1) * pageSize + 1 : 0;
  const lastItem = Math.min(page * pageSize, assignmentsData?.total || 0);

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <p className="rounded-3xl border border-line bg-white px-5 py-14 text-center text-sm text-muted">
          Choose a school in the top navigation to manage transport.
        </p>
      </PageContainer>
    );
  }

  return (
    <PageContainer width="wide" className="space-y-5">
      <header className="flex flex-col gap-4 rounded-3xl border border-line/80 bg-gradient-to-br from-white via-white to-mint/20 p-5 shadow-sm sm:flex-row sm:items-center sm:justify-between sm:p-6">
        <div>
          <Link
            to="/students"
            className="mb-3 inline-flex items-center gap-1.5 text-xs font-semibold text-muted transition hover:text-forest"
          >
            <ArrowLeft aria-hidden="true" className="size-3.5" />
            Student register
          </Link>
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-forest text-on-forest shadow-sm">
              <BusFront aria-hidden="true" className="size-5" />
            </span>
            <div>
              <h1 className="text-2xl font-bold tracking-tight text-deep">
                Transport
              </h1>
              <p className="mt-0.5 text-sm text-muted">
                Manage student routes, pickup points, and assignments.
              </p>
            </div>
          </div>
        </div>
        <div className="flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
          <Link
            to="/transport/fleet"
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-white px-4 text-sm font-semibold text-forest transition hover:bg-mint/30 sm:w-auto"
          >
            <Pencil aria-hidden="true" className="size-4" />
            Manage fleet
          </Link>
          <button
            type="button"
            onClick={openNewAssignment}
            className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest shadow-sm transition hover:bg-forest-dark focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mint sm:w-auto"
          >
            <Plus aria-hidden="true" className="size-4" />
            Assign transport
          </button>
        </div>
      </header>

      <section
        aria-label="Transport summary"
        className="grid gap-3 min-[480px]:grid-cols-2 xl:grid-cols-4"
      >
        {[
          {
            label: "Assigned students",
            value: summary.assignments,
            detail: "Students with a transport plan",
            Icon: UsersRound,
            iconClass: "bg-mint text-forest",
          },
          {
            label: "Active students",
            value: summary.active,
            detail: "Currently eligible and attending",
            Icon: Check,
            iconClass: "bg-emerald-100 text-emerald-700",
          },
          {
            label: "Routes in use",
            value: summary.routes,
            detail: "Routes with student assignments",
            Icon: Route,
            iconClass: "bg-sky-100 text-sky-700",
          },
          {
            label: "Suspended students",
            value: summary.suspended,
            detail: "Assignments needing review",
            Icon: ShieldAlert,
            iconClass: "bg-amber-100 text-amber-800",
          },
        ].map(({ label, value, detail, Icon, iconClass }) => (
          <article
            key={label}
            className="flex min-w-0 items-center gap-3 rounded-2xl border border-line/80 bg-white p-4 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
          >
            <span
              className={`grid size-11 shrink-0 place-items-center rounded-xl ${iconClass}`}
            >
              <Icon aria-hidden="true" className="size-5" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-xs font-semibold text-muted">
                {label}
              </p>
              <p className="mt-0.5 text-2xl font-bold leading-tight text-deep">
                {assignmentsQuery.isPending ? "—" : (value ?? 0)}
              </p>
              <p className="mt-0.5 truncate text-[11px] text-muted">{detail}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="space-y-4 rounded-3xl border border-line/80 bg-white p-4 shadow-sm sm:p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-[minmax(16rem,1fr)_12rem_12rem]">
          <div className="sm:col-span-2 lg:col-span-1">
            <InputField
              label="Search students or route"
              icon={Search}
              value={search}
              onChange={(event) => changeFilter(setSearch)(event.target.value)}
              autoComplete="off"
            />
          </div>
          <SelectField
            label="Filter by route"
            value={routeName}
            onChange={changeFilter(setRouteName)}
            options={[
              { value: "", label: "All routes" },
              ...routes.map((route) => ({ value: route, label: route })),
            ]}
          />
          <SelectField
            label="Filter by shift"
            value={shift}
            onChange={changeFilter(setShift)}
            options={[
              { value: "", label: "All shifts" },
              ...shifts.map((shiftName) => ({
                value: shiftName,
                label: shiftLabels[shiftName] || shiftName,
              })),
            ]}
          />
        </div>

        {assignmentsQuery.isPending ? (
          <LoadingState label="Loading transport assignments…" />
        ) : assignmentsQuery.isError ? (
          <RetryState
            label="Transport assignments unavailable"
            onRetry={() => assignmentsQuery.refetch()}
          />
        ) : assignments.length ? (
          <>
            <ul className="divide-y divide-line/70 rounded-2xl border border-line/70 md:hidden">
              {assignments.map((assignment, index) => {
                const isActive = assignment.status === "ACTIVE";
                return (
                  <li key={assignment.id} className="space-y-3 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-[11px] font-semibold text-muted">
                          #{firstItem + index}
                        </p>
                        <Link
                          to={`/students/${assignment.studentId}`}
                          className="mt-0.5 block break-words font-semibold text-deep hover:text-forest hover:underline"
                        >
                          {assignment.studentName}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">
                          {assignment.admissionNo || "No admission number"}
                          {assignment.className
                            ? ` · ${assignment.className}${assignment.streamName ? ` ${assignment.streamName}` : ""}`
                            : ""}
                        </p>
                      </div>
                      <span
                        className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                          isActive
                            ? "bg-emerald-100 text-emerald-800"
                            : assignment.status === "SUSPENDED"
                              ? "bg-amber-100 text-amber-900"
                              : "bg-slate-100 text-slate-600"
                        }`}
                      >
                        <span
                          aria-hidden="true"
                          className={`size-1.5 rounded-full ${
                            isActive
                              ? "bg-emerald-600"
                              : assignment.status === "SUSPENDED"
                                ? "bg-amber-600"
                                : "bg-slate-400"
                          }`}
                        />
                        {isActive
                          ? "Active"
                          : assignment.status === "SUSPENDED"
                            ? "Suspended"
                            : "Inactive"}
                      </span>
                    </div>

                    <dl className="grid grid-cols-1 gap-2.5 text-xs min-[380px]:grid-cols-2">
                      <div>
                        <dt className="text-muted">Route / shift</dt>
                        <dd className="mt-0.5 font-semibold text-deep">
                          {assignment.routeName}
                          <span className="mt-0.5 flex items-center gap-1 font-normal text-muted">
                            <Clock3 aria-hidden="true" className="size-3.5" />
                            {shiftLabels[assignment.shift] || assignment.shift}
                          </span>
                        </dd>
                      </div>
                      <div>
                        <dt className="text-muted">Vehicle</dt>
                        <dd className="mt-0.5 font-medium text-deep">
                          {assignment.vehicleRegistration}
                        </dd>
                      </div>
                      <div className="min-[380px]:col-span-2">
                        <dt className="text-muted">Pickup &amp; drop-off</dt>
                        <dd className="mt-0.5 text-deep">
                          <span className="inline-flex items-center gap-1.5 font-medium">
                            <MapPin
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-forest"
                            />
                            {assignment.pickupLocation}
                          </span>
                          <span className="mt-0.5 block pl-5 text-muted">
                            Drop-off: {assignment.dropoffLocation}
                          </span>
                        </dd>
                      </div>
                    </dl>

                    <button
                      type="button"
                      onClick={() => {
                        setAssignmentToEdit(assignment);
                        setIsAssignOpen(true);
                      }}
                      className="inline-flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-forest transition hover:bg-mint/30"
                      aria-label={`Edit ${assignment.studentName} transport`}
                    >
                      <Pencil aria-hidden="true" className="size-3.5" />
                      Edit transport
                    </button>
                  </li>
                );
              })}
            </ul>

            <div className="hidden overflow-x-auto rounded-2xl border border-line/70 md:block">
              <table className="w-full min-w-[760px] border-collapse text-left">
                <thead className="bg-page/80">
                  <tr className="text-[11px] font-bold uppercase tracking-wide text-muted">
                    <th scope="col" className="px-4 py-3">
                      #
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Student
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Route / shift
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Pickup point
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Vehicle
                    </th>
                    <th scope="col" className="px-4 py-3">
                      Status
                    </th>
                    <th scope="col" className="px-4 py-3 text-right">
                      Actions
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {assignments.map((assignment, index) => {
                    const isActive = assignment.status === "ACTIVE";
                    return (
                      <tr
                        key={assignment.id}
                        className="text-sm transition hover:bg-mint/10"
                      >
                        <td className="px-4 py-3.5 text-xs text-muted">
                          {firstItem + index}
                        </td>
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/students/${assignment.studentId}`}
                            className="font-semibold text-deep hover:text-forest hover:underline"
                          >
                            {assignment.studentName}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted">
                            {assignment.admissionNo || "No admission number"}
                            {assignment.className
                              ? ` · ${assignment.className}${assignment.streamName ? ` ${assignment.streamName}` : ""}`
                              : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-semibold text-deep">
                            {assignment.routeName}
                          </p>
                          <p className="mt-0.5 inline-flex items-center gap-1 text-xs text-muted">
                            <Clock3 aria-hidden="true" className="size-3.5" />
                            {shiftLabels[assignment.shift] || assignment.shift}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span className="inline-flex items-center gap-1.5 text-sm text-deep">
                            <MapPin
                              aria-hidden="true"
                              className="size-3.5 shrink-0 text-forest"
                            />
                            {assignment.pickupLocation}
                          </span>
                          <p className="mt-0.5 pl-5 text-xs text-muted">
                            Drop-off: {assignment.dropoffLocation}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-sm text-deep">
                          {assignment.vehicleRegistration}
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-xs font-bold ${
                              isActive
                                ? "bg-emerald-100 text-emerald-800"
                                : assignment.status === "SUSPENDED"
                                  ? "bg-amber-100 text-amber-900"
                                  : "bg-slate-100 text-slate-600"
                            }`}
                          >
                            <span
                              aria-hidden="true"
                              className={`size-1.5 rounded-full ${
                                isActive
                                  ? "bg-emerald-600"
                                  : assignment.status === "SUSPENDED"
                                    ? "bg-amber-600"
                                    : "bg-slate-400"
                              }`}
                            />
                            {isActive
                              ? "Active"
                              : assignment.status === "SUSPENDED"
                                ? "Suspended"
                                : "Inactive"}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <button
                            type="button"
                            onClick={() => {
                              setAssignmentToEdit(assignment);
                              setIsAssignOpen(true);
                            }}
                            className="inline-flex min-h-9 items-center gap-1.5 rounded-lg border border-line px-2.5 text-xs font-semibold text-forest transition hover:bg-mint/30"
                            aria-label={`Edit ${assignment.studentName} transport`}
                          >
                            <Pencil aria-hidden="true" className="size-3.5" />
                            Edit
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            <div className="flex flex-col gap-3 text-xs text-muted sm:flex-row sm:items-center sm:justify-between">
              <p>
                Showing{" "}
                <span className="font-semibold text-deep">
                  {firstItem}–{lastItem}
                </span>{" "}
                of{" "}
                <span className="font-semibold text-deep">
                  {assignmentsData?.total || 0}
                </span>{" "}
                assignments
              </p>
              <nav
                aria-label="Transport pages"
                className="flex flex-wrap items-center gap-1.5"
              >
                <button
                  type="button"
                  aria-label="Previous page"
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  disabled={page <= 1}
                  className="grid size-11 place-items-center rounded-lg border border-line text-deep transition hover:bg-page disabled:cursor-not-allowed disabled:opacity-40 sm:size-9"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                </button>
                {Array.from({ length: Math.min(pageCount, 5) }, (_, index) => {
                  const startPage = Math.min(
                    Math.max(1, page - 2),
                    Math.max(1, pageCount - 4),
                  );
                  const pageNumber = startPage + index;
                  return (
                    <button
                      type="button"
                      key={pageNumber}
                      aria-current={pageNumber === page ? "page" : undefined}
                      onClick={() => setPage(pageNumber)}
                      className={`grid size-11 place-items-center rounded-lg text-xs font-bold transition sm:size-9 ${
                        pageNumber === page
                          ? "bg-forest text-on-forest"
                          : "border border-line text-deep hover:bg-page"
                      }`}
                    >
                      {pageNumber}
                    </button>
                  );
                })}
                <button
                  type="button"
                  aria-label="Next page"
                  onClick={() =>
                    setPage((current) => Math.min(pageCount, current + 1))
                  }
                  disabled={page >= pageCount}
                  className="grid size-11 place-items-center rounded-lg border border-line text-deep transition hover:bg-page disabled:cursor-not-allowed disabled:opacity-40 sm:size-9"
                >
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
                <span className="ml-1 hidden items-center gap-1 sm:inline-flex">
                  Page {page} of {pageCount}
                  <ArrowRight aria-hidden="true" className="size-3.5" />
                </span>
              </nav>
            </div>
          </>
        ) : (
          <div className="grid min-h-64 place-items-center rounded-2xl border border-dashed border-line bg-page/40 px-6 py-10 text-center">
            <div>
              <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-mint/50 text-forest">
                <BusFront aria-hidden="true" className="size-6" />
              </span>
              <h2 className="mt-3 text-base font-bold text-deep">
                {search || routeName || shift
                  ? "No matching assignments"
                  : "No transport assignments yet"}
              </h2>
              <p className="mt-1 max-w-sm text-sm text-muted">
                {search || routeName || shift
                  ? "Try changing the search or filters."
                  : "Assign a student to a route to start building your transport register."}
              </p>
              {!search && !routeName && !shift ? (
                <button
                  type="button"
                  onClick={openNewAssignment}
                  className="mt-4 inline-flex min-h-10 items-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark"
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Assign transport
                </button>
              ) : null}
            </div>
          </div>
        )}
      </section>

      {isAssignOpen ? (
        <ModalShell
          eyebrow="Transport register"
          title={
            assignmentToEdit ? "Edit transport assignment" : "Assign transport"
          }
          description="Add the route, shift, vehicle, and pickup details for this student."
          onClose={closeAssignment}
        >
          <TransportAssignmentForm
            key={assignmentToEdit?.id || initialStudentId || "new"}
            assignment={assignmentToEdit}
            initialStudentId={initialStudentId}
            schoolId={schoolId}
            saving={assignmentMutation.isPending}
            onCancel={closeAssignment}
            onSubmit={(body) => assignmentMutation.mutate(body)}
          />
        </ModalShell>
      ) : null}
    </PageContainer>
  );
}

export default TransportPage;
