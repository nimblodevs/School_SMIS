import { Fragment, useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  GraduationCap,
  Info,
  Pencil,
  Plus,
  School,
  Sparkles,
  Trash2,
} from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { useAuth } from "../../lib/useAuth.js";
import { getSchool } from "../../lib/schoolApi.js";
import { academicsApi } from "../../lib/admissionsApi.js";
import {
  notifyError,
  notifySuccess,
} from "../../lib/notifications.js";

const inputClass =
  "w-full rounded-xl border border-line bg-surface px-3.5 py-3 text-sm text-deep outline-none transition focus:border-forest focus:ring-4 focus:ring-mint/40";
const curriculums = [
  { value: "KCSE", label: "KCSE" },
  { value: "CBC", label: "CBC" },
  { value: "CAMBRIDGE", label: "Cambridge" },
  { value: "IB", label: "International Baccalaureate" },
];

function TextField({ label, name, defaultValue = "", required = false }) {
  return (
    <InputField
      label={label}
      name={name}
      defaultValue={defaultValue}
      required={required}
    />
  );
}

function AcademicYearForm({ initialValue, pending, onCancel, onSubmit }) {
  const currentYear = new Date().getFullYear();
  const currentYearStart = `${currentYear}-01-01`;
  const nextYearEnd = `${currentYear + 1}-12-31`;

  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit({
      name: values.name.trim(),
      startDate: values.startDate,
      endDate: values.endDate,
      isCurrent: values.isCurrent === "on",
    });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <TextField label="Academic year name" name="name" required defaultValue={initialValue?.name || ""} />
      <label className="flex min-h-14 items-center gap-3 rounded-xl border border-line bg-surface px-4 py-3 text-sm font-medium text-deep transition-colors hover:border-forest/40">
        <input
          type="checkbox"
          name="isCurrent"
          defaultChecked={Boolean(initialValue?.isCurrent)}
          className="size-4 shrink-0 rounded accent-forest focus-visible:ring-2 focus-visible:ring-forest focus-visible:ring-offset-2"
        />
        <span>Set as current academic year</span>
      </label>
      <div className="flex items-end gap-2">
        <div className="min-w-0 flex-1">
          <DatePicker
            label="Start date"
            name="startDate"
            required
            defaultValue={initialValue?.startDate || ""}
            minDate={initialValue ? undefined : currentYearStart}
            maxDate={
              initialValue?.endDate ||
              (initialValue ? undefined : nextYearEnd)
            }
          />
        </div>
        {!initialValue ? (
          <span className="group relative mb-1">
            <button
              type="button"
              aria-label="Start date requirement"
              aria-describedby="academic-year-start-date-tooltip"
              className="grid size-11 place-items-center rounded-xl border border-line text-muted transition hover:border-forest hover:text-forest focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-mint sm:size-10"
            >
              <Info aria-hidden="true" className="size-4" />
            </button>
            <span
              id="academic-year-start-date-tooltip"
              role="tooltip"
              className="pointer-events-none absolute bottom-full right-0 z-20 mb-2 w-[min(15rem,calc(100vw-3rem))] rounded-xl bg-deep px-3 py-2 text-xs leading-5 text-white opacity-0 shadow-lg transition-opacity group-hover:opacity-100 group-focus-within:opacity-100"
            >
              For planning, the start date may fall in the current or next
              calendar year ({currentYear} or {currentYear + 1}).
            </span>
          </span>
        ) : null}
      </div>
      <DatePicker
        label="End date"
        name="endDate"
        required
        defaultValue={initialValue?.endDate || ""}
        minDate={initialValue?.startDate || undefined}
      />
      <div className="flex flex-col-reverse justify-end gap-2 sm:col-span-2 sm:flex-row">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : initialValue ? "Save changes" : "Add year"}
        </Button>
      </div>
    </form>
  );
}

