import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, Navigate } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  CalendarDays,
  GraduationCap,
  Plus,
  School,
  Sparkles,
} from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";
import { useAuth } from "../../lib/useAuth.js";
import { listSchools } from "../../lib/schoolApi.js";
import { academicsApi } from "../../lib/admissionsApi.js";
import {
  notifyError,
  notifySuccess,
} from "../../lib/notifications.js";

const inputClass =
  "w-full rounded-lg border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint/40";
const curriculums = [
  { value: "KCSE", label: "KCSE" },
  { value: "CBC", label: "CBC" },
  { value: "CAMBRIDGE", label: "Cambridge" },
  { value: "IB", label: "International Baccalaureate" },
];

function TextField({ label, name, defaultValue = "", required = false }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs font-semibold text-muted">
        {label}
      </span>
      <input
        className={inputClass}
        name={name}
        defaultValue={defaultValue}
        required={required}
      />
    </label>
  );
}

function AcademicYearForm({ initialValue, pending, onCancel, onSubmit }) {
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
    <form onSubmit={submit} className="grid gap-4 rounded-xl border border-line bg-page p-4 md:grid-cols-2">
      <TextField label="Academic year name" name="name" required defaultValue={initialValue?.name || ""} />
      <label className="flex items-center gap-2 self-end pb-2 text-sm font-medium text-deep">
        <input
          type="checkbox"
          name="isCurrent"
          defaultChecked={Boolean(initialValue?.isCurrent)}
          className="size-4 accent-forest"
        />
        Set as current academic year
      </label>
      <DatePicker
        label="Start date"
        name="startDate"
        required
        defaultValue={initialValue?.startDate || ""}
        maxDate={initialValue?.endDate || undefined}
      />
      <DatePicker
        label="End date"
        name="endDate"
        required
        defaultValue={initialValue?.endDate || ""}
        minDate={initialValue?.startDate || undefined}
      />
      <div className="flex justify-end gap-2 md:col-span-2">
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
    <form onSubmit={submit} className="grid gap-4 rounded-xl border border-line bg-page p-4 md:grid-cols-2">
      <TextField label="Class or level name" name="name" required defaultValue={initialValue?.name || ""} />
      <label className="block">
        <span className="mb-1.5 block text-xs font-semibold text-muted">
          Curriculum
        </span>
        <select
          className={inputClass}
          name="curriculum"
          defaultValue={initialValue?.curriculum || "CBC"}
        >
          {curriculums.map((curriculum) => (
            <option key={curriculum.value} value={curriculum.value}>
              {curriculum.label}
            </option>
          ))}
        </select>
      </label>
      <div className="flex justify-end gap-2 md:col-span-2">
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
    <form onSubmit={submit} className="flex flex-wrap items-end gap-3 rounded-lg border border-line bg-white p-3">
      <div className="min-w-48 flex-1">
        <TextField
          label="Stream name"
          name="name"
          required
          defaultValue={initialValue?.name || ""}
        />
      </div>
      {onCancel ? (
        <Button type="button" variant="outline" size="sm" onClick={onCancel}>
          Cancel
        </Button>
      ) : null}
      <Button type="submit" size="sm" disabled={pending}>
        {pending ? "Saving…" : initialValue ? "Save" : "Add stream"}
      </Button>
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
  const [selectedSchoolId, setSelectedSchoolId] = useState(() => (
    isPlatformAdmin
      ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
      : user?.schoolId || ""
  ));
  const [editingYear, setEditingYear] = useState(null);
  const [editingClass, setEditingClass] = useState(null);
  const [editingStream, setEditingStream] = useState(null);
  const [yearFormVersion, setYearFormVersion] = useState(0);
  const [classFormVersion, setClassFormVersion] = useState(0);
  const [addingStreamTo, setAddingStreamTo] = useState("");
  const schoolOptionsQuery = useQuery({
    queryKey: ["schools", "admissions-academics-selector"],
    queryFn: () => listSchools({ pageSize: 100 }),
    enabled: isPlatformAdmin,
  });
  const schoolOptions = useMemo(
    () => schoolOptionsQuery.data?.data?.schools || [],
    [schoolOptionsQuery.data],
  );
  const selectedSchoolIsValid = schoolOptions.some(
    ({ id }) => id === selectedSchoolId,
  );
  const schoolId = isPlatformAdmin
    ? selectedSchoolIsValid
      ? selectedSchoolId
      : schoolOptions[0]?.id || selectedSchoolId
    : user?.schoolId || "";
  const schoolName = isPlatformAdmin
    ? schoolOptions.find(({ id }) => id === schoolId)?.schoolName
    : user?.school?.schoolName || user?.school?.name;

  useEffect(() => {
    if (isPlatformAdmin && schoolId)
      window.sessionStorage.setItem("schoolSmisSupportSchoolId", schoolId);
  }, [isPlatformAdmin, schoolId]);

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

  useEffect(() => {
    if (schoolOptionsQuery.error) {
      notifyError(schoolOptionsQuery.error, {
        description: "Available schools could not be loaded. Try refreshing the page.",
      });
    }
  }, [schoolOptionsQuery.error]);

  useEffect(() => {
    if (yearsQuery.error) {
      notifyError(yearsQuery.error, {
        description: "Academic years could not be loaded. Check your connection and try again.",
      });
    }
  }, [yearsQuery.error]);

  useEffect(() => {
    if (classesQuery.error) {
      notifyError(classesQuery.error, {
        description: "Classes and streams could not be loaded. Check your connection and try again.",
      });
    }
  }, [classesQuery.error]);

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
  const saveClass = useMutation({
    mutationFn: ({ id, body }) =>
      id
        ? academicsApi.updateClass(id, body, schoolId)
        : academicsApi.createClass(body, schoolId),
    onSuccess: async (_result, { id }) => {
      await invalidateAcademicData();
      setEditingClass(null);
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

  const years = yearsQuery.data?.data?.items || [];
  const sortedYears = [...years].sort(
    (first, second) => Number(Boolean(second.isCurrent)) - Number(Boolean(first.isCurrent)),
  );
  const classes = classesQuery.data?.data?.items || [];

  if (!canManage) return <Navigate to="/admissions" replace />;
  if (!schoolId && !isPlatformAdmin) {
    return (
      <p role="status" className="rounded-xl border border-line bg-white p-5 text-sm text-muted">
        Select a school to manage academic setup.
      </p>
    );
  }

  return (
    <div className="mx-auto max-w-7xl space-y-5 pb-8">
      {isPlatformAdmin ? (
        <label className="block max-w-md">
          <span className="mb-1.5 block text-xs font-semibold text-muted">
            School
          </span>
          <select
            className={inputClass}
            value={schoolId}
            onChange={(event) => {
              setSelectedSchoolId(event.target.value);
              window.sessionStorage.setItem(
                "schoolSmisSupportSchoolId",
                event.target.value,
              );
            }}
            disabled={schoolOptionsQuery.isPending}
          >
            <option value="">Select a school</option>
            {schoolOptions.map((school) => (
              <option key={school.id} value={school.id}>
                {school.schoolName}
              </option>
            ))}
          </select>
            </label>
      ) : null}

      <header className="relative isolate overflow-hidden rounded-2xl bg-[linear-gradient(118deg,#123b2b_0%,#1a6b45_68%,#33845a_100%)] px-5 py-6 text-white shadow-[0_18px_50px_-36px_rgba(13,47,34,0.65)] sm:px-7">
        <div aria-hidden="true" className="pointer-events-none absolute -right-10 -top-24 size-64 rounded-full border border-white/10" />
        <div aria-hidden="true" className="pointer-events-none absolute right-28 top-5 size-36 rounded-full bg-white/[0.06] blur-2xl" />
        <div className="relative flex flex-wrap items-center justify-between gap-5">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl border border-white/15 bg-white/10 text-mint-strong">
              <GraduationCap className="size-5" />
            </span>
            <div>
              <p className="mb-1 flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.18em] text-mint-strong">
                <Sparkles className="size-3" /> Admissions workspace
              </p>
              <h1 className="text-xl font-bold tracking-tight sm:text-2xl">
                {isYearsPage ? "Academic years" : "Classes and streams"}
              </h1>
              <p className="mt-1 max-w-2xl text-sm text-white/75">
                {isYearsPage
                  ? "Plan enrollment years and choose the current academic year."
                  : "Set up class levels, curricula, and their placement streams."}
              </p>
            </div>
          </div>
          <div className="relative flex flex-wrap gap-2">
            <Link
              to={isYearsPage ? "/admissions/classes" : "/admissions/academic-years"}
              className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15"
            >
              {isYearsPage ? "Classes and streams" : "Academic years"}
            </Link>
            <Link to="/admissions" className="inline-flex items-center gap-2 rounded-lg border border-white/20 bg-white/10 px-3 py-2 text-sm font-semibold text-white transition-colors hover:bg-white/15">
              <ArrowLeft className="size-4" /> Student applications
            </Link>
          </div>
        </div>
        <div className="relative mt-6 grid gap-3 border-t border-white/15 pt-4">
          {(isYearsPage
            ? [{
                label: "Academic years",
                count: years.length,
                detail: years.find((year) => year.isCurrent)?.name || "No current year",
                icon: CalendarDays,
              }]
            : [{
                label: "Class levels",
                count: classes.length,
                detail: `${classes.reduce(
                  (sum, classLevel) => sum + (classLevel.streams?.length || 0),
                  0,
                )} class streams`,
                icon: School,
              }]
          ).map(({ label, count, detail, icon: Icon }) => (
            <div key={label} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/[0.07] px-3 py-2.5">
              <span className="grid size-9 place-items-center rounded-lg bg-white/10 text-mint-strong">
                <Icon className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[10px] font-semibold uppercase tracking-[0.12em] text-white/65">{label}</p>
                <p className="mt-0.5 truncate text-sm font-semibold">{count} <span className="font-normal text-white/65">· {detail}</span></p>
              </div>
            </div>
          ))}
        </div>
      </header>

      {isYearsPage ? (
      <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-[0_12px_36px_-30px_rgba(13,47,34,0.45)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
          <span className="grid size-10 place-items-center rounded-xl bg-mint text-forest">
            <CalendarDays className="size-4" />
          </span>
          <div>
            <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-forest">Year planning</p>
            <h2 className="font-bold text-deep">Academic years</h2>
            <p className="text-xs text-muted">Create enrollment years and choose one current year.</p>
          </div>
          </div>
          <span className="rounded-full bg-page px-2.5 py-1 text-xs font-semibold text-muted">{years.length} total</span>
        </div>
        <AcademicYearForm
          key={editingYear?.id || `new-academic-year-${yearFormVersion}`}
          initialValue={editingYear}
          pending={saveYear.isPending}
          onCancel={editingYear ? () => setEditingYear(null) : undefined}
          onSubmit={(body) =>
            saveYear.mutate({ id: editingYear?.id, body })
          }
        />
        {yearsQuery.isPending ? (
          <p role="status" className="py-3 text-sm text-muted">Loading academic years…</p>
        ) : years.length ? (
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="hidden grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto] gap-4 bg-page px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted sm:grid">
              <span>Academic year</span>
              <span>School</span>
              <span>Duration</span>
              <span className="text-right">Status / action</span>
            </div>
            <div className="divide-y divide-line">
              {sortedYears.map((year) => (
                <article
                  key={year.id}
                  className="grid gap-4 px-4 py-4 transition-colors hover:bg-page/60 sm:grid-cols-[minmax(0,1.1fr)_minmax(0,1.2fr)_minmax(0,1fr)_auto] sm:items-center"
                >
                  <div className="flex min-w-0 items-center gap-3">
                    <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${year.isCurrent ? "bg-emerald-50 text-emerald-700" : "bg-mint text-forest"}`}>
                      <CalendarDays className="size-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-deep">{year.name}</p>
                      <p className="mt-0.5 text-xs text-muted">Academic session</p>
                    </div>
                  </div>
                  <div className="min-w-0">
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted sm:hidden">School</p>
                    <p className="truncate text-sm font-medium text-deep">{schoolName || "School"}</p>
                  </div>
                  <div>
                    <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted sm:hidden">Duration</p>
                    <p className="text-sm font-medium text-deep">{year.startDate} – {year.endDate}</p>
                    <p className="mt-0.5 text-xs text-muted">Start to end date</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 sm:justify-end">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${year.isCurrent ? "bg-emerald-50 text-emerald-800" : "bg-page text-muted"}`}>
                      {year.isCurrent ? "Current" : "Not current"}
                    </span>
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingYear(year)}
                    >
                      Edit
                    </Button>
                  </div>
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-page/60 px-5 py-8 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-white text-forest shadow-sm">
              <CalendarDays className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-deep">No academic years yet</p>
            <p className="mt-1 text-sm text-muted">Add an academic year above to start planning enrollment.</p>
          </div>
        )}
      </section>
      ) : (
      <section className="space-y-4 rounded-2xl border border-line bg-white p-5 shadow-[0_12px_36px_-30px_rgba(13,47,34,0.45)] sm:p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <span className="grid size-10 place-items-center rounded-xl bg-mint text-forest">
              <School className="size-4" />
            </span>
            <div>
              <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.14em] text-forest">Learning structure</p>
              <h2 className="font-bold text-deep">Classes and streams</h2>
              <p className="text-xs text-muted">Set up class levels and their placement groups.</p>
            </div>
          </div>
          <span className="rounded-full bg-page px-2.5 py-1 text-xs font-semibold text-muted">{classes.length} classes</span>
        </div>
        <ClassForm
          key={editingClass?.id || `new-class-level-${classFormVersion}`}
          initialValue={editingClass}
          pending={saveClass.isPending}
          onCancel={editingClass ? () => setEditingClass(null) : undefined}
          onSubmit={(body) => saveClass.mutate({ id: editingClass?.id, body })}
        />
        {classesQuery.isPending ? (
          <p role="status" className="py-3 text-sm text-muted">Loading class levels…</p>
        ) : classes.length ? (
          <div className="overflow-hidden rounded-xl border border-line">
            <div className="hidden grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.6fr)_auto] gap-4 bg-page px-4 py-3 text-[10px] font-bold uppercase tracking-[0.12em] text-muted lg:grid">
              <span>Class level</span>
              <span>Curriculum</span>
              <span>Streams</span>
              <span className="text-right">Actions</span>
            </div>
            <div className="divide-y divide-line">
              {classes.map((classLevel) => (
                <article key={classLevel.id} className="space-y-3 px-4 py-4 transition-colors hover:bg-page/50">
                  <div className="grid gap-4 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,0.8fr)_minmax(0,1.6fr)_auto] lg:items-center">
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-forest text-on-forest">
                        <BookOpen className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="mb-0.5 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">Class level</p>
                        <h3 className="truncate font-semibold text-deep">{classLevel.name}</h3>
                      </div>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">Curriculum</p>
                      <span className="inline-flex rounded-full bg-mint px-2.5 py-1 text-xs font-semibold text-forest">
                        {curriculums.find(({ value }) => value === classLevel.curriculum)?.label || classLevel.curriculum}
                      </span>
                    </div>
                    <div>
                      <p className="mb-1 text-[10px] font-bold uppercase tracking-[0.1em] text-muted lg:hidden">Streams</p>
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
                                <button
                                  type="button"
                                  aria-label={`Edit stream name ${stream.name}`}
                                  onClick={() => setEditingStream(stream)}
                                  className="inline-flex items-center rounded-lg border border-line bg-white px-2.5 py-1 text-left text-sm font-medium text-deep transition-colors hover:border-forest hover:bg-mint/50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest"
                                >
                                  {stream.name}
                                </button>
                              )}
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="text-sm text-muted">No streams yet</p>
                      )}
                    </div>
                    <div className="flex flex-wrap gap-2 lg:justify-end">
                      <Button size="sm" variant="outline" onClick={() => setEditingClass(classLevel)}>
                        Edit class
                      </Button>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setEditingStream(null);
                          setAddingStreamTo((current) =>
                            current === classLevel.id ? "" : classLevel.id,
                          );
                        }}
                      >
                        <Plus className="size-4" /> Add stream
                      </Button>
                    </div>
                  </div>
                  {addingStreamTo === classLevel.id ? (
                    <StreamForm
                      classLevelId={classLevel.id}
                      pending={saveStream.isPending}
                      onCancel={() => setAddingStreamTo("")}
                      onSubmit={(body) => saveStream.mutate({ body })}
                    />
                  ) : null}
                </article>
              ))}
            </div>
          </div>
        ) : (
          <div className="rounded-xl border border-dashed border-line bg-page/60 px-5 py-8 text-center">
            <span className="mx-auto grid size-11 place-items-center rounded-xl bg-white text-forest shadow-sm">
              <BookOpen className="size-5" />
            </span>
            <p className="mt-3 text-sm font-semibold text-deep">No class levels yet</p>
            <p className="mt-1 text-sm text-muted">Add a class level above, then create streams for student placement.</p>
          </div>
        )}
      </section>
      )}
    </div>
  );
}
