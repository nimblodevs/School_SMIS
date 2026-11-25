import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CheckCircle2, History, UserCheck } from "lucide-react";
import {
  assignTimetableSubstitution,
  listTimetableChangeLogs,
  listTimetableSubstitutions,
} from "../../lib/timetableApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { formatTimeRange } from "./timetableConstants.js";

export function SubstitutionsAndLogsTab({
  schoolId,
  actor,
  selectedVersionId,
}) {
  const queryClient = useQueryClient();
  const [date, setDate] = useState(() => new Date().toISOString().slice(0, 10));
  const [selectedCoverByEntry, setSelectedCoverByEntry] = useState({});
  const [coverReasonByEntry, setCoverReasonByEntry] = useState({});

  const subsQuery = useQuery({
    queryKey: ["timetable", "substitutions", schoolId, date, selectedVersionId],
    queryFn: () =>
      listTimetableSubstitutions({
        schoolId,
        date,
        versionId: selectedVersionId || undefined,
      }),
  });

  const logsQuery = useQuery({
    queryKey: ["timetable", "changes", schoolId, selectedVersionId],
    queryFn: () =>
      listTimetableChangeLogs({
        schoolId,
        versionId: selectedVersionId || undefined,
      }),
  });

  const assignMutation = useMutation({
    mutationFn: (payload) =>
      assignTimetableSubstitution(payload, { schoolId, actor }),
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ["timetable"] });
      notifySuccess(
        variables.status === "NO_COVER_NEEDED"
          ? "Lesson marked as no cover needed."
          : "Cover teacher assigned and notified.",
      );
    },
    onError: (err) => notifyError(err.message),
  });

  const subsData = subsQuery.data;
  const absentTeachers = subsData?.absentTeachers || [];
  const affectedLessons = subsData?.affectedLessons || [];
  const changeLogs = logsQuery.data || [];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-deep">
              Daily Cover & Substitutions
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Teachers marked absent or on approved leave automatically surface affected lessons.
            </p>
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-deep">
            Date
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs text-deep"
            />
          </label>
        </div>

        <div className="mt-4 rounded-xl border border-line bg-canvas/50 p-3.5 text-xs">
          <span className="font-semibold text-deep">
            Absent / On-leave teachers ({absentTeachers.length}):{" "}
          </span>
          {absentTeachers.length === 0 ? (
            <span className="text-muted">
              No teachers absent or on approved leave on {date}.
            </span>
          ) : (
            <span className="text-muted">
              {absentTeachers
                .map((t) => `${t.teacherName} (${t.reason})`)
                .join(" · ")}
            </span>
          )}
        </div>

        <div className="mt-4 space-y-3">
          {affectedLessons.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No scheduled lessons require cover on {date}.
            </p>
          ) : (
            affectedLessons.map((lesson) => {
              const currentSub = lesson.substitution;
              const selectedTeacherId =
                selectedCoverByEntry[lesson.timetableEntryId] ??
                currentSub?.coverTeacherId ??
                lesson.suggestedCovers?.[0]?.teacherId ??
                "";

              return (
                <div
                  key={lesson.timetableEntryId}
                  className="rounded-xl border border-line bg-white p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <p className="text-sm font-semibold text-deep">
                        {lesson.subjectName} · {lesson.streamLabel}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {lesson.periodName} ({formatTimeRange(lesson.startTime, lesson.endTime)}) ·{" "}
                        {lesson.roomName || "Room TBD"} · Absent:{" "}
                        <span className="font-medium text-deep">
                          {lesson.absentTeacherName}
                        </span>
                        {lesson.absenceReason ? ` (${lesson.absenceReason})` : ""}
                      </p>
                    </div>
                    <div className="text-xs font-medium">
                      {currentSub?.status === "ASSIGNED" ? (
                        <span className="inline-flex items-center gap-1 text-forest">
                          <CheckCircle2 className="size-3.5" aria-hidden="true" />
                          Covered by {currentSub.coverTeacherName}
                        </span>
                      ) : currentSub?.status === "NO_COVER_NEEDED" ? (
                        <span className="text-muted">No cover needed</span>
                      ) : (
                        <span className="text-amber-700">Cover pending</span>
                      )}
                    </div>
                  </div>

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <select
                      aria-label={`Cover teacher for ${lesson.subjectName}`}
                      value={selectedTeacherId}
                      onChange={(e) =>
                        setSelectedCoverByEntry((prev) => ({
                          ...prev,
                          [lesson.timetableEntryId]: e.target.value,
                        }))
                      }
                      className="min-w-[230px] rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                    >
                      <option value="">Select cover teacher…</option>
                      {(lesson.suggestedCovers || []).map((cand) => (
                        <option key={cand.teacherId} value={cand.teacherId}>
                          {cand.teacherName} ·{" "}
                          {cand.qualified ? "Qualified" : "Other dept"} ·{" "}
                          {cand.coverCount} covers
                        </option>
                      ))}
                    </select>

                    <input
                      type="text"
                      placeholder="Cover note (optional)"
                      value={coverReasonByEntry[lesson.timetableEntryId] ?? ""}
                      onChange={(e) =>
                        setCoverReasonByEntry((prev) => ({
                          ...prev,
                          [lesson.timetableEntryId]: e.target.value,
                        }))
                      }
                      className="min-w-[180px] flex-1 rounded-lg border border-line bg-white px-2.5 py-1.5 text-xs text-deep"
                    />

                    <button
                      type="button"
                      disabled={!selectedTeacherId || assignMutation.isPending}
                      onClick={() =>
                        assignMutation.mutate({
                          date,
                          timetableEntryId: lesson.timetableEntryId,
                          absentTeacherId: lesson.absentTeacherId,
                          coverTeacherId: selectedTeacherId,
                          status: "ASSIGNED",
                          reason:
                            coverReasonByEntry[lesson.timetableEntryId] ||
                            lesson.absenceReason ||
                            "Staff absence cover",
                          notifyTeacher: true,
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90 disabled:opacity-50"
                    >
                      <UserCheck className="size-3.5" aria-hidden="true" />
                      Assign cover
                    </button>

                    <button
                      type="button"
                      disabled={assignMutation.isPending}
                      onClick={() =>
                        assignMutation.mutate({
                          date,
                          timetableEntryId: lesson.timetableEntryId,
                          absentTeacherId: lesson.absentTeacherId,
                          coverTeacherId: null,
                          status: "NO_COVER_NEEDED",
                          reason:
                            coverReasonByEntry[lesson.timetableEntryId] ||
                            "Study period / combined class",
                          notifyTeacher: false,
                        })
                      }
                      className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
                    >
                      No cover needed
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex items-center gap-2">
          <History className="size-4 text-forest" aria-hidden="true" />
          <h3 className="text-sm font-semibold text-deep">
            Timetable Revision & Lock Audit Log
          </h3>
        </div>
        {changeLogs.length === 0 ? (
          <p className="mt-3 text-xs text-muted">No timetable changes logged yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-line">
            {changeLogs.map((log) => (
              <div
                key={log.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-deep">
                    {log.action} · {log.versionName}
                  </p>
                  <p className="text-muted">
                    {log.reason || "Routine schedule edit"} · By{" "}
                    {log.changedByName || "Admin"}
                  </p>
                </div>
                <span className="text-[11px] text-muted tabular-nums">
                  {String(log.changedAt || "").slice(0, 16).replace("T", " ")}
                </span>
              </div>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
