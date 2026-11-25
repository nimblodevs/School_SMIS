import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  CheckCircle2,
  Clock,
  Lock,
  PencilLine,
  Send,
  Users,
} from "lucide-react";
import { cn } from "../../lib/cn.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  getAttendanceSession,
  listAttendanceSessions,
  lockAttendanceSession,
  openAttendanceSession,
  requestAttendanceCorrection,
  saveAttendanceRecords,
  submitAttendanceSession,
} from "../../lib/attendanceApi.js";

const MARK_OPTIONS = [
  { value: "PRESENT", label: "Present" },
  { value: "ABSENT", label: "Absent" },
  { value: "LATE", label: "Late" },
  { value: "EXCUSED", label: "Excused" },
  { value: "LEFT_EARLY", label: "Left early" },
];

const STATUS_TONE = {
  PRESENT: "text-forest",
  ABSENT: "text-error",
  LATE: "text-amber-700 dark:text-amber-300",
  EXCUSED: "text-sky-700 dark:text-sky-300",
  LEFT_EARLY: "text-amber-700 dark:text-amber-300",
  SUSPENDED: "text-muted",
  NOT_ENROLLED: "text-muted",
  UNMARKED: "text-muted",
};

export function RollCallTab({
  meta,
  user,
  schoolId,
  selectedDate,
  onDateChange,
}) {
  const queryClient = useQueryClient();
  const streams = useMemo(() => meta?.streams || [], [meta?.streams]);
  const reasons = meta?.reasons || [];
  const timetableSlots = useMemo(
    () => meta?.timetableSlots || [],
    [meta?.timetableSlots],
  );
  const policy = meta?.policy || {};

  const isPrivileged = [
    "SUPER_ADMIN",
    "ADMIN",
    "BRANCH_ADMIN",
    "MANAGER",
  ].includes(user?.role);
  const canApproveOrLock =
    isPrivileged ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));

  const [selectedStreamId, setSelectedStreamId] = useState("");
  const [sessionType, setSessionType] = useState("DAILY");
  const [timetableSlotId, setTimetableSlotId] = useState("");
  const [overrideNonInstructional, setOverrideNonInstructional] =
    useState(false);
  const [activeSessionId, setActiveSessionId] = useState("");
  const [draftOverridesBySession, setDraftOverridesBySession] = useState({});
  const [correctionTarget, setCorrectionTarget] = useState(null);
  const [correctionStatus, setCorrectionStatus] = useState("EXCUSED");
  const [correctionReason, setCorrectionReason] = useState("");

  const effectiveStreamId = selectedStreamId || streams[0]?.id || "";
  const streamSlots = useMemo(
    () => timetableSlots.filter((s) => s.streamId === effectiveStreamId),
    [timetableSlots, effectiveStreamId],
  );
  const effectiveSlotId =
    sessionType === "LESSON" ? timetableSlotId || streamSlots[0]?.id || "" : "";

  const sessionsQuery = useQuery({
    queryKey: ["attendance", "sessions", schoolId, selectedDate],
    queryFn: () => listAttendanceSessions({ schoolId, date: selectedDate }),
  });

  const sessionsList = useMemo(
    () => sessionsQuery.data || [],
    [sessionsQuery.data],
  );
  const matchingSession = useMemo(
    () =>
      sessionsList.find(
        (s) =>
          s.streamId === effectiveStreamId &&
          s.type === sessionType &&
          (sessionType === "DAILY" || s.timetableSlotId === effectiveSlotId),
      ),
    [sessionsList, effectiveStreamId, sessionType, effectiveSlotId],
  );
  const effectiveSessionId =
    (activeSessionId && sessionsList.some((s) => s.id === activeSessionId)
      ? activeSessionId
      : matchingSession?.id) || "";

  const sessionDetailQuery = useQuery({
    queryKey: ["attendance", "session", schoolId, effectiveSessionId],
    queryFn: () =>
      getAttendanceSession(effectiveSessionId, { schoolId, actor: user }),
    enabled: Boolean(effectiveSessionId),
  });

  const drafts = useMemo(() => {
    const records = sessionDetailQuery.data?.records || [];
    const overrides = draftOverridesBySession[effectiveSessionId] || {};
    const next = {};
    for (const r of records) {
      const base = {
        status: r.status,
        arrivalTime: r.arrivalTime ? r.arrivalTime.slice(0, 5) : "",
        departureTime: r.departureTime ? r.departureTime.slice(0, 5) : "",
        reasonId: r.reasonId || "",
        note: r.note || "",
      };
      next[r.studentId] = overrides[r.studentId]
        ? { ...base, ...overrides[r.studentId] }
        : base;
    }
    return next;
  }, [sessionDetailQuery.data, draftOverridesBySession, effectiveSessionId]);

  const clearSessionOverrides = (sessionId) => {
    if (!sessionId) return;
    setDraftOverridesBySession((prev) => {
      if (!prev[sessionId]) return prev;
      const next = { ...prev };
      delete next[sessionId];
      return next;
    });
  };

  const invalidateAttendance = () => {
    void queryClient.invalidateQueries({ queryKey: ["attendance"] });
  };

  const openMutation = useMutation({
    mutationFn: () =>
      openAttendanceSession(
        {
          streamId: effectiveStreamId,
          date: selectedDate,
          type: sessionType,
          timetableSlotId: sessionType === "LESSON" ? effectiveSlotId : null,
          allowNonInstructionalOverride: overrideNonInstructional,
        },
        { schoolId, actor: user },
      ),
    onSuccess: (data) => {
      if (data?.session?.id) {
        setActiveSessionId(data.session.id);
      }
      invalidateAttendance();
      notifySuccess("Attendance register opened.");
    },
    onError: (err) => notifyError(err),
  });

  const saveMutation = useMutation({
    mutationFn: (payload) =>
      saveAttendanceRecords(effectiveSessionId, payload, {
        schoolId,
        actor: user,
      }),
    onSuccess: () => {
      clearSessionOverrides(effectiveSessionId);
      invalidateAttendance();
      notifySuccess("Attendance changes saved.");
    },
    onError: (err) => notifyError(err),
  });

  const submitMutation = useMutation({
    mutationFn: async () => {
      const payload = {
        records: Object.entries(drafts)
          .filter(([, d]) => !["SUSPENDED", "NOT_ENROLLED"].includes(d.status))
          .map(([studentId, d]) => ({
            studentId,
            status: d.status,
            arrivalTime: d.arrivalTime || null,
            departureTime: d.departureTime || null,
            reasonId: d.reasonId || null,
            note: d.note || null,
          })),
      };
      await saveAttendanceRecords(effectiveSessionId, payload, {
        schoolId,
        actor: user,
      });
      return submitAttendanceSession(effectiveSessionId, {
        schoolId,
        actor: user,
      });
    },
    onSuccess: () => {
      clearSessionOverrides(effectiveSessionId);
      invalidateAttendance();
      notifySuccess("Attendance register submitted.");
    },
    onError: (err) => notifyError(err),
  });

  const lockMutation = useMutation({
    mutationFn: () =>
      lockAttendanceSession(effectiveSessionId, { schoolId, actor: user }),
    onSuccess: () => {
      invalidateAttendance();
      notifySuccess("Attendance session locked.");
    },
    onError: (err) => notifyError(err),
  });

  const correctionMutation = useMutation({
    mutationFn: () =>
      requestAttendanceCorrection(
        correctionTarget.id,
        {
          newStatus: correctionStatus,
          reason: correctionReason,
        },
        { schoolId, actor: user },
      ),
    onSuccess: () => {
      setCorrectionTarget(null);
      setCorrectionReason("");
      invalidateAttendance();
      notifySuccess("Correction request submitted for approval.");
    },
    onError: (err) => notifyError(err),
  });

  const session = sessionDetailQuery.data?.session;
  const records = sessionDetailQuery.data?.records || [];
  const isLocked = Boolean(session?.isLocked || session?.status === "LOCKED");
  const canEditRecords = !isLocked || isPrivileged;

  const updateDraft = (studentId, patch) => {
    if (!effectiveSessionId) return;
    setDraftOverridesBySession((prev) => ({
      ...prev,
      [effectiveSessionId]: {
        ...(prev[effectiveSessionId] || {}),
        [studentId]: {
          ...((prev[effectiveSessionId] || {})[studentId] || {}),
          ...patch,
        },
      },
    }));
  };

  const handleSaveAll = () => {
    const recordsPayload = Object.entries(drafts)
      .filter(([, d]) => !["SUSPENDED", "NOT_ENROLLED"].includes(d.status))
      .map(([studentId, d]) => ({
        studentId,
        status: d.status,
        arrivalTime: d.arrivalTime || null,
        departureTime: d.departureTime || null,
        reasonId: d.reasonId || null,
        note: d.note || null,
      }));
    saveMutation.mutate({ records: recordsPayload });
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block space-y-1.5 text-xs font-medium text-muted">
            <span>Date</span>
            <input
              type="date"
              value={selectedDate}
              onChange={(e) => {
                setActiveSessionId("");
                onDateChange(e.target.value);
              }}
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep focus:border-forest focus:outline-none"
            />
          </label>

          <label className="block space-y-1.5 text-xs font-medium text-muted">
            <span>Class &amp; Stream</span>
            <select
              value={effectiveStreamId}
              onChange={(e) => {
                setSelectedStreamId(e.target.value);
                setActiveSessionId("");
              }}
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep focus:border-forest focus:outline-none"
            >
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          {policy.lessonAttendanceEnabled ? (
            <label className="block space-y-1.5 text-xs font-medium text-muted">
              <span>Register Mode</span>
              <select
                value={sessionType}
                onChange={(e) => {
                  setSessionType(e.target.value);
                  setActiveSessionId("");
                }}
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep focus:border-forest focus:outline-none"
              >
                <option value="DAILY">Daily Roll Call</option>
                <option value="LESSON">Per-Lesson Register</option>
              </select>
            </label>
          ) : null}

          {policy.lessonAttendanceEnabled && sessionType === "LESSON" ? (
            <label className="block space-y-1.5 text-xs font-medium text-muted">
              <span>Lesson Slot</span>
              <select
                value={effectiveSlotId}
                onChange={(e) => {
                  setTimetableSlotId(e.target.value);
                  setActiveSessionId("");
                }}
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep focus:border-forest focus:outline-none"
              >
                {streamSlots.length === 0 ? (
                  <option value="">No slots configured for stream</option>
                ) : (
                  streamSlots.map((slot) => (
                    <option key={slot.id} value={slot.id}>
                      {slot.day} · {slot.startTime.slice(0, 5)} · {slot.subjectName}
                    </option>
                  ))
                )}
              </select>
            </label>
          ) : null}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line-soft pt-4">
          {isPrivileged ? (
            <label className="inline-flex items-center gap-2 text-xs text-muted">
              <input
                type="checkbox"
                checked={overrideNonInstructional}
                onChange={(e) => setOverrideNonInstructional(e.target.checked)}
                className="rounded border-line text-forest focus:ring-forest"
              />
              Allow opening on non-instructional days (admin override)
            </label>
          ) : (
            <span className="text-xs text-muted">
              Late cutoff: <strong className="text-deep tabular-nums">{String(policy.lateAfterTime || "08:15").slice(0, 5)}</strong>
            </span>
          )}

          <button
            type="button"
            onClick={() => openMutation.mutate()}
            disabled={
              !effectiveStreamId ||
              openMutation.isPending ||
              (sessionType === "LESSON" && !effectiveSlotId)
            }
            className="inline-flex min-h-10 items-center gap-2 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-on-forest transition-colors hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-50"
          >
            <Users aria-hidden="true" className="size-4" />
            {openMutation.isPending
              ? "Opening register…"
              : session
                ? "Refresh Register"
                : "Open Register"}
          </button>
        </div>
      </section>

      {sessionsList.length > 0 ? (
        <section className="rounded-2xl border border-line bg-surface p-4">
          <p className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
            Sessions on {selectedDate}
          </p>
          <div className="flex flex-wrap gap-2">
            {sessionsList.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  setSelectedStreamId(item.streamId);
                  setSessionType(item.type);
                  setActiveSessionId(item.id);
                }}
                className={cn(
                  "flex items-center gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors",
                  effectiveSessionId === item.id
                    ? "border-forest bg-mint/40 text-forest"
                    : "border-line bg-page text-deep hover:bg-soft",
                )}
              >
                <span>{item.streamLabel}</span>
                <span className="text-muted tabular-nums">
                  {item.status} · {item.counts?.presentCount || 0}/{item.counts?.totalCount || 0}
                </span>
              </button>
            ))}
          </div>
        </section>
      ) : null}

      {session ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-4">
            <div>
              <div className="flex flex-wrap items-center gap-2.5">
                <h2 className="text-base font-semibold text-deep">
                  {session.streamLabel}
                </h2>
                <span className="text-xs font-semibold text-muted tabular-nums">
                  {session.date} · {session.type} · {session.status}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-muted">
                {records.length} learner(s) on roster
                {session.takenByName ? ` · Taken by ${session.takenByName}` : ""}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {canEditRecords ? (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      saveMutation.mutate({ bulkAction: "MARK_ALL_PRESENT" })
                    }
                    disabled={saveMutation.isPending}
                    className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-deep hover:bg-soft disabled:opacity-50"
                  >
                    Mark All Present
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      saveMutation.mutate({
                        bulkAction: "MARK_REMAINING_ABSENT",
                      })
                    }
                    disabled={saveMutation.isPending}
                    className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-deep hover:bg-soft disabled:opacity-50"
                  >
                    Mark Remaining Absent
                  </button>
                  <button
                    type="button"
                    onClick={handleSaveAll}
                    disabled={saveMutation.isPending}
                    className="rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-forest hover:bg-soft disabled:opacity-50"
                  >
                    Save Changes
                  </button>
                </>
              ) : null}

              {session.status !== "LOCKED" ? (
                <button
                  type="button"
                  onClick={() => submitMutation.mutate()}
                  disabled={submitMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-1.5 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
                >
                  <Send aria-hidden="true" className="size-3.5" />
                  {submitMutation.isPending ? "Submitting…" : "Submit Register"}
                </button>
              ) : null}

              {canApproveOrLock && session.status !== "LOCKED" ? (
                <button
                  type="button"
                  onClick={() => lockMutation.mutate()}
                  disabled={lockMutation.isPending}
                  className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-page px-3 py-1.5 text-xs font-semibold text-deep hover:bg-soft disabled:opacity-50"
                >
                  <Lock aria-hidden="true" className="size-3.5" />
                  Lock
                </button>
              ) : null}
            </div>
          </div>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[720px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-line-soft text-xs font-semibold text-muted">
                  <th className="py-2.5 pr-3">Learner</th>
                  <th className="py-2.5 pr-3">Status</th>
                  <th className="py-2.5 pr-3">Arrival / Departure</th>
                  <th className="py-2.5 pr-3">Reason &amp; Note</th>
                  <th className="py-2.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-soft">
                {records.map((rec) => {
                  const draft = drafts[rec.studentId] || {
                    status: rec.status,
                    arrivalTime: "",
                    departureTime: "",
                    reasonId: "",
                    note: "",
                  };
                  const isExcluded = ["SUSPENDED", "NOT_ENROLLED"].includes(
                    draft.status,
                  );

                  return (
                    <tr key={rec.id} className="align-top">
                      <td className="py-3 pr-3">
                        <p className="font-semibold text-deep">
                          {rec.studentName}
                        </p>
                        <p className="text-xs text-muted tabular-nums">
                          {rec.admissionNo || "No admission no"} ·{" "}
                          <span className={STATUS_TONE[draft.status] || "text-muted"}>
                            {draft.status.replaceAll("_", " ")}
                          </span>
                        </p>
                      </td>

                      <td className="py-3 pr-3">
                        {isExcluded ? (
                          <span className="text-xs font-medium text-muted">
                            {draft.status.replaceAll("_", " ")} (Lifecycle)
                          </span>
                        ) : (
                          <div className="flex flex-wrap gap-1">
                            {MARK_OPTIONS.map((opt) => (
                              <button
                                key={opt.value}
                                type="button"
                                disabled={!canEditRecords}
                                onClick={() =>
                                  updateDraft(rec.studentId, {
                                    status: opt.value,
                                  })
                                }
                                className={cn(
                                  "rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors disabled:opacity-60",
                                  draft.status === opt.value
                                    ? opt.value === "ABSENT"
                                      ? "border-error bg-error-soft text-error"
                                      : "border-forest bg-mint/45 text-forest"
                                    : "border-line bg-page text-muted hover:text-deep",
                                )}
                              >
                                {opt.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </td>

                      <td className="py-3 pr-3">
                        {draft.status === "LATE" ? (
                          <label className="flex items-center gap-1.5 text-xs text-muted">
                            <Clock aria-hidden="true" className="size-3.5" />
                            <input
                              type="time"
                              disabled={!canEditRecords}
                              value={draft.arrivalTime}
                              onChange={(e) =>
                                updateDraft(rec.studentId, {
                                  arrivalTime: e.target.value,
                                })
                              }
                              aria-label={`Arrival time for ${rec.studentName}`}
                              className="rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                            />
                          </label>
                        ) : draft.status === "LEFT_EARLY" ? (
                          <label className="flex items-center gap-1.5 text-xs text-muted">
                            <Clock aria-hidden="true" className="size-3.5" />
                            <input
                              type="time"
                              disabled={!canEditRecords}
                              value={draft.departureTime}
                              onChange={(e) =>
                                updateDraft(rec.studentId, {
                                  departureTime: e.target.value,
                                })
                              }
                              aria-label={`Departure time for ${rec.studentName}`}
                              className="rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                            />
                          </label>
                        ) : (
                          <span className="text-xs text-muted">—</span>
                        )}
                      </td>

                      <td className="py-3 pr-3">
                        {!isExcluded && draft.status !== "PRESENT" ? (
                          <div className="flex flex-col gap-1.5">
                            <select
                              disabled={!canEditRecords}
                              value={draft.reasonId}
                              onChange={(e) =>
                                updateDraft(rec.studentId, {
                                  reasonId: e.target.value,
                                })
                              }
                              aria-label={`Reason for ${rec.studentName}`}
                              className="rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                            >
                              <option value="">Select reason…</option>
                              {reasons.map((r) => (
                                <option key={r.id} value={r.id}>
                                  {r.name}
                                </option>
                              ))}
                            </select>
                            <input
                              type="text"
                              disabled={!canEditRecords}
                              value={draft.note}
                              onChange={(e) =>
                                updateDraft(rec.studentId, {
                                  note: e.target.value,
                                })
                              }
                              placeholder="Optional note…"
                              className="rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                            />
                          </div>
                        ) : (
                          <span className="text-xs text-muted">
                            {rec.note || "—"}
                          </span>
                        )}
                      </td>

                      <td className="py-3 text-right">
                        {isLocked && !isExcluded ? (
                          <button
                            type="button"
                            onClick={() => {
                              setCorrectionTarget(rec);
                              setCorrectionStatus("EXCUSED");
                              setCorrectionReason("");
                            }}
                            className="inline-flex items-center gap-1 rounded-lg border border-line bg-page px-2.5 py-1 text-xs font-semibold text-deep hover:bg-soft"
                          >
                            <PencilLine aria-hidden="true" className="size-3.5" />
                            Request Correction
                          </button>
                        ) : (
                          <span className="inline-flex items-center gap-1 text-xs text-muted">
                            <CheckCircle2 aria-hidden="true" className="size-3.5 text-forest" />
                            {rec.status === "UNMARKED" ? "Pending" : "Ready"}
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>
      ) : (
        <section className="rounded-2xl border border-line bg-surface p-8 text-center">
          <p className="text-sm font-semibold text-deep">
            No attendance register open for the selected stream and date
          </p>
          <p className="mt-1 text-xs text-muted">
            Click &ldquo;Open Register&rdquo; above to pre-load enrolled learners and
            auto-apply approved absence requests or co-curricular excuses.
          </p>
        </section>
      )}

      {correctionTarget ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Request attendance correction"
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-surface p-5 shadow-xl">
            <h3 className="text-base font-semibold text-deep">
              Request Correction · {correctionTarget.studentName}
            </h3>
            <p className="mt-1 text-xs text-muted">
              Current status:{" "}
              <strong className="text-deep">{correctionTarget.status}</strong>.
              Corrections on locked registers require manager or admin approval.
            </p>
            <div className="mt-4 space-y-3">
              <label className="block space-y-1 text-xs font-medium text-muted">
                <span>Corrected Status</span>
                <select
                  value={correctionStatus}
                  onChange={(e) => setCorrectionStatus(e.target.value)}
                  className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
                >
                  {MARK_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>

              <label className="block space-y-1 text-xs font-medium text-muted">
                <span>Reason for Correction</span>
                <textarea
                  rows={3}
                  value={correctionReason}
                  onChange={(e) => setCorrectionReason(e.target.value)}
                  placeholder="Provide reason or reference note…"
                  className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
                />
              </label>
            </div>
            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCorrectionTarget(null)}
                className="rounded-xl border border-line bg-page px-3.5 py-2 text-xs font-semibold text-deep hover:bg-soft"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  correctionReason.trim().length < 3 ||
                  correctionMutation.isPending
                }
                onClick={() => correctionMutation.mutate()}
                className="rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
              >
                {correctionMutation.isPending
                  ? "Submitting…"
                  : "Submit Correction"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