function ClassForm({ initialValue, pending, onCancel, onSubmit }) {
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit({ name: values.name.trim(), curriculum: values.curriculum });
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
      <TextField label="Class or level name" name="name" required defaultValue={initialValue?.name || ""} />
      <label className="relative block">
        <select
          id="class-curriculum"
          className={`${inputClass} h-[54px] appearance-none pt-5 pb-3`}
          name="curriculum"
          defaultValue={initialValue?.curriculum || "CBC"}
          aria-label="Curriculum"
        >
          {curriculums.map((curriculum) => (
            <option key={curriculum.value} value={curriculum.value}>
              {curriculum.label}
            </option>
          ))}
        </select>
        <span className="pointer-events-none absolute top-0 left-3.5 -translate-y-1/2 bg-surface px-1 text-xs font-semibold text-muted">
          Curriculum
        </span>
      </label>
      <div className="flex flex-col-reverse justify-end gap-2 sm:col-span-2 sm:flex-row">
        {onCancel ? (
          <Button type="button" variant="outline" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : initialValue ? "Save changes" : "Add class"}
        </Button>
      </div>
    </form>
  );
}

function StreamForm({ classLevelId, initialValue, pending, onCancel, onSubmit }) {
  function submit(event) {
    event.preventDefault();
    const values = Object.fromEntries(new FormData(event.currentTarget));
    onSubmit({
      name: values.name.trim(),
      ...(initialValue ? {} : { classLevelId }),
    });
  }

  return (
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 rounded-xl border border-line bg-soft p-3">
      <div className="w-full min-w-0 sm:min-w-48 sm:flex-1">
        <TextField
          label="Stream name"
          name="name"
          required
          defaultValue={initialValue?.name || ""}
        />
      </div>
      <div className="flex w-full flex-col-reverse gap-2 sm:w-auto sm:flex-row">
        {onCancel ? (
          <Button type="button" variant="outline" size="sm" className="min-h-11 w-full sm:min-h-9 sm:w-auto" onClick={onCancel}>
            Cancel
          </Button>
        ) : null}
        <Button type="submit" size="sm" className="min-h-11 w-full sm:min-h-9 sm:w-auto" disabled={pending}>
          {pending ? "Saving…" : initialValue ? "Save" : "Add stream"}
        </Button>
      </div>
    </form>
  );
}

