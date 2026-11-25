import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, Copy, Plus, Trash2, X } from "lucide-react";
import {
  copySubjectAllocationsFromTerm,
  createSubjectAllocation,
  createTimetablePeriod,
  createTimetableRoom,
  deleteSubjectAllocation,
  deleteTimetablePeriod,
  deleteTimetableRoom,
  listSubjectAllocations,
  listTeacherAvailabilities,
  reviewTeacherAvailability,
  saveTeacherAvailability,
  updateTimetableSettings,
} from "../../lib/timetableApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  AVAILABILITY_OPTIONS,
  PERIOD_TYPES,
  ROOM_TYPES,
  WEEKDAY_LABELS,
  WEEKDAY_OPTIONS,
  formatTimeRange,
} from "./timetableConstants.js";

export function TeacherAvailabilityForm({
  schoolId,
  actor,
  meta,
  selectedTermId,
  isAdmin = false,
}) {
  const queryClient = useQueryClient();
  const teachers = meta?.teachers || [];
  const lessonPeriods = (meta?.periods || []).filter(
    (p) => p.type === "LESSON" && p.isActive !== false,
  );
  const defaultTeacherId = isAdmin
    ? teachers[0]?.id || ""
    : meta?.teacherProfile?.id || actor?.id || teachers[0]?.id || "";

  const [teacherId, setTeacherId] = useState("");
  const [dayOfWeek, setDayOfWeek] = useState("MONDAY");
  const [periodId, setPeriodId] = useState("");
  const [availability, setAvailability] = useState("UNAVAILABLE");
  const [reason, setReason] = useState("");

  const resolvedTeacherId = teacherId || defaultTeacherId;
  const resolvedPeriodId = periodId || lessonPeriods[0]?.id || "";

  const saveMutation = useMutation({
    mutationFn: (payload) => saveTeacherAvailability(payload, { schoolId, actor }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable", "availability"] });
      setReason("");
      notifySuccess(
        isAdmin
          ? "Teacher availability updated."
          : "Availability preference submitted for Admin approval.",
      );
    },
    onError: (err) => notifyError(err.message),
  });

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        if (!selectedTermId || !resolvedTeacherId || !resolvedPeriodId) return;
        saveMutation.mutate({
          teacherId: resolvedTeacherId,
          termId: selectedTermId,
          dayOfWeek,
          periodId: resolvedPeriodId,
          availability,
          reason: reason.trim() || null,
        });
      }}
      className="grid gap-3 rounded-xl border border-line bg-canvas/40 p-4 sm:grid-cols-2 lg:grid-cols-5"
    >
      {isAdmin ? (
        <label className="text-xs font-medium text-deep">
          Teacher
          <select
            value={resolvedTeacherId}
            onChange={(e) => setTeacherId(e.target.value)}
            className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
          >
            {teachers.map((t) => (
              <option key={t.id} value={t.id}>
                {t.fullName}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <label className="text-xs font-medium text-deep">
        Day
        <select
          value={dayOfWeek}
          onChange={(e) => setDayOfWeek(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
        >
          {WEEKDAY_OPTIONS.map((d) => (
            <option key={d.value} value={d.value}>
              {d.label}
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-deep">
        Period
        <select
          value={resolvedPeriodId}
          onChange={(e) => setPeriodId(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
        >
          {lessonPeriods.map((p) => (
            <option key={p.id} value={p.id}>
              {p.name} ({formatTimeRange(p.startTime, p.endTime)})
            </option>
          ))}
        </select>
      </label>

      <label className="text-xs font-medium text-deep">
        Availability
        <select
          value={availability}
          onChange={(e) => setAvailability(e.target.value)}
          className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
        >
          {AVAILABILITY_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </label>

      <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-1">
        <input
          type="text"
          placeholder="Reason (optional)"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          className="w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
        />
        <button
          type="submit"
          disabled={saveMutation.isPending}
          className="shrink-0 rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90 disabled:opacity-50"
        >
          Save
        </button>
      </div>
    </form>
  );
}

export function AllocationsAndSetupTab({
  schoolId,
  actor,
  meta,
  selectedTermId,
  selectedVersionId,
}) {
  const queryClient = useQueryClient();
  const [subTab, setSubTab] = useState("allocations");

  const terms = meta?.terms || [];
  const streams = meta?.streams || [];
  const subjects = meta?.subjects || [];
  const teachers = meta?.teachers || [];
  const settings = meta?.settings || {};
  const periods = meta?.periods || [];
  const rooms = meta?.rooms || [];

  // Allocation form state
  const [allocStreamId, setAllocStreamId] = useState("");
  const [allocSubjectId, setAllocSubjectId] = useState("");
  const [allocTeacherId, setAllocTeacherId] = useState("");
  const [allocLessons, setAllocLessons] = useState(4);
  const [allocDouble, setAllocDouble] = useState(false);
  const [allocRoomType, setAllocRoomType] = useState("");
  const [copySourceTermId, setCopySourceTermId] = useState("");

  // Settings form draft overrides
  const [settingsDraft, setSettingsDraft] = useState(null);
  const activeSettings = settingsDraft || settings;

  // Period form state
  const [periodName, setPeriodName] = useState("");
  const [periodStart, setPeriodStart] = useState("15:00");
  const [periodEnd, setPeriodEnd] = useState("15:40");
  const [periodType, setPeriodType] = useState("GAMES");
  const [periodOrder, setPeriodOrder] = useState(11);
  const [periodDayOverride, setPeriodDayOverride] = useState("");

  // Room form state
  const [roomName, setRoomName] = useState("");
  const [roomCode, setRoomCode] = useState("");
  const [roomType, setRoomType] = useState("CLASSROOM");
  const [roomCapacity, setRoomCapacity] = useState(40);

  const allocationsQuery = useQuery({
    queryKey: ["timetable", "allocations", schoolId, selectedTermId, selectedVersionId],
    queryFn: () =>
      listSubjectAllocations({
        schoolId,
        termId: selectedTermId || undefined,
        versionId: selectedVersionId || undefined,
      }),
    enabled: Boolean(selectedTermId),
  });

  const availabilityQuery = useQuery({
    queryKey: ["timetable", "availability", schoolId, selectedTermId],
    queryFn: () =>
      listTeacherAvailabilities({
        schoolId,
        actor,
        termId: selectedTermId || undefined,
      }),
  });

  const createAllocMutation = useMutation({
    mutationFn: (payload) => createSubjectAllocation(payload, { schoolId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Subject allocation saved.");
    },
    onError: (err) => notifyError(err.message),
  });

  const deleteAllocMutation = useMutation({
    mutationFn: (id) => deleteSubjectAllocation(id, { schoolId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Subject allocation removed.");
    },
    onError: (err) => notifyError(err.message),
  });

  const copyAllocMutation = useMutation({
    mutationFn: (payload) => copySubjectAllocationsFromTerm(payload, { schoolId }),
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess(`Copied ${res.createdCount} allocation(s) into current term.`);
    },
    onError: (err) => notifyError(err.message),
  });

  const saveSettingsMutation = useMutation({
    mutationFn: (payload) => updateTimetableSettings(payload, { schoolId }),
    onSuccess: () => {
      setSettingsDraft(null);
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("School day timetable settings saved.");
    },
    onError: (err) => notifyError(err.message),
  });

  const createPeriodMutation = useMutation({
    mutationFn: (payload) => createTimetablePeriod(payload, { schoolId }),
    onSuccess: () => {
      setPeriodName("");
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Bell period added.");
    },
    onError: (err) => notifyError(err.message),
  });

  const deletePeriodMutation = useMutation({
    mutationFn: (id) => deleteTimetablePeriod(id, { schoolId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Period removed.");
    },
    onError: (err) => notifyError(err.message),
  });

  const createRoomMutation = useMutation({
    mutationFn: (payload) => createTimetableRoom(payload, { schoolId }),
    onSuccess: () => {
      setRoomName("");
      setRoomCode("");
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Room added.");
    },
    onError: (err) => notifyError(err.message),
  });

  const deleteRoomMutation = useMutation({
    mutationFn: (id) => deleteTimetableRoom(id, { schoolId }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Room removed.");
    },
    onError: (err) => notifyError(err.message),
  });

  const reviewAvailMutation = useMutation({
    mutationFn: ({ id, approvalStatus }) =>
      reviewTeacherAvailability(id, { approvalStatus }, { schoolId, actor }),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["timetable", "availability"] });
      notifySuccess(`Availability request ${vars.approvalStatus.toLowerCase()}.`);
    },
    onError: (err) => notifyError(err.message),
  });

  const allocations = allocationsQuery.data || [];
  const availabilities = availabilityQuery.data?.availabilities || [];
  const approvedLeaves = availabilityQuery.data?.approvedLeaves || [];

  const resolvedStreamId = allocStreamId || streams[0]?.id || "";
  const resolvedSubjectId = allocSubjectId || subjects[0]?.id || "";
  const resolvedTeacherId = allocTeacherId || teachers[0]?.id || "";
  const otherTerms = terms.filter((t) => t.id !== selectedTermId);
  const resolvedCopySource = copySourceTermId || otherTerms[0]?.id || "";

  const toggleDay = (day) => {
    const current = activeSettings.daysOfWeek || [];
    const next = current.includes(day)
      ? current.filter((d) => d !== day)
      : [...current, day];
    if (next.length === 0) return;
    setSettingsDraft({ ...activeSettings, daysOfWeek: next });
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap gap-2 border-b border-line pb-3">
        {[
          { id: "allocations", label: "Subject Allocations" },
          { id: "schedule", label: "Day & Bell Schedule" },
          { id: "rooms", label: "Rooms & Venues" },
          { id: "availability", label: "Teacher Availability" },
        ].map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setSubTab(tab.id)}
            className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
              subTab === tab.id
                ? "bg-forest text-white"
                : "border border-line bg-white text-deep hover:bg-canvas"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {subTab === "allocations" ? (
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-sm font-semibold text-deep">
                  Add Subject Allocation
                </h3>
                <p className="mt-0.5 text-xs text-muted">
                  Define weekly lessons per class stream, assigned teacher, double-period flag, and preferred room type.
                </p>
              </div>
              {otherTerms.length > 0 ? (
                <div className="flex items-center gap-2">
                  <select
                    aria-label="Source term to copy allocations from"
                    value={resolvedCopySource}
                    onChange={(e) => setCopySourceTermId(e.target.value)}
                    className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                  >
                    {otherTerms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    disabled={!resolvedCopySource || copyAllocMutation.isPending}
                    onClick={() =>
                      copyAllocMutation.mutate({
                        sourceTermId: resolvedCopySource,
                        targetTermId: selectedTermId,
                        overwriteExisting: false,
                      })
                    }
                    className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                  >
                    <Copy className="size-3.5" aria-hidden="true" />
                    Copy from term
                  </button>
                </div>
              ) : null}
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!selectedTermId || !resolvedStreamId || !resolvedSubjectId || !resolvedTeacherId) return;
                createAllocMutation.mutate({
                  termId: selectedTermId,
                  streamId: resolvedStreamId,
                  subjectId: resolvedSubjectId,
                  teacherId: resolvedTeacherId,
                  lessonsPerWeek: Number(allocLessons),
                  requiresDouble: allocDouble,
                  preferredRoomType: allocRoomType || null,
                });
              }}
              className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-6"
            >
              <label className="text-xs font-medium text-deep">
                Class & Stream
                <select
                  value={resolvedStreamId}
                  onChange={(e) => setAllocStreamId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                >
                  {streams.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-deep">
                Subject
                <select
                  value={resolvedSubjectId}
                  onChange={(e) => setAllocSubjectId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                >
                  {subjects.map((sub) => (
                    <option key={sub.id} value={sub.id}>
                      {sub.name}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-deep">
                Teacher
                <select
                  value={resolvedTeacherId}
                  onChange={(e) => setAllocTeacherId(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                >
                  {teachers.map((t) => (
                    <option key={t.id} value={t.id}>
                      {t.fullName}
                    </option>
                  ))}
                </select>
              </label>

              <label className="text-xs font-medium text-deep">
                Lessons / week
                <input
                  type="number"
                  min={1}
                  max={20}
                  value={allocLessons}
                  onChange={(e) => setAllocLessons(Number(e.target.value))}
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep tabular-nums"
                />
              </label>

              <label className="text-xs font-medium text-deep">
                Preferred Room
                <select
                  value={allocRoomType}
                  onChange={(e) => setAllocRoomType(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                >
                  <option value="">Any room</option>
                  {ROOM_TYPES.map((rt) => (
                    <option key={rt.value} value={rt.value}>
                      {rt.label}
                    </option>
                  ))}
                </select>
              </label>

              <div className="flex flex-col justify-between">
                <label className="inline-flex items-center gap-2 text-xs text-deep">
                  <input
                    type="checkbox"
                    checked={allocDouble}
                    onChange={(e) => setAllocDouble(e.target.checked)}
                    className="rounded border-line"
                  />
                  Requires double
                </label>
                <button
                  type="submit"
                  disabled={createAllocMutation.isPending}
                  className="inline-flex items-center justify-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  Save allocation
                </button>
              </div>
            </form>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-deep">
              Term Demand & Placement Progress
            </h3>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
                    <th className="py-2 pr-3">Class / Stream</th>
                    <th className="px-2 py-2">Subject</th>
                    <th className="px-2 py-2">Teacher</th>
                    <th className="px-2 py-2 text-right">Placed / Req</th>
                    <th className="px-2 py-2">Room Pref</th>
                    <th className="pl-2 py-2 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {allocations.map((a) => (
                    <tr key={a.id}>
                      <td className="py-2.5 pr-3 font-medium text-deep">
                        {a.streamLabel}
                      </td>
                      <td className="px-2 py-2.5 text-deep">
                        {a.subjectName}
                        {a.requiresDouble ? " · Double" : ""}
                      </td>
                      <td className="px-2 py-2.5 text-muted">{a.teacherName}</td>
                      <td className="px-2 py-2.5 text-right tabular-nums">
                        <span
                          className={
                            a.remainingLessons === 0
                              ? "font-semibold text-forest"
                              : "font-semibold text-amber-700"
                          }
                        >
                          {a.placedLessons} / {a.lessonsPerWeek}
                        </span>
                      </td>
                      <td className="px-2 py-2.5 text-muted">
                        {a.preferredRoomType || "Any"}
                      </td>
                      <td className="pl-2 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={() => deleteAllocMutation.mutate(a.id)}
                          className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-red-700 hover:bg-red-50"
                          aria-label={`Delete ${a.subjectName} allocation`}
                        >
                          <Trash2 className="size-3.5" aria-hidden="true" />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      ) : null}

      {subTab === "schedule" ? (
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-deep">
              School Week & Teacher Load Constraints
            </h3>
            <div className="mt-3 flex flex-wrap gap-2">
              {WEEKDAY_OPTIONS.map((d) => {
                const active = (activeSettings.daysOfWeek || []).includes(d.value);
                return (
                  <button
                    key={d.value}
                    type="button"
                    onClick={() => toggleDay(d.value)}
                    className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                      active
                        ? "border-forest bg-forest text-white"
                        : "border-line bg-white text-muted"
                    }`}
                  >
                    {d.label}
                  </button>
                );
              })}
            </div>

            <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="text-xs font-medium text-deep">
                Default Periods / Day
                <input
                  type="number"
                  min={1}
                  max={14}
                  value={activeSettings.defaultPeriodsPerDay ?? 8}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...activeSettings,
                      defaultPeriodsPerDay: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep tabular-nums"
                />
              </label>

              <label className="text-xs font-medium text-deep">
                Max Consecutive Lessons
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={activeSettings.maxConsecutiveLessonsPerTeacher ?? 3}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...activeSettings,
                      maxConsecutiveLessonsPerTeacher: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep tabular-nums"
                />
              </label>

              <label className="text-xs font-medium text-deep">
                Max Lessons / Teacher / Day
                <input
                  type="number"
                  min={1}
                  max={12}
                  value={activeSettings.maxLessonsPerTeacherPerDay ?? 6}
                  onChange={(e) =>
                    setSettingsDraft({
                      ...activeSettings,
                      maxLessonsPerTeacherPerDay: Number(e.target.value),
                    })
                  }
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep tabular-nums"
                />
              </label>

              <div className="flex flex-col justify-center gap-2 text-xs text-deep">
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(activeSettings.allowDoublePeriods)}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        allowDoublePeriods: e.target.checked,
                      })
                    }
                  />
                  Allow double periods
                </label>
                <label className="inline-flex items-center gap-2">
                  <input
                    type="checkbox"
                    checked={Boolean(activeSettings.requireLabForPractical)}
                    onChange={(e) =>
                      setSettingsDraft({
                        ...activeSettings,
                        requireLabForPractical: e.target.checked,
                      })
                    }
                  />
                  Warn if practical not in Lab/ICT
                </label>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                disabled={saveSettingsMutation.isPending}
                onClick={() =>
                  saveSettingsMutation.mutate({
                    daysOfWeek: activeSettings.daysOfWeek,
                    defaultPeriodsPerDay: activeSettings.defaultPeriodsPerDay,
                    allowDoublePeriods: activeSettings.allowDoublePeriods,
                    maxConsecutiveLessonsPerTeacher:
                      activeSettings.maxConsecutiveLessonsPerTeacher,
                    maxLessonsPerTeacherPerDay:
                      activeSettings.maxLessonsPerTeacherPerDay,
                    requireLabForPractical: activeSettings.requireLabForPractical,
                  })
                }
                className="rounded-lg bg-forest px-4 py-1.5 text-xs font-medium text-white hover:bg-forest/90"
              >
                Save school day settings
              </button>
            </div>
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-deep">Bell Schedule & Periods</h3>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!periodName.trim()) return;
                createPeriodMutation.mutate({
                  name: periodName.trim(),
                  startTime: periodStart,
                  endTime: periodEnd,
                  type: periodType,
                  sortOrder: Number(periodOrder),
                  dayOfWeek: periodDayOverride || null,
                });
              }}
              className="mt-3 grid gap-3 sm:grid-cols-3 lg:grid-cols-6"
            >
              <input
                type="text"
                placeholder="Period name (e.g. Afternoon Games)"
                value={periodName}
                onChange={(e) => setPeriodName(e.target.value)}
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                required
              />
              <input
                type="time"
                value={periodStart}
                onChange={(e) => setPeriodStart(e.target.value)}
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                required
              />
              <input
                type="time"
                value={periodEnd}
                onChange={(e) => setPeriodEnd(e.target.value)}
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                required
              />
              <select
                value={periodType}
                onChange={(e) => setPeriodType(e.target.value)}
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                {PERIOD_TYPES.map((pt) => (
                  <option key={pt.value} value={pt.value}>
                    {pt.label}
                  </option>
                ))}
              </select>
              <select
                value={periodDayOverride}
                onChange={(e) => setPeriodDayOverride(e.target.value)}
                className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                <option value="">All weekdays</option>
                {WEEKDAY_OPTIONS.map((d) => (
                  <option key={d.value} value={d.value}>
                    {d.label} only
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={periodOrder}
                  onChange={(e) => setPeriodOrder(Number(e.target.value))}
                  className="w-16 rounded-lg border border-line bg-white px-2 py-1.5 text-xs text-deep tabular-nums"
                />
                <button
                  type="submit"
                  className="flex-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90"
                >
                  Add period
                </button>
              </div>
            </form>

            <div className="mt-4 divide-y divide-line">
              {periods.map((p) => (
                <div
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
                >
                  <div>
                    <span className="font-semibold text-deep">{p.name}</span>
                    <span className="ml-2 text-muted tabular-nums">
                      {formatTimeRange(p.startTime, p.endTime)} · {p.type}
                      {p.dayOfWeek ? ` · ${WEEKDAY_LABELS[p.dayOfWeek]} only` : ""}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => deletePeriodMutation.mutate(p.id)}
                    className="rounded-md p-1 text-red-700 hover:bg-red-50"
                    aria-label={`Delete ${p.name}`}
                  >
                    <Trash2 className="size-3.5" aria-hidden="true" />
                  </button>
                </div>
              ))}
            </div>
          </section>
        </div>
      ) : null}

      {subTab === "rooms" ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-deep">Rooms, Labs & Venues</h3>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!roomName.trim()) return;
              createRoomMutation.mutate({
                name: roomName.trim(),
                code: roomCode.trim() || null,
                type: roomType,
                capacity: Number(roomCapacity) || null,
              });
            }}
            className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-5"
          >
            <input
              type="text"
              placeholder="Room name (e.g. Biology Lab)"
              value={roomName}
              onChange={(e) => setRoomName(e.target.value)}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              required
            />
            <input
              type="text"
              placeholder="Short code (optional)"
              value={roomCode}
              onChange={(e) => setRoomCode(e.target.value)}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
            />
            <select
              value={roomType}
              onChange={(e) => setRoomType(e.target.value)}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
            >
              {ROOM_TYPES.map((rt) => (
                <option key={rt.value} value={rt.value}>
                  {rt.label}
                </option>
              ))}
            </select>
            <input
              type="number"
              min={1}
              max={500}
              value={roomCapacity}
              onChange={(e) => setRoomCapacity(Number(e.target.value))}
              className="rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep tabular-nums"
            />
            <button
              type="submit"
              className="rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90"
            >
              Add room
            </button>
          </form>

          <div className="mt-4 divide-y divide-line">
            {rooms.map((room) => (
              <div
                key={room.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div>
                  <span className="font-semibold text-deep">{room.name}</span>
                  <span className="ml-2 text-muted">
                    {room.type}
                    {room.code ? ` · ${room.code}` : ""}
                    {room.capacity ? ` · ${room.capacity} seats` : ""}
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => deleteRoomMutation.mutate(room.id)}
                  className="rounded-md p-1 text-red-700 hover:bg-red-50"
                  aria-label={`Delete ${room.name}`}
                >
                  <Trash2 className="size-3.5" aria-hidden="true" />
                </button>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {subTab === "availability" ? (
        <div className="space-y-5">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h3 className="text-sm font-semibold text-deep">
              Set Teacher Availability & Preferences
            </h3>
            <p className="mt-0.5 mb-3 text-xs text-muted">
              Mark slots as Unavailable (hard block) or Preferred Off (soft advisory), and review teacher requests.
            </p>
            <TeacherAvailabilityForm
              schoolId={schoolId}
              actor={actor}
              meta={meta}
              selectedTermId={selectedTermId}
              isAdmin
            />

            <div className="mt-4 divide-y divide-line">
              {availabilities.length === 0 ? (
                <p className="py-4 text-xs text-muted">
                  No availability rules recorded for this term yet.
                </p>
              ) : (
                availabilities.map((item) => (
                  <div
                    key={item.id}
                    className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-medium text-deep">
                        {item.teacherName} · {WEEKDAY_LABELS[item.dayOfWeek]} · {item.periodName}
                      </p>
                      <p className="text-muted">
                        {item.availability}
                        {item.reason ? ` · ${item.reason}` : ""} · Status:{" "}
                        <span className="font-medium text-deep">{item.approvalStatus}</span>
                      </p>
                    </div>
                    {item.approvalStatus === "PENDING" ? (
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            reviewAvailMutation.mutate({
                              id: item.id,
                              approvalStatus: "APPROVED",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg bg-forest px-2.5 py-1 text-xs font-medium text-white hover:bg-forest/90"
                        >
                          <Check className="size-3.5" aria-hidden="true" />
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            reviewAvailMutation.mutate({
                              id: item.id,
                              approvalStatus: "REJECTED",
                            })
                          }
                          className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-medium text-red-700 hover:bg-red-50"
                        >
                          <X className="size-3.5" aria-hidden="true" />
                          Reject
                        </button>
                      </div>
                    ) : null}
                  </div>
                ))
              )}
            </div>
          </section>

          {approvedLeaves.length > 0 ? (
            <section className="rounded-2xl border border-line bg-surface p-5">
              <h3 className="text-sm font-semibold text-deep">
                Approved HR Teacher Leaves
              </h3>
              <div className="mt-2 divide-y divide-line">
                {approvedLeaves.map((lv) => (
                  <div key={lv.id} className="flex items-center justify-between py-2 text-xs">
                    <span className="font-medium text-deep">{lv.teacherName}</span>
                    <span className="text-muted tabular-nums">
                      {lv.startDate} to {lv.endDate} · {lv.reason || lv.leaveType || "Leave"}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
