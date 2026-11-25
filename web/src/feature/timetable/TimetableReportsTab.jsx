import { useQuery } from "@tanstack/react-query";
import { AlertTriangle } from "lucide-react";
import { getTimetableReports } from "../../lib/timetableApi.js";
import { WEEKDAY_OPTIONS } from "./timetableConstants.js";

export function TimetableReportsTab({ schoolId, selectedTermId, selectedVersionId, settings }) {
  const reportsQuery = useQuery({
    queryKey: ["timetable", "reports", schoolId, selectedTermId, selectedVersionId],
    queryFn: () =>
      getTimetableReports({
        schoolId,
        termId: selectedTermId || undefined,
        versionId: selectedVersionId || undefined,
      }),
  });

  const data = reportsQuery.data;
  const summary = data?.summary;
  const teacherLoads = data?.teacherLoads || [];
  const roomUtilization = data?.roomUtilization || [];
  const unplaced = data?.unplacedAllocations || [];
  const days = settings?.daysOfWeek || ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

  if (reportsQuery.isLoading) {
    return (
      <div className="rounded-2xl border border-line bg-surface p-6 text-sm text-muted">
        Loading timetable analytics…
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-muted">Scheduled Lessons</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {summary?.totalScheduledLessons ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {data?.version ? `${data.version.name} · ${data.version.status}` : "No active version"}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-muted">Hard Conflicts</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {summary?.hardConflictCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {summary?.softWarningCount ?? 0} soft guideline warnings
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-muted">Unplaced Allocations</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {summary?.unplacedAllocationCount ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">Subjects still needing slots</p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs text-muted">Cover Assignments</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {summary?.assignedSubstitutions ?? 0}
          </p>
          <p className="mt-0.5 text-[11px] text-muted">
            {summary?.pendingSubstitutions ?? 0} pending cover requests
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h3 className="text-sm font-semibold text-deep">Teacher Weekly & Daily Load</h3>
        <p className="mt-0.5 text-xs text-muted">
          Max daily guideline: {settings?.maxLessonsPerTeacherPerDay ?? 6} lessons/day
        </p>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-line text-[11px] font-semibold uppercase tracking-wide text-muted">
                <th className="py-2 pr-3">Teacher</th>
                <th className="px-2 py-2 text-right">Weekly</th>
                {days.map((d) => {
                  const opt = WEEKDAY_OPTIONS.find((w) => w.value === d);
                  return (
                    <th key={d} className="px-2 py-2 text-right">
                      {opt?.short || d.slice(0, 3)}
                    </th>
                  );
                })}
                <th className="px-2 py-2 text-right">Covers</th>
                <th className="pl-2 py-2 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {teacherLoads.map((row) => (
                <tr key={row.teacherId}>
                  <td className="py-2.5 pr-3">
                    <div className="font-medium text-deep">{row.teacherName}</div>
                    <div className="text-[11px] text-muted">{row.employeeNumber}</div>
                  </td>
                  <td className="px-2 py-2.5 text-right font-semibold text-deep tabular-nums">
                    {row.weeklyLessons}
                  </td>
                  {days.map((d) => (
                    <td key={d} className="px-2 py-2.5 text-right text-muted tabular-nums">
                      {row.byDay?.[d] ?? 0}
                    </td>
                  ))}
                  <td className="px-2 py-2.5 text-right text-muted tabular-nums">
                    {row.assignedCovers}
                  </td>
                  <td className="pl-2 py-2.5 text-right">
                    {row.exceedsMaxDaily ? (
                      <span className="inline-flex items-center gap-1 font-medium text-amber-700">
                        <AlertTriangle className="size-3.5" aria-hidden="true" />
                        Over daily cap
                      </span>
                    ) : (
                      <span className="text-forest font-medium">Balanced</span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-deep">Room Utilization</h3>
          <div className="mt-3 divide-y divide-line">
            {roomUtilization.map((room) => (
              <div key={room.roomId} className="flex items-center justify-between gap-3 py-2.5 text-xs">
                <div>
                  <p className="font-medium text-deep">{room.name}</p>
                  <p className="text-muted">
                    {room.type}
                    {room.capacity ? ` · ${room.capacity} seats` : ""}
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <p className="font-semibold text-deep">{room.utilizationPercent}%</p>
                  <p className="text-[11px] text-muted">
                    {room.bookedSlots} / {room.totalAvailableSlots} slots
                  </p>
                </div>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h3 className="text-sm font-semibold text-deep">Unplaced Subject Allocations</h3>
          {unplaced.length === 0 ? (
            <p className="mt-3 text-xs text-forest font-medium">
              All subject allocations for this term are fully scheduled.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-line">
              {unplaced.map((item) => (
                <div
                  key={item.allocationId}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-medium text-deep">
                      {item.streamLabel} · {item.subjectName}
                    </p>
                    <p className="text-muted">{item.teacherName}</p>
                  </div>
                  <div className="text-right tabular-nums">
                    <p className="font-semibold text-amber-700">
                      {item.remainingLessons} remaining
                    </p>
                    <p className="text-[11px] text-muted">
                      {item.placedLessons} / {item.requiredLessons} placed
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
