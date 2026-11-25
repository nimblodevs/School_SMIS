import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  Archive,
  ArrowLeftRight,
  CheckCircle2,
  Copy,
  Download,
  Layers,
  Lock,
  Plus,
  Printer,
  Send,
  ShieldAlert,
  Trash2,
  Unlock,
  X,
} from "lucide-react";
import {
  archiveTimetableVersion,
  checkTimetablePlacement,
  cloneTimetableVersion,
  createTimetableEntry,
  createTimetableVersion,
  deleteTimetableEntry,
  exportTimetableFile,
  listSubjectAllocations,
  listTimetableEntries,
  lockTimetableEntry,
  publishTimetableVersion,
  swapTimetableEntries,
  updateTimetableEntry,
  validateTimetableVersionApi,
} from "../../lib/timetableApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  WEEKDAY_LABELS,
  formatTimeRange,
  triggerFileDownload,
} from "./timetableConstants.js";

function SlotEditorModal({
  schoolId,
  actor,
  version,
  meta,
  modalState,
  onClose,
}) {
  const queryClient = useQueryClient();
  const isEditing = modalState.mode === "edit";
  const isPublished = version?.status === "PUBLISHED";
  const streams = meta?.streams || [];
  const subjects = meta?.subjects || [];
  const teachers = meta?.teachers || [];
  const rooms = (meta?.rooms || []).filter((r) => r.isActive !== false);
  const periods = (meta?.periods || []).filter(
    (p) => p.type === "LESSON" && p.isActive !== false,
  );
  const days = meta?.settings?.daysOfWeek || [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
  ];

  const [form, setForm] = useState(() => ({
    dayOfWeek: modalState.dayOfWeek || days[0] || "MONDAY",
    periodId: modalState.periodId || periods[0]?.id || "",
    streamId: modalState.streamId || streams[0]?.id || "",
    subjectId: modalState.subjectId || subjects[0]?.id || "",
    teacherId: modalState.teacherId || teachers[0]?.id || "",
    roomId: modalState.roomId || "",
    isDouble: Boolean(modalState.isDouble),
    lockedByAdmin: Boolean(modalState.lockedByAdmin),
    notes: modalState.notes || "",
    reason: "",
  }));

  const [conflictCheck, setConflictCheck] = useState({
    loading: false,
    hasHardConflicts: false,
    hardConflicts: [],
    softWarnings: [],
  });

  useEffect(() => {
    if (!version?.id || !form.dayOfWeek || !form.periodId || !form.streamId || !form.subjectId || !form.teacherId) {
      return undefined;
    }
    let cancelled = false;
    checkTimetablePlacement(
      version.id,
      {
        dayOfWeek: form.dayOfWeek,
        periodId: form.periodId,
        streamId: form.streamId,
        subjectId: form.subjectId,
        teacherId: form.teacherId,
        roomId: form.roomId || null,
        isDouble: isEditing ? false : form.isDouble,
        ignoreEntryIds: isEditing && modalState.entryId ? [modalState.entryId] : [],
      },
      { schoolId },
    )
      .then((res) => {
        if (!cancelled && res) {
          setConflictCheck({
            loading: false,
            hasHardConflicts: Boolean(res.hasHardConflicts),
            hardConflicts: res.hardConflicts || [],
            softWarnings: res.softWarnings || [],
          });
        }
      })
      .catch(() => {
        if (!cancelled) {
          setConflictCheck((prev) => ({ ...prev, loading: false }));
        }
      });

    return () => {
      cancelled = true;
    };
  }, [
    schoolId,
    version?.id,
    form.dayOfWeek,
    form.periodId,
    form.streamId,
    form.subjectId,
    form.teacherId,
    form.roomId,
    form.isDouble,
    isEditing,
    modalState.entryId,
  ]);

  const saveMutation = useMutation({
    mutationFn: () => {
      if (isEditing) {
        return updateTimetableEntry(
          version.id,
          modalState.entryId,
          {
            dayOfWeek: form.dayOfWeek,
            periodId: form.periodId,
            subjectId: form.subjectId,
            teacherId: form.teacherId,
            roomId: form.roomId || null,
            notes: form.notes || null,
            ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
          },
          { schoolId, actor },
        );
      }
      return createTimetableEntry(
        version.id,
        {
          dayOfWeek: form.dayOfWeek,
          periodId: form.periodId,
          streamId: form.streamId,
          subjectId: form.subjectId,
          teacherId: form.teacherId,
          roomId: form.roomId || null,
          isDouble: form.isDouble,
          lockedByAdmin: form.lockedByAdmin,
          notes: form.notes || null,
          ...(form.reason.trim() ? { reason: form.reason.trim() } : {}),
        },
        { schoolId, actor },
      );
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      const warningCount = res?.softWarnings?.length || 0;
      notifySuccess(
        warningCount > 0
          ? `Lesson saved with ${warningCount} advisory warning(s).`
          : "Lesson saved to timetable.",
      );
      onClose();
    },
    onError: (err) => {
      if (err?.details?.hardConflicts) {
        setConflictCheck({
          loading: false,
          hasHardConflicts: true,
          hardConflicts: err.details.hardConflicts,
          softWarnings: err.details.softWarnings || [],
        });
      }
      notifyError(err.message);
    },
  });

  const deleteMutation = useMutation({
    mutationFn: () =>
      deleteTimetableEntry(version.id, modalState.entryId, {
        schoolId,
        actor,
        reason: form.reason.trim() || undefined,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Lesson removed from timetable.");
      onClose();
    },
    onError: (err) => notifyError(err.message),
  });

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
      role="dialog"
      aria-modal="true"
      aria-label={isEditing ? "Edit scheduled lesson" : "Schedule lesson"}
    >
      <div className="w-full max-w-lg rounded-2xl border border-line bg-white p-5 shadow-xl">
        <div className="flex items-center justify-between gap-2 border-b border-line pb-3">
          <div>
            <h3 className="text-base font-semibold text-deep">
              {isEditing ? "Edit Lesson Slot" : "Schedule Lesson"}
            </h3>
            <p className="text-xs text-muted">
              {version?.name} · {version?.status}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-muted hover:bg-canvas hover:text-deep"
            aria-label="Close modal"
          >
            <X className="size-4" />
          </button>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            saveMutation.mutate();
          }}
          className="mt-4 space-y-3"
        >
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="text-xs font-medium text-deep">
              Day
              <select
                value={form.dayOfWeek}
                onChange={(e) =>
                  setForm((f) => ({ ...f, dayOfWeek: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                {days.map((d) => (
                  <option key={d} value={d}>
                    {WEEKDAY_LABELS[d] || d}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-deep">
              Period
              <select
                value={form.periodId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, periodId: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                {periods.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({formatTimeRange(p.startTime, p.endTime)})
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-deep">
              Class & Stream
              <select
                value={form.streamId}
                disabled={isEditing}
                onChange={(e) =>
                  setForm((f) => ({ ...f, streamId: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep disabled:bg-canvas"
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
                value={form.subjectId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, subjectId: e.target.value }))
                }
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
                value={form.teacherId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, teacherId: e.target.value }))
                }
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
              Room / Venue
              <select
                value={form.roomId}
                onChange={(e) =>
                  setForm((f) => ({ ...f, roomId: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                <option value="">No fixed room</option>
                {rooms.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name} ({r.type})
                  </option>
                ))}
              </select>
            </label>
          </div>

          {!isEditing ? (
            <div className="flex flex-wrap gap-4 pt-1 text-xs text-deep">
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.isDouble}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, isDouble: e.target.checked }))
                  }
                />
                Double lesson (2 consecutive periods)
              </label>
              <label className="inline-flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={form.lockedByAdmin}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, lockedByAdmin: e.target.checked }))
                  }
                />
                Lock slot
              </label>
            </div>
          ) : null}

          {isPublished ? (
            <label className="block text-xs font-medium text-deep">
              Revision Reason (required for published schedules)
              <input
                type="text"
                required
                placeholder="e.g. Lab maintenance or teacher timetable adjustment"
                value={form.reason}
                onChange={(e) =>
                  setForm((f) => ({ ...f, reason: e.target.value }))
                }
                className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              />
            </label>
          ) : null}

          {conflictCheck.hardConflicts.length > 0 ? (
            <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-800">
              <div className="flex items-center gap-1.5 font-semibold">
                <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
                Hard Conflict — Cannot Save
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {conflictCheck.hardConflicts.map((c, idx) => (
                  <li key={`${c.code}-${idx}`}>{c.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          {conflictCheck.softWarnings.length > 0 ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="size-4 shrink-0" aria-hidden="true" />
                Advisory Warnings
              </div>
              <ul className="mt-1.5 list-disc space-y-1 pl-5">
                {conflictCheck.softWarnings.map((w, idx) => (
                  <li key={`${w.code}-${idx}`}>{w.message}</li>
                ))}
              </ul>
            </div>
          ) : null}

          <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
            {isEditing ? (
              <button
                type="button"
                disabled={
                  deleteMutation.isPending ||
                  (isPublished && !form.reason.trim())
                }
                onClick={() => deleteMutation.mutate()}
                className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 hover:bg-red-50 disabled:opacity-50"
              >
                <Trash2 className="size-3.5" aria-hidden="true" />
                Remove lesson
              </button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={
                  conflictCheck.hasHardConflicts ||
                  saveMutation.isPending ||
                  (isPublished && !form.reason.trim())
                }
                className="rounded-lg bg-forest px-4 py-1.5 text-xs font-medium text-white hover:bg-forest/90 disabled:opacity-50"
              >
                {saveMutation.isPending ? "Saving…" : "Save lesson"}
              </button>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
}

export function TimetableGridEditorTab({
  schoolId,
  actor,
  meta,
  terms,
  versions,
  selectedTermId,
  onSelectTermId,
  selectedVersionId,
  onSelectVersionId,
  readOnly = false,
}) {
  const queryClient = useQueryClient();
  const [viewMode, setViewMode] = useState("class");
  const [targetId, setTargetId] = useState("");
  const [slotModal, setSlotModal] = useState(null);
  const [swapSource, setSwapSource] = useState(null);
  const [showNewVersion, setShowNewVersion] = useState(false);
  const [newVersionName, setNewVersionName] = useState("");
  const [publishDialog, setPublishDialog] = useState(null);
  const [overrideReason, setOverrideReason] = useState("");

  const streams = meta?.streams || [];
  const teachers = meta?.teachers || [];
  const rooms = meta?.rooms || [];
  const days = meta?.settings?.daysOfWeek || [
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
  ];
  const basePeriods = useMemo(
    () =>
      [...(meta?.periods || [])]
        .filter((p) => !p.dayOfWeek && p.isActive !== false)
        .sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime)),
    [meta?.periods],
  );

  const entityOptions =
    viewMode === "teacher"
      ? teachers.map((t) => ({ id: t.id, label: t.fullName }))
      : viewMode === "room"
        ? rooms.map((r) => ({ id: r.id, label: `${r.name} (${r.type})` }))
        : streams.map((s) => ({ id: s.id, label: s.label }));

  const activeTargetId =
    entityOptions.some((o) => o.id === targetId)
      ? targetId
      : entityOptions[0]?.id || "";

  const activeVersion =
    versions.find((v) => v.id === selectedVersionId) || versions[0] || null;
  const activeVersionId = activeVersion?.id || "";

  const entriesQuery = useQuery({
    queryKey: [
      "timetable",
      "entries",
      schoolId,
      activeVersionId,
      viewMode,
      activeTargetId,
    ],
    queryFn: () =>
      listTimetableEntries(activeVersionId, {
        schoolId,
        ...(viewMode === "class" && activeTargetId
          ? { streamId: activeTargetId }
          : {}),
        ...(viewMode === "teacher" && activeTargetId
          ? { teacherId: activeTargetId }
          : {}),
        ...(viewMode === "room" && activeTargetId
          ? { roomId: activeTargetId }
          : {}),
      }),
    enabled: Boolean(activeVersionId),
  });

  const allocationsQuery = useQuery({
    queryKey: [
      "timetable",
      "allocations",
      schoolId,
      selectedTermId,
      activeVersionId,
      viewMode,
      activeTargetId,
    ],
    queryFn: () =>
      listSubjectAllocations({
        schoolId,
        termId: selectedTermId || undefined,
        versionId: activeVersionId || undefined,
        ...(viewMode === "class" && activeTargetId
          ? { streamId: activeTargetId }
          : {}),
        ...(viewMode === "teacher" && activeTargetId
          ? { teacherId: activeTargetId }
          : {}),
      }),
    enabled: Boolean(selectedTermId && !readOnly),
  });

  const createVersionMutation = useMutation({
    mutationFn: () =>
      createTimetableVersion(
        {
          termId: selectedTermId,
          name: newVersionName.trim(),
        },
        { schoolId, actor },
      ),
    onSuccess: (created) => {
      setShowNewVersion(false);
      setNewVersionName("");
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      if (created?.id) onSelectVersionId(created.id);
      notifySuccess("New draft timetable created.");
    },
    onError: (err) => notifyError(err.message),
  });

  const cloneMutation = useMutation({
    mutationFn: () => cloneTimetableVersion(activeVersionId, {}, { schoolId }),
    onSuccess: (cloned) => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      if (cloned?.id) onSelectVersionId(cloned.id);
      notifySuccess(`Cloned schedule into "${cloned?.name}".`);
    },
    onError: (err) => notifyError(err.message),
  });

  const archiveMutation = useMutation({
    mutationFn: () => archiveTimetableVersion(activeVersionId, { schoolId, actor }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Timetable version archived.");
    },
    onError: (err) => notifyError(err.message),
  });

  const lockMutation = useMutation({
    mutationFn: ({ entryId, locked }) =>
      lockTimetableEntry(
        activeVersionId,
        entryId,
        { locked },
        { schoolId, actor },
      ),
    onSuccess: (_data, vars) => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess(vars.locked ? "Lesson slot locked." : "Lesson slot unlocked.");
    },
    onError: (err) => notifyError(err.message),
  });

  const swapMutation = useMutation({
    mutationFn: ({ sourceEntryId, targetEntryId }) =>
      swapTimetableEntries(
        activeVersionId,
        {
          sourceEntryId,
          targetEntryId,
          ...(activeVersion?.status === "PUBLISHED"
            ? { reason: "Schedule swap adjustment" }
            : {}),
        },
        { schoolId, actor },
      ),
    onSuccess: () => {
      setSwapSource(null);
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess("Lessons swapped successfully.");
    },
    onError: (err) => {
      setSwapSource(null);
      notifyError(err.message);
    },
  });

  const publishMutation = useMutation({
    mutationFn: () =>
      publishTimetableVersion(
        activeVersionId,
        {
          notifyTeachers: true,
          ...(overrideReason.trim() ? { overrideReason: overrideReason.trim() } : {}),
        },
        { schoolId, actor },
      ),
    onSuccess: (res) => {
      setPublishDialog(null);
      setOverrideReason("");
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess(
        `Timetable published (${res?.notificationsSent ?? 0} teacher notifications sent).`,
      );
    },
    onError: (err) => notifyError(err.message),
  });

  const handleOpenPublish = async () => {
    if (!activeVersionId) return;
    try {
      const report = await validateTimetableVersionApi(activeVersionId, {
        schoolId,
      });
      setPublishDialog(report);
    } catch (err) {
      notifyError(err.message);
    }
  };

  const handleExport = async (format) => {
    if (!activeVersionId) return;
    try {
      const file = await exportTimetableFile(activeVersionId, {
        format,
        schoolId,
        ...(viewMode === "class" && activeTargetId
          ? { streamId: activeTargetId }
          : {}),
        ...(viewMode === "teacher" && activeTargetId
          ? { teacherId: activeTargetId }
          : {}),
        ...(viewMode === "room" && activeTargetId
          ? { roomId: activeTargetId }
          : {}),
      });
      triggerFileDownload(file.content, file.filename, file.mimeType);
    } catch (err) {
      notifyError(err.message);
    }
  };

  const entries = entriesQuery.data?.entries || [];
  const validation = entriesQuery.data?.validation;
  const allocations = allocationsQuery.data || [];
  const canEditSlots =
    !readOnly && activeVersion && activeVersion.status !== "ARCHIVED";

  const entryMap = new Map();
  for (const e of entries) {
    const k = `${e.dayOfWeek}:${e.periodId}`;
    if (!entryMap.has(k)) entryMap.set(k, []);
    entryMap.get(k).push(e);
  }

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <label className="text-xs font-medium text-deep">
              Term
              <select
                aria-label="Timetable term"
                value={selectedTermId}
                onChange={(e) => onSelectTermId(e.target.value)}
                className="ml-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="text-xs font-medium text-deep">
              Version
              <select
                aria-label="Timetable version"
                value={activeVersionId}
                onChange={(e) => onSelectVersionId(e.target.value)}
                className="ml-2 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              >
                {versions.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name} ({v.status})
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            {!readOnly ? (
              <>
                <button
                  type="button"
                  onClick={() => setShowNewVersion((v) => !v)}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                >
                  <Plus className="size-3.5" aria-hidden="true" />
                  New draft
                </button>
                {activeVersion ? (
                  <>
                    <button
                      type="button"
                      onClick={() => cloneMutation.mutate()}
                      className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                    >
                      <Copy className="size-3.5" aria-hidden="true" />
                      Clone
                    </button>
                    {activeVersion.status === "DRAFT" ? (
                      <button
                        type="button"
                        onClick={handleOpenPublish}
                        className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90"
                      >
                        <Send className="size-3.5" aria-hidden="true" />
                        Validate & publish
                      </button>
                    ) : null}
                    {activeVersion.status !== "ARCHIVED" ? (
                      <button
                        type="button"
                        onClick={() => archiveMutation.mutate()}
                        className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                      >
                        <Archive className="size-3.5" aria-hidden="true" />
                        Archive
                      </button>
                    ) : null}
                  </>
                ) : null}
              </>
            ) : null}
            {activeVersion ? (
              <>
                <button
                  type="button"
                  onClick={() => handleExport("csv")}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                >
                  <Download className="size-3.5" aria-hidden="true" />
                  CSV
                </button>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                >
                  <Printer className="size-3.5" aria-hidden="true" />
                  Print
                </button>
              </>
            ) : null}
          </div>
        </div>

        {showNewVersion ? (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newVersionName.trim()) return;
              createVersionMutation.mutate();
            }}
            className="mt-3 flex flex-wrap items-center gap-2 rounded-xl border border-line bg-canvas/50 p-3"
          >
            <input
              type="text"
              placeholder="Draft version name (e.g. Term 3 Revised)"
              value={newVersionName}
              onChange={(e) => setNewVersionName(e.target.value)}
              className="min-w-[240px] flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
              required
            />
            <button
              type="submit"
              disabled={createVersionMutation.isPending}
              className="rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white"
            >
              Create draft
            </button>
          </form>
        ) : null}

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
          <div className="flex flex-wrap items-center gap-2">
            {[
              { id: "class", label: "Class view" },
              { id: "teacher", label: "Teacher view" },
              { id: "room", label: "Room view" },
            ].map((mode) => (
              <button
                key={mode.id}
                type="button"
                onClick={() => {
                  setViewMode(mode.id);
                  setSwapSource(null);
                }}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  viewMode === mode.id
                    ? "bg-forest text-white"
                    : "border border-line bg-white text-deep hover:bg-canvas"
                }`}
              >
                {mode.label}
              </button>
            ))}

            <select
              aria-label="Timetable target selector"
              value={activeTargetId}
              onChange={(e) => setTargetId(e.target.value)}
              className="min-w-[210px] rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
            >
              {entityOptions.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {opt.label}
                </option>
              ))}
            </select>
          </div>

          {validation ? (
            <div className="text-xs text-muted tabular-nums">
              {validation.totalEntries} lessons scheduled ·{" "}
              <span
                className={
                  validation.hardConflictCount > 0
                    ? "font-semibold text-red-700"
                    : "font-medium text-forest"
                }
              >
                {validation.hardConflictCount} hard conflicts
              </span>{" "}
              · {validation.unplacedAllocationCount} unplaced allocations
            </div>
          ) : null}
        </div>
      </section>

      {swapSource ? (
        <div className="flex items-center justify-between rounded-xl border border-forest/30 bg-mint-soft/40 px-4 py-2.5 text-xs text-deep">
          <span>
            Swap mode: Select another lesson to swap with{" "}
            <strong>
              {swapSource.subjectName} ({WEEKDAY_LABELS[swapSource.dayOfWeek]} ·{" "}
              {swapSource.periodName})
            </strong>
          </span>
          <button
            type="button"
            onClick={() => setSwapSource(null)}
            className="font-medium text-forest underline"
          >
            Cancel swap
          </button>
        </div>
      ) : null}

      <div className={readOnly ? "" : "grid gap-5 lg:grid-cols-[1fr_290px]"}>
        <section className="rounded-2xl border border-line bg-surface p-5">
          {!activeVersion ? (
            <p className="py-10 text-center text-sm text-muted">
              No timetable versions exist for this term yet. Create a draft to begin scheduling.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[780px] border-collapse text-left text-xs">
                <thead>
                  <tr className="border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-wide text-muted">
                    <th className="w-36 px-3 py-2.5">Period</th>
                    {days.map((day) => (
                      <th key={day} className="px-3 py-2.5">
                        {WEEKDAY_LABELS[day] || day}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line">
                  {basePeriods.map((period) => {
                    if (period.type !== "LESSON") {
                      return (
                        <tr key={period.id} className="bg-canvas/70">
                          <td
                            colSpan={days.length + 1}
                            className="px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted"
                          >
                            {period.name} ·{" "}
                            {formatTimeRange(period.startTime, period.endTime)}
                          </td>
                        </tr>
                      );
                    }

                    return (
                      <tr key={period.id} className="align-top">
                        <th className="bg-canvas/30 px-3 py-3 font-medium text-deep">
                          <div className="text-xs font-semibold">
                            {period.name}
                          </div>
                          <div className="mt-0.5 text-[11px] font-normal text-muted tabular-nums">
                            {formatTimeRange(period.startTime, period.endTime)}
                          </div>
                        </th>
                        {days.map((day) => {
                          const cellEntries =
                            entryMap.get(`${day}:${period.id}`) || [];
                          return (
                            <td
                              key={`${day}:${period.id}`}
                              className="border-l border-line/70 px-2 py-2"
                            >
                              {cellEntries.length === 0 ? (
                                canEditSlots ? (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setSlotModal({
                                        mode: "create",
                                        dayOfWeek: day,
                                        periodId: period.id,
                                        streamId:
                                          viewMode === "class"
                                            ? activeTargetId
                                            : streams[0]?.id,
                                        teacherId:
                                          viewMode === "teacher"
                                            ? activeTargetId
                                            : teachers[0]?.id,
                                        roomId:
                                          viewMode === "room"
                                            ? activeTargetId
                                            : "",
                                      })
                                    }
                                    className="flex w-full items-center justify-center rounded-lg border border-dashed border-line py-3 text-[11px] font-medium text-muted hover:border-forest hover:text-forest"
                                  >
                                    + Place
                                  </button>
                                ) : (
                                  <span className="text-muted/50">—</span>
                                )
                              ) : (
                                <div className="space-y-1.5">
                                  {cellEntries.map((item) => {
                                    const isSwapSelected =
                                      swapSource?.id === item.id;
                                    return (
                                      <div
                                        key={item.id}
                                        className={`rounded-lg border p-2 ${
                                          isSwapSelected
                                            ? "border-forest bg-mint-soft/40"
                                            : "border-line bg-white"
                                        }`}
                                      >
                                        <div className="flex items-start justify-between gap-1">
                                          <button
                                            type="button"
                                            disabled={!canEditSlots}
                                            onClick={() => {
                                              if (
                                                swapSource &&
                                                swapSource.id !== item.id
                                              ) {
                                                swapMutation.mutate({
                                                  sourceEntryId: swapSource.id,
                                                  targetEntryId: item.id,
                                                });
                                              } else if (
                                                canEditSlots &&
                                                !item.lockedByAdmin
                                              ) {
                                                setSlotModal({
                                                  mode: "edit",
                                                  entryId: item.id,
                                                  dayOfWeek: item.dayOfWeek,
                                                  periodId: item.periodId,
                                                  streamId: item.streamId,
                                                  subjectId: item.subjectId,
                                                  teacherId: item.teacherId,
                                                  roomId: item.roomId || "",
                                                  notes: item.notes || "",
                                                });
                                              }
                                            }}
                                            className="text-left font-semibold text-deep hover:text-forest disabled:cursor-default"
                                          >
                                            {item.subjectName}
                                          </button>
                                          <span className="inline-flex items-center gap-1">
                                            {item.isDouble ? (
                                              <Layers
                                                className="size-3 text-forest"
                                                title="Double period"
                                              />
                                            ) : null}
                                            {canEditSlots ? (
                                              <button
                                                type="button"
                                                title={
                                                  item.lockedByAdmin
                                                    ? "Unlock slot"
                                                    : "Lock slot"
                                                }
                                                onClick={() =>
                                                  lockMutation.mutate({
                                                    entryId: item.id,
                                                    locked: !item.lockedByAdmin,
                                                  })
                                                }
                                                className="text-muted hover:text-deep"
                                              >
                                                {item.lockedByAdmin ? (
                                                  <Lock className="size-3 text-forest" />
                                                ) : (
                                                  <Unlock className="size-3" />
                                                )}
                                              </button>
                                            ) : item.lockedByAdmin ? (
                                              <Lock className="size-3 text-muted" />
                                            ) : null}
                                          </span>
                                        </div>
                                        <p className="mt-0.5 text-[11px] text-muted">
                                          {viewMode === "class"
                                            ? `${item.teacherName}${item.roomName ? ` · ${item.roomName}` : ""}`
                                            : viewMode === "teacher"
                                              ? `${item.streamLabel}${item.roomName ? ` · ${item.roomName}` : ""}`
                                              : `${item.streamLabel} · ${item.teacherName}`}
                                        </p>
                                        {canEditSlots && !item.lockedByAdmin ? (
                                          <div className="mt-1.5 flex items-center gap-2 text-[10px]">
                                            <button
                                              type="button"
                                              onClick={() => setSwapSource(item)}
                                              className="inline-flex items-center gap-0.5 font-medium text-forest hover:underline"
                                            >
                                              <ArrowLeftRight className="size-2.5" />
                                              Swap
                                            </button>
                                          </div>
                                        ) : null}
                                      </div>
                                    );
                                  })}
                                </div>
                              )}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {!readOnly ? (
          <aside className="rounded-2xl border border-line bg-surface p-4">
            <h3 className="text-sm font-semibold text-deep">
              Allocation Coverage
            </h3>
            <p className="mt-0.5 text-xs text-muted">
              Click any unplaced subject to place it into the grid.
            </p>
            <div className="mt-3 space-y-2">
              {allocations.length === 0 ? (
                <p className="text-xs text-muted">
                  No subject allocations defined for this selection.
                </p>
              ) : (
                allocations.map((a) => (
                  <button
                    key={a.id}
                    type="button"
                    disabled={!canEditSlots}
                    onClick={() =>
                      setSlotModal({
                        mode: "create",
                        dayOfWeek: days[0] || "MONDAY",
                        periodId:
                          basePeriods.find((p) => p.type === "LESSON")?.id || "",
                        streamId: a.streamId,
                        subjectId: a.subjectId,
                        teacherId: a.teacherId,
                        isDouble: a.requiresDouble,
                      })
                    }
                    className="w-full rounded-xl border border-line bg-white p-3 text-left transition-colors hover:border-forest disabled:opacity-60"
                  >
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="font-semibold text-deep">
                        {a.subjectName}
                      </span>
                      <span
                        className={`font-semibold tabular-nums ${
                          a.remainingLessons === 0
                            ? "text-forest"
                            : "text-amber-700"
                        }`}
                      >
                        {a.placedLessons} / {a.lessonsPerWeek}
                      </span>
                    </div>
                    <p className="mt-0.5 text-[11px] text-muted">
                      {a.streamLabel} · {a.teacherName}
                    </p>
                  </button>
                ))
              )}
            </div>
          </aside>
        ) : null}
      </div>

      {slotModal ? (
        <SlotEditorModal
          schoolId={schoolId}
          actor={actor}
          version={activeVersion}
          meta={meta}
          modalState={slotModal}
          onClose={() => setSlotModal(null)}
        />
      ) : null}

      {publishDialog ? (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4"
          role="dialog"
          aria-modal="true"
          aria-label="Validate and publish timetable"
        >
          <div className="w-full max-w-md rounded-2xl border border-line bg-white p-5 shadow-xl">
            <h3 className="text-base font-semibold text-deep">
              Publish Timetable Version
            </h3>
            <p className="mt-1 text-xs text-muted">
              Publishing activates this schedule for teachers, students, parents, and lesson attendance, and archives any prior published version for the term.
            </p>

            <div className="mt-3 space-y-2 rounded-xl border border-line bg-canvas/50 p-3 text-xs">
              <div className="flex justify-between">
                <span>Scheduled lessons</span>
                <span className="font-semibold tabular-nums">
                  {publishDialog.totalEntries}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Hard conflicts</span>
                <span
                  className={
                    publishDialog.hardConflictCount > 0
                      ? "font-semibold text-red-700 tabular-nums"
                      : "font-semibold text-forest tabular-nums"
                  }
                >
                  {publishDialog.hardConflictCount}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Unplaced allocations</span>
                <span className="font-semibold text-amber-700 tabular-nums">
                  {publishDialog.unplacedAllocationCount}
                </span>
              </div>
            </div>

            {publishDialog.hardConflictCount > 0 ? (
              <p className="mt-3 text-xs font-medium text-red-700">
                Resolve all hard conflicts before publishing.
              </p>
            ) : publishDialog.unplacedAllocationCount > 0 ? (
              <label className="mt-3 block text-xs font-medium text-deep">
                Admin Override Reason (required for unplaced lessons)
                <input
                  type="text"
                  value={overrideReason}
                  onChange={(e) => setOverrideReason(e.target.value)}
                  placeholder="e.g. Remaining PE slots scheduled next week"
                  className="mt-1 w-full rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                />
              </label>
            ) : (
              <div className="mt-3 flex items-center gap-1.5 text-xs font-medium text-forest">
                <CheckCircle2 className="size-4" aria-hidden="true" />
                Ready to publish cleanly.
              </div>
            )}

            <div className="mt-4 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setPublishDialog(null)}
                className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-deep"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={
                  publishDialog.hardConflictCount > 0 ||
                  (publishDialog.unplacedAllocationCount > 0 &&
                    !overrideReason.trim()) ||
                  publishMutation.isPending
                }
                onClick={() => publishMutation.mutate()}
                className="rounded-lg bg-forest px-4 py-1.5 text-xs font-medium text-white hover:bg-forest/90 disabled:opacity-50"
              >
                {publishMutation.isPending ? "Publishing…" : "Confirm publish"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