export function AcademicsPage({ section = "years" }) {
  const isYearsPage = section === "years";
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const canManage =
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));
  const [supportSchoolId, setSupportSchoolId] = useState(
    () => window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
  );
  const [editingYear, setEditingYear] = useState(null);
  const [deleteYearTarget, setDeleteYearTarget] = useState(null);
  const [isYearFormOpen, setIsYearFormOpen] = useState(false);
  const [editingClass, setEditingClass] = useState(null);
  const [isClassFormOpen, setIsClassFormOpen] = useState(false);
  const [editingStream, setEditingStream] = useState(null);
  const [deleteStructureTarget, setDeleteStructureTarget] = useState(null);
  const [yearFormVersion, setYearFormVersion] = useState(0);
  const [classFormVersion, setClassFormVersion] = useState(0);
  const [addingStreamTo, setAddingStreamTo] = useState("");
  const schoolId = isPlatformAdmin ? supportSchoolId : user?.schoolId || "";
  const schoolNameQuery = useQuery({
    queryKey: ["schools", "detail", schoolId],
    queryFn: () => getSchool(schoolId),
    enabled: isPlatformAdmin && Boolean(schoolId),
  });
  const schoolName = isPlatformAdmin
    ? schoolNameQuery.data?.schoolName || schoolNameQuery.data?.name
    : user?.school?.schoolName || user?.school?.name;

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () => {
      setSupportSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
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

  const yearsQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-years"],
    queryFn: () => academicsApi.listYears(schoolId),
    enabled: Boolean(schoolId) && isYearsPage,
  });
  const classesQuery = useQuery({
    queryKey: ["tenant", schoolId, "admission-classes"],
    queryFn: () => academicsApi.listClasses(schoolId),
    enabled: Boolean(schoolId) && !isYearsPage,
  });

  async function invalidateAcademicData() {
    await Promise.all([
      queryClient.invalidateQueries({
        queryKey: ["tenant", schoolId, "admission-years"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["tenant", schoolId, "admission-classes"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["tenant", schoolId, "admission-applications"],
      }),
      queryClient.invalidateQueries({
        queryKey: ["tenant", schoolId, "admission-application-documents"],
      }),
    ]);
  }

  const saveYear = useMutation({
    mutationFn: ({ id, body }) =>
      id
        ? academicsApi.updateYear(id, body, schoolId)
        : academicsApi.createYear(body, schoolId),
    onSuccess: async (_result, { id }) => {
      await invalidateAcademicData();
      setEditingYear(null);
      setIsYearFormOpen(false);
      setYearFormVersion((version) => version + 1);
      notifySuccess(
        id ? "Academic year updated." : "Academic year created.",
        { description: "The academic year list is up to date." },
      );
    },
    onError: (error) =>
      notifyError(error, {
        description: "The academic year was not saved. Review the details and try again.",
      }),
  });
  const deleteYear = useMutation({
    mutationFn: (yearId) => academicsApi.deleteYear(yearId, schoolId),
    onSuccess: async (_result, yearId) => {
      await invalidateAcademicData();
      setDeleteYearTarget(null);
      if (editingYear?.id === yearId) {
        setEditingYear(null);
        setIsYearFormOpen(false);
      }
      notifySuccess("Academic year deleted.", {
        description: "The academic year register is up to date.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description:
          "The academic year could not be deleted. It may still be in use.",
      }),
  });
  const saveClass = useMutation({
    mutationFn: ({ id, body }) =>
      id
        ? academicsApi.updateClass(id, body, schoolId)
        : academicsApi.createClass(body, schoolId),
    onSuccess: async (_result, { id }) => {
      await invalidateAcademicData();
      setEditingClass(null);
      setIsClassFormOpen(false);
      setClassFormVersion((version) => version + 1);
      notifySuccess(id ? "Class level updated." : "Class level created.", {
        description: "The learning structure is up to date.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description: "The class level was not saved. Check the name and curriculum, then try again.",
      }),
  });
  const deleteClass = useMutation({
    mutationFn: (classLevelId) =>
      academicsApi.deleteClass(classLevelId, schoolId),
    onSuccess: async (_result, classLevelId) => {
      await invalidateAcademicData();
      setDeleteStructureTarget(null);
      if (editingClass?.id === classLevelId) {
        setEditingClass(null);
        setIsClassFormOpen(false);
      }
      notifySuccess("Class deleted.", {
        description: "The class register is up to date.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description:
          "The class could not be deleted. It may still have streams or records attached.",
      }),
  });
  const saveStream = useMutation({
    mutationFn: ({ id, body }) =>
      id
        ? academicsApi.updateStream(id, body, schoolId)
        : academicsApi.createStream(body, schoolId),
    onSuccess: async (_result, { id }) => {
      await invalidateAcademicData();
      setEditingStream(null);
      setAddingStreamTo("");
      notifySuccess(id ? "Class stream updated." : "Class stream created.", {
        description: "The class stream list is up to date.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description: "The class stream was not saved. Check its name and try again.",
      }),
  });
  const deleteStream = useMutation({
    mutationFn: (streamId) =>
      academicsApi.deleteStream(streamId, schoolId),
    onSuccess: async (_result, streamId) => {
      await invalidateAcademicData();
      setDeleteStructureTarget(null);
      if (editingStream?.id === streamId) setEditingStream(null);
      notifySuccess("Stream deleted.", {
        description: "The class stream list is up to date.",
      });
    },
    onError: (error) =>
      notifyError(error, {
        description:
          "The stream could not be deleted. It may still be used by enrollments or applications.",
      }),
  });

  const years = yearsQuery.data?.data?.items || [];
  const sortedYears = [...years].sort(
    (first, second) => Number(Boolean(second.isCurrent)) - Number(Boolean(first.isCurrent)),
  );
  const classes = classesQuery.data?.data?.items || [];

  if (!canManage) return <Navigate to="/admissions" replace />;
  if (!schoolId) {
    return (
      <p role="status" className="rounded-2xl border border-line bg-surface p-5 text-sm text-muted shadow-sm">
        Select a school in the top navigation to manage academic setup.
      </p>
    );
  }

  return (
    <PageContainer width="wide" className="space-y-5 pb-8">
      <header className="relative isolate overflow-hidden rounded-[1.5rem] bg-sidebar px-5 py-4 text-white shadow-[0_18px_45px_-34px_rgba(13,47,34,0.6)] sm:px-7 sm:py-5">
        <div aria-hidden="true" className="pointer-events-none absolute -right-16 -top-28 size-80 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute right-12 top-8 size-40 rounded-full bg-forest/25 blur-3xl" />
        <div className="relative flex flex-wrap items-start justify-between gap-6">
          <div className="flex items-start gap-3">
            <span className="grid size-12 shrink-0 place-items-center rounded-2xl border border-white/15 bg-white/10 text-mint-strong shadow-inner">
              <GraduationCap className="size-5" />
            </span>
            <div>
              <p className="mb-2 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-mint-strong">
                <Sparkles className="size-3" /> {schoolName || "Admissions workspace"}
              </p>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                {isYearsPage ? "Academic years" : "Classes and streams"}
              </h1>
              <p className="mt-1.5 max-w-2xl text-sm leading-5 text-white/75">
                {isYearsPage
                  ? "Plan enrollment years and choose the current academic year."
                  : "Set up class levels, curricula, and their placement streams."}
              </p>
            </div>
          </div>
          <nav aria-label="Admissions setup pages" className="relative flex w-full flex-col gap-2 sm:w-auto sm:flex-row sm:flex-wrap">
            <Link
              to={isYearsPage ? "/admissions/classes" : "/admissions/academic-years"}
              className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:border-white/35 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-strong sm:min-h-10"
            >
              {isYearsPage ? "Classes and streams" : "Academic years"}
            </Link>
            <Link to="/admissions" className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-white/20 bg-white/10 px-3.5 py-2 text-sm font-semibold text-white transition-colors hover:border-white/35 hover:bg-white/15 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-mint-strong sm:min-h-10">
              <ArrowLeft className="size-4" /> Student applications
            </Link>
          </nav>
        </div>
      </header>

      <section
        aria-label={isYearsPage ? "Academic year summary" : "Class summary"}
        className={`grid gap-3 sm:grid-cols-2 ${
          isYearsPage ? "xl:grid-cols-2" : "xl:grid-cols-4"
        }`}
      >
        {(isYearsPage
          ? [
              {
                label: "Academic years",
                value: years.length,
                detail: "Configured enrollment periods",
                icon: CalendarDays,
              },
              {
                label: "Current year",
                value: years.find((year) => year.isCurrent)?.name || "—",
                detail: "Selected for enrollment",
                icon: GraduationCap,
              },
            ]
          : [
              {
                label: "Class levels",
                value: classes.length,
                detail: "Configured learning levels",
                icon: School,
              },
              {
                label: "Streams",
                value: classes.reduce(
                  (sum, classLevel) => sum + (classLevel.streams?.length || 0),
                  0,
                ),
                detail: "Placement groups across classes",
                icon: BookOpen,
              },
              {
                  label: "Academic years",
                  value: years.length,
                  detail: "Configured enrollment periods",
                  icon: CalendarDays,
              },
              {
                  label: "Current year",
                  value: years.find((year) => year.isCurrent)?.name || "—",
                  detail: "Selected for enrollment",
                  icon: GraduationCap,
              },
            ]
        ).map(({ label, value, detail, icon: Icon }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)]"
          >
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-forest">
              <Icon aria-hidden="true" className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-muted">{label}</p>
              <p className="mt-0.5 truncate text-xl font-semibold tracking-tight text-deep">
                {yearsQuery.isPending || classesQuery.isPending ? "—" : value}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-muted">{detail}</p>
            </div>
          </article>
        ))}
      </section>

      {isYearsPage ? (
      <section className="space-y-5 rounded-[1.75rem] border border-line bg-surface p-4 shadow-[0_18px_48px_-38px_rgba(13,47,34,0.48)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
          <div className="flex items-center gap-3">
          <span className="grid size-11 place-items-center rounded-2xl bg-mint text-forest">
            <CalendarDays className="size-4" />
          </span>
          <div>
            <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.14em] text-forest">Year planning</p>
            <h2 className="text-lg font-bold tracking-tight text-deep">Academic years</h2>
            <p className="mt-1 text-sm text-muted">Create enrollment years and choose one current year.</p>
          </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-line bg-page px-3 py-1.5 text-xs font-semibold text-muted">{years.length} total</span>
            {!isYearFormOpen ? (
              <Button
                onClick={() => {
                  setEditingYear(null);
                  setIsYearFormOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add year
              </Button>
            ) : null}
          </div>
        </div>
        {isYearFormOpen ? (
        <div className="rounded-2xl border border-line bg-soft p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl bg-mint text-forest">
              <Plus className="size-4" />
            </span>
            <h3 className="text-sm font-bold text-deep">
              {editingYear ? "Update academic year" : "Add an academic year"}
            </h3>
          </div>
          <AcademicYearForm
            key={editingYear?.id || `new-academic-year-${yearFormVersion}`}
            initialValue={editingYear}
            pending={saveYear.isPending}
            onCancel={() => {
              setEditingYear(null);
              setIsYearFormOpen(false);
            }}
            onSubmit={(body) =>
              saveYear.mutate({ id: editingYear?.id, body })
            }
          />
        </div>
        ) : null}
        {yearsQuery.isPending ? (
          <p role="status" className="rounded-2xl border border-line bg-page/60 px-5 py-8 text-center text-sm text-muted">
            Loading academic years…
          </p>
        ) : years.length ? (
          <div className="overflow-hidden rounded-2xl border border-line">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line bg-page/70 px-4 py-4 sm:px-5">
              <div>
                <h3 className="text-sm font-bold text-deep">Academic year register</h3>
                <p className="mt-0.5 text-xs text-muted">
                  Manage enrollment periods for {schoolName || "your school"}.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <span className="rounded-full border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-muted">
                  {years.length} {years.length === 1 ? "year" : "years"}
                </span>
                <span className="rounded-full bg-success/10 px-3 py-1.5 text-xs font-semibold text-success">
                  {years.filter((year) => year.isCurrent).length} current
                </span>
              </div>
            </div>
            <table className="w-full border-collapse text-left">
              <thead className="hidden bg-page/40 text-[10px] font-bold uppercase tracking-[0.12em] text-muted lg:table-header-group">
                <tr>
                  <th scope="col" className="px-5 py-3 font-bold">Academic year</th>
                  <th scope="col" className="px-4 py-3 font-bold">School</th>
                  <th scope="col" className="px-4 py-3 font-bold">Start date</th>
                  <th scope="col" className="px-4 py-3 font-bold">End date</th>
                  <th scope="col" className="px-5 py-3 text-right font-bold">Status and actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
              {sortedYears.map((year) => (
                <tr
                  key={year.id}
                  className={`grid gap-4 border-l-2 p-4 transition-colors hover:bg-page/50 sm:p-5 lg:table-row ${
                    year.isCurrent ? "border-l-success bg-success/[0.035]" : "border-l-transparent"
                  }`}
                >
                  <td className="block lg:table-cell lg:px-5 lg:py-4">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                      Academic year
                    </p>
                    <div className="flex min-w-0 items-center gap-3">
                      <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${
                        year.isCurrent ? "bg-success/10 text-success" : "bg-mint text-forest"
                      }`}>
                        <CalendarDays className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <h4 className="truncate font-bold text-deep">{year.name}</h4>
                        <p className="mt-0.5 text-xs text-muted">Academic session</p>
                      </div>
                    </div>
                  </td>
                  <td className="block min-w-0 lg:table-cell lg:px-4 lg:py-4">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                      School
                    </p>
                    <p className="truncate text-sm font-medium text-deep">{schoolName || "School"}</p>
                  </td>
                  <td className="block lg:table-cell lg:px-4 lg:py-4">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                      Start date
                    </p>
                    <p className="text-sm font-medium text-deep">{year.startDate}</p>
                  </td>
                  <td className="block lg:table-cell lg:px-4 lg:py-4">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                      End date
                    </p>
                    <p className="text-sm font-medium text-deep">{year.endDate}</p>
                  </td>
                  <td className="block lg:table-cell lg:px-5 lg:py-4">
                    <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                      Status and actions
                    </p>
                    <div className="flex flex-wrap items-center justify-between gap-2 lg:justify-end">
                      <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold ${
                        year.isCurrent ? "bg-success/10 text-success" : "bg-page text-muted"
                      }`}>
                        <span className={`size-1.5 rounded-full ${
                          year.isCurrent ? "bg-success" : "bg-muted/50"
                        }`} />
                        {year.isCurrent ? "Current" : "Not current"}
                      </span>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Edit academic year ${year.name}`}
                        onClick={() => {
                          setEditingYear(year);
                          setIsYearFormOpen(true);
                        }}
                      >
                        <Pencil aria-hidden="true" className="size-3.5" />
                        Edit
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        aria-label={`Delete academic year ${year.name}`}
                        className="border-error/40 text-error hover:bg-error-soft lg:px-2"
                        onClick={() => setDeleteYearTarget(year)}
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        Delete
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line bg-page/60 px-5 py-10 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface text-forest shadow-sm">
              <CalendarDays className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-deep">No academic years yet</p>
            <p className="mt-1 text-sm text-muted">Add an academic year above to start planning enrollment.</p>
          </div>
        )}
      </section>
      ) : (
      <section className="space-y-5 rounded-[1.75rem] border border-line bg-surface p-4 shadow-[0_18px_48px_-38px_rgba(13,47,34,0.48)] sm:p-6">
        <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line pb-5">
          <div className="flex items-center gap-3">
            <span className="grid size-11 place-items-center rounded-2xl bg-mint text-forest">
              <School className="size-4" />
            </span>
            <div>
              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-forest">Learning structure</p>
              <h2 className="text-lg font-bold tracking-tight text-deep">Classes and streams</h2>
              <p className="mt-1 text-sm text-muted">Set up class levels and their placement groups.</p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="rounded-full border border-line bg-page px-3 py-1.5 text-xs font-semibold text-muted">{classes.length} classes</span>
            {!isClassFormOpen ? (
              <Button
                onClick={() => {
                  setEditingClass(null);
                  setIsClassFormOpen(true);
                }}
              >
                <Plus className="size-4" />
                Add class
              </Button>
            ) : null}
          </div>
        </div>
        {isClassFormOpen ? (
        <div className="rounded-2xl border border-line bg-soft p-4 sm:p-5">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid size-8 place-items-center rounded-xl bg-mint text-forest">
              <Plus className="size-4" />
            </span>
            <h3 className="text-sm font-bold text-deep">
              {editingClass ? "Update class level" : "Add a class level"}
            </h3>
          </div>
          <ClassForm
            key={editingClass?.id || `new-class-level-${classFormVersion}`}
            initialValue={editingClass}
            pending={saveClass.isPending}
            onCancel={() => {
              setEditingClass(null);
              setIsClassFormOpen(false);
            }}
            onSubmit={(body) => saveClass.mutate({ id: editingClass?.id, body })}
          />
        </div>
        ) : null}
        {classesQuery.isPending ? (
          <p role="status" className="py-3 text-sm text-muted">Loading class levels…</p>
        ) : classes.length ? (
          <div className="overflow-hidden rounded-2xl border border-line">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-page/70 px-4 py-3 sm:px-5">
              <div>
                <h3 className="text-sm font-bold text-deep">Class register</h3>
                <p className="mt-0.5 text-xs text-muted">
                  Manage levels, curricula, and student placement streams.
                </p>
              </div>
              <span className="rounded-full bg-surface px-2.5 py-1 text-[11px] font-semibold text-muted ring-1 ring-line">
                {classes.reduce(
                  (sum, classLevel) => sum + (classLevel.streams?.length || 0),
                  0,
                )}{" "}
                streams
              </span>
            </div>
            <table className="w-full border-collapse text-left">
              <thead className="hidden bg-page/40 text-[10px] font-bold uppercase tracking-[0.12em] text-muted lg:table-header-group">
                <tr>
                  <th scope="col" className="px-5 py-3 font-bold">Class level</th>
                  <th scope="col" className="px-4 py-3 font-bold">Curriculum</th>
                  <th scope="col" className="px-4 py-3 font-bold">Streams</th>
                  <th scope="col" className="w-[285px] px-5 py-3 text-right font-bold">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
              {classes.map((classLevel) => (
                <Fragment key={classLevel.id}>
                  <tr
                    className="grid gap-4 p-4 transition-colors hover:bg-page/50 sm:p-5 lg:table-row"
                  >
                    <td className="block lg:table-cell lg:px-5 lg:py-4">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                        Class level
                      </p>
                      <div className="flex min-w-0 items-center gap-3">
                        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-forest">
                          <BookOpen className="size-4" />
                        </span>
                        <div className="min-w-0">
                          <h4 className="truncate font-bold text-deep">{classLevel.name}</h4>
                          <p className="mt-0.5 text-xs text-muted">
                            {classLevel.streams?.length || 0} placement{" "}
                            {classLevel.streams?.length === 1 ? "stream" : "streams"}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="block lg:table-cell lg:px-4 lg:py-4">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                        Curriculum
                      </p>
                      <span className="inline-flex items-center rounded-full bg-mint px-3 py-1.5 text-xs font-bold text-forest">
                        {curriculums.find(({ value }) => value === classLevel.curriculum)?.label || classLevel.curriculum}
                      </span>
                    </td>
                    <td className="block lg:table-cell lg:px-4 lg:py-4">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                        Streams
                      </p>
                      {classLevel.streams?.length ? (
                        <ul className="flex flex-wrap gap-2">
                          {classLevel.streams.map((stream) => (
                            <li key={stream.id}>
                              {editingStream?.id === stream.id ? (
                                <StreamForm
                                  classLevelId={classLevel.id}
                                  initialValue={editingStream}
                                  pending={saveStream.isPending}
                                  onCancel={() => setEditingStream(null)}
                                  onSubmit={(body) =>
                                    saveStream.mutate({ id: stream.id, body })
                                  }
                                />
                              ) : (
                                <span className="inline-flex min-h-11 items-center overflow-hidden rounded-lg border border-line bg-surface sm:min-h-8">
                                  <button
                                    type="button"
                                    aria-label={`Edit stream name ${stream.name}`}
                                    onClick={() => setEditingStream(stream)}
                                    className="px-3 py-2 text-left text-xs font-semibold text-deep transition-colors hover:bg-mint/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest sm:px-2.5 sm:py-1"
                                  >
                                    {stream.name}
                                  </button>
                                  <button
                                    type="button"
                                    aria-label={`Delete stream ${stream.name}`}
                                    title={`Delete stream ${stream.name}`}
                                    onClick={() =>
                                      setDeleteStructureTarget({
                                        type: "stream",
                                        item: stream,
                                        className: classLevel.name,
                                      })
                                    }
                                    className="grid min-h-11 min-w-11 place-items-center border-l border-line px-2 text-muted transition-colors hover:bg-error-soft hover:text-error focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-error sm:min-h-8 sm:min-w-8"
                                  >
                                    <Trash2
                                      aria-hidden="true"
                                      className="size-3.5"
                                    />
                                  </button>
                                </span>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <span className="inline-flex items-center rounded-lg border border-dashed border-line px-2.5 py-1.5 text-xs text-muted">
                          No streams added
                        </span>
                      )}
                    </td>
                    <td className="block lg:w-[285px] lg:min-w-[285px] lg:table-cell lg:px-5 lg:py-4">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">
                        Actions
                      </p>
                      <div className="flex flex-wrap gap-2 lg:flex-nowrap lg:justify-end lg:gap-1 lg:whitespace-nowrap">
                        <Button
                          size="sm"
                          variant="outline"
                          className="lg:px-2"
                          onClick={() => {
                            setEditingClass(classLevel);
                            setIsClassFormOpen(true);
                          }}
                        >
                          Edit class
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="lg:px-2"
                          onClick={() => {
                            setEditingStream(null);
                            setAddingStreamTo((current) =>
                              current === classLevel.id ? "" : classLevel.id,
                            );
                          }}
                        >
                          <Plus className="size-4" /> Add stream
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          aria-label={`Delete class ${classLevel.name}`}
                          className="border-error/40 text-error hover:bg-error-soft"
                          onClick={() =>
                            setDeleteStructureTarget({
                              type: "class",
                              item: classLevel,
                            })
                          }
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                          Delete class
                        </Button>
                      </div>
                    </td>
                  </tr>
                  {addingStreamTo === classLevel.id ? (
                    <tr className="block border-t border-line bg-page/40 p-4 sm:p-5 lg:table-row">
                      <td colSpan={4} className="block lg:table-cell lg:px-5 lg:py-4">
                        <StreamForm
                          classLevelId={classLevel.id}
                          pending={saveStream.isPending}
                          onCancel={() => setAddingStreamTo("")}
                          onSubmit={(body) => saveStream.mutate({ body })}
                        />
                      </td>
                    </tr>
                  ) : null}
                </Fragment>
              ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-2xl border border-dashed border-line bg-page/60 px-5 py-10 text-center">
            <span className="mx-auto grid size-12 place-items-center rounded-2xl bg-surface text-forest shadow-sm">
              <BookOpen className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-deep">No class levels yet</p>
            <p className="mt-1 text-sm text-muted">Add a class level above, then create streams for student placement.</p>
          </div>
        )}
      </section>
      )}
      {deleteYearTarget ? (
        <ConfirmationDialog
          title={`Delete academic year ${deleteYearTarget.name}?`}
          description="This permanently removes the academic year. It cannot be deleted while referenced by enrollments, applications, terms, or billing records."
          confirmLabel="Delete academic year"
          isDestructive
          isPending={deleteYear.isPending}
          onConfirm={() => deleteYear.mutate(deleteYearTarget.id)}
          onCancel={() => setDeleteYearTarget(null)}
        />
      ) : null}
      {deleteStructureTarget ? (
        <ConfirmationDialog
          title={
            deleteStructureTarget.type === "class"
              ? `Delete class ${deleteStructureTarget.item.name}?`
              : `Delete stream ${deleteStructureTarget.item.name}?`
          }
          description={
            deleteStructureTarget.type === "class"
              ? "This permanently removes the class. It cannot be deleted while it has streams or other records attached."
              : `This permanently removes the stream from ${deleteStructureTarget.className}. It cannot be deleted while used by enrollments, applications, or other records.`
          }
          confirmLabel={
            deleteStructureTarget.type === "class"
              ? "Delete class"
              : "Delete stream"
          }
          isDestructive
          isPending={
            deleteStructureTarget.type === "class"
              ? deleteClass.isPending
              : deleteStream.isPending
          }
          onConfirm={() => {
            if (deleteStructureTarget.type === "class") {
              deleteClass.mutate(deleteStructureTarget.item.id);
            } else {
              deleteStream.mutate(deleteStructureTarget.item.id);
            }
          }}
          onCancel={() => setDeleteStructureTarget(null)}
        />
      ) : null}
    </PageContainer>
  );
}
