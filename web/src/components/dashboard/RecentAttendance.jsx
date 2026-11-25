import {
  AlertCircle,
  ArrowRight,
  CalendarCheck2,
  RefreshCw,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn.js";

const countFormatter = new Intl.NumberFormat("en-US");
const dateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});
const timeFormatter = new Intl.DateTimeFormat("en-US", {
  hour: "numeric",
  minute: "2-digit",
});

function formatCount(value) {
  return countFormatter.format(Number(value ?? 0));
}

function formatIsoDate(dateString) {
  if (!dateString) return "Today";
  const parsed = new Date(`${dateString}T00:00:00.000Z`);
  if (Number.isNaN(parsed.getTime())) return dateString;
  return dateFormatter.format(parsed);
}

function formatMarkedTime(timestamp) {
  if (!timestamp) return null;
  const parsed = new Date(timestamp);
  if (Number.isNaN(parsed.getTime())) return null;
  return timeFormatter.format(parsed);
}

function AttendanceBar({
  label,
  presentCount = 0,
  absentCount = 0,
  lateCount = 0,
  excusedCount = 0,
  totalMarked = 0,
}) {
  const total = Math.max(
    1,
    totalMarked || presentCount + absentCount + lateCount + excusedCount,
  );
  const presentWidth = (presentCount / total) * 100;
  const otherPresentCount = lateCount + excusedCount;
  const otherWidth = (otherPresentCount / total) * 100;
  const absentWidth = (absentCount / total) * 100;

  return (
    <div
      role="img"
      aria-label={`${label}: ${presentCount} present, ${absentCount} absent out of ${totalMarked} marked learners`}
      className="flex h-2.5 w-full overflow-hidden rounded-full bg-line-soft"
    >
      {presentCount > 0 ? (
        <div
          className="h-full bg-forest transition-[width] duration-200"
          style={{ width: `${presentWidth}%` }}
        />
      ) : null}
      {otherPresentCount > 0 ? (
        <div
          className="h-full bg-muted/45 transition-[width] duration-200"
          style={{ width: `${otherWidth}%` }}
        />
      ) : null}
      {absentCount > 0 ? (
        <div
          className="h-full bg-error transition-[width] duration-200"
          style={{ width: `${absentWidth}%` }}
        />
      ) : null}
    </div>
  );
}

function AttendanceSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading recent attendance"
      className="divide-y divide-line-soft"
    >
      {[0, 1, 2].map((row) => (
        <div
          key={row}
          className="grid gap-3 py-4 first:pt-0 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(14rem,1.2fr)] sm:items-center"
        >
          <div className="space-y-2">
            <div className="h-4 w-36 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-44 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="space-y-2">
            <div className="h-2.5 w-full rounded-full bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="flex justify-between gap-4">
              <div className="h-3 w-28 rounded bg-soft animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-12 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}

export function RecentAttendance({
  attendance,
  selectedBranch,
  user,
  hasSchool = true,
  isLoading = false,
  isError = false,
  errorMessage = "",
  onRetry,
  onRefresh,
  isRefreshing = false,
  className = "",
}) {
  const role = user?.role;
  const modulePermissions = user?.modulePermissions || [];
  const canViewStudents =
    ["ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER", "SUPER_ADMIN"].includes(
      role,
    ) ||
    (role === "STAFF" && modulePermissions.includes("STUDENTS"));
  const canOpenAttendance =
    ["ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER", "SUPER_ADMIN"].includes(
      role,
    ) ||
    (role === "STAFF" && modulePermissions.includes("ATTENDANCE"));

  const totals = attendance?.totals ?? {
    totalMarked: 0,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    excusedCount: 0,
    presentRate: 0,
    absentRate: 0,
  };
  const groups = Array.isArray(attendance?.groups) ? attendance.groups : [];
  const hasRecordsToday = totals.totalMarked > 0 && groups.length > 0;
  const dateLabel = formatIsoDate(attendance?.date);
  const latestRecordedLabel = attendance?.latestRecordedDate
    ? formatIsoDate(attendance.latestRecordedDate)
    : null;

  return (
    <section
      aria-label="Recent attendance"
      className={cn(
        "rounded-2xl border border-line bg-surface p-5 sm:p-6",
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-line-soft pb-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
            <h2 className="text-base font-semibold text-deep">
              Recent attendance
            </h2>
            <span className="text-xs text-muted tabular-nums">
              {dateLabel}
            </span>
          </div>
          <p className="mt-1 text-xs leading-5 text-muted">
            Today&apos;s attendance summary by class stream
            {selectedBranch ? ` · ${selectedBranch.name}` : ""}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-4">
          {hasRecordsToday ? (
            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <span className="inline-flex items-center gap-1.5 font-medium text-deep">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-[3px] bg-forest"
                />
                <span>{formatCount(totals.presentCount)} Present</span>
              </span>
              <span className="inline-flex items-center gap-1.5 font-medium text-deep">
                <span
                  aria-hidden="true"
                  className="size-2.5 rounded-[3px] bg-error"
                />
                <span>{formatCount(totals.absentCount)} Absent</span>
              </span>
              {totals.lateCount + totals.excusedCount > 0 ? (
                <span className="inline-flex items-center gap-1.5 text-muted">
                  <span
                    aria-hidden="true"
                    className="size-2.5 rounded-[3px] bg-muted/45"
                  />
                  <span>
                    {formatCount(totals.lateCount + totals.excusedCount)} Late /
                    Excused
                  </span>
                </span>
              ) : null}
            </div>
          ) : null}

          {onRefresh && hasSchool ? (
            <button
              type="button"
              onClick={onRefresh}
              disabled={isRefreshing || isLoading}
              className="inline-flex min-h-9 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              <RefreshCw
                aria-hidden="true"
                className={cn("size-3.5", isRefreshing ? "animate-spin" : "")}
              />
              {isRefreshing ? "Refreshing…" : "Refresh"}
            </button>
          ) : null}
          {canOpenAttendance && hasSchool ? (
            <Link
              to="/attendance"
              className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
            >
              Open attendance
              <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          ) : null}
        </div>
      </div>

      <div className="pt-4">
        {!hasSchool && !isLoading ? (
          <div className="flex flex-col items-start justify-between gap-3 py-2 sm:flex-row sm:items-center">
            <div>
              <p className="text-sm font-semibold text-deep">
                No school selected
              </p>
              <p className="mt-1 text-xs leading-5 text-muted">
                Select or onboard a school to review today&apos;s attendance
                summary.
              </p>
            </div>
          </div>
        ) : isLoading ? (
          <AttendanceSkeleton />
        ) : isError ? (
          <div
            role="alert"
            className="flex flex-col items-start justify-between gap-4 rounded-xl border border-error-border bg-error-soft p-4 sm:flex-row sm:items-center"
          >
            <div className="flex items-start gap-3">
              <AlertCircle
                aria-hidden="true"
                className="mt-0.5 size-5 shrink-0 text-error"
              />
              <div>
                <p className="text-sm font-semibold text-error">
                  Unable to load today&apos;s attendance
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {errorMessage ||
                    "Check your connection or attendance permissions and try again."}
                </p>
              </div>
            </div>
            {onRetry ? (
              <button
                type="button"
                onClick={onRetry}
                className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-error-border bg-surface px-4 py-2 text-xs font-semibold text-error transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-error focus-visible:outline-none"
              >
                Try again
              </button>
            ) : null}
          </div>
        ) : !hasRecordsToday ? (
          <div className="flex flex-col items-start justify-between gap-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <CalendarCheck2 aria-hidden="true" className="size-[18px]" />
              </span>
              <div>
                <p className="text-sm font-semibold text-deep">
                  No attendance marked yet today
                </p>
                <p className="mt-1 text-xs leading-5 text-muted tabular-nums">
                  {attendance?.activeEnrolledCount > 0
                    ? `${formatCount(attendance.activeEnrolledCount)} active learners enrolled`
                    : "Attendance records will appear here once roll call begins"}
                  {latestRecordedLabel
                    ? ` · Latest recorded session: ${latestRecordedLabel}`
                    : ""}
                </p>
              </div>
            </div>
            {canViewStudents ? (
              <Link
                to="/students"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                View learner directory
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
          </div>
        ) : (
          <div className="space-y-4">
            <div className="rounded-xl bg-soft/75 px-4 py-3.5">
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,1.25fr)] sm:items-center">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-muted">
                    {selectedBranch ? selectedBranch.name : "Today's overall"}
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-deep tabular-nums">
                    {formatCount(totals.totalMarked)} learners marked across{" "}
                    {formatCount(groups.length)}{" "}
                    {groups.length === 1 ? "stream" : "streams"}
                  </p>
                </div>
                <div>
                  <AttendanceBar
                    label={selectedBranch ? selectedBranch.name : "Overall"}
                    presentCount={totals.presentCount}
                    absentCount={totals.absentCount}
                    lateCount={totals.lateCount}
                    excusedCount={totals.excusedCount}
                    totalMarked={totals.totalMarked}
                  />
                  <div className="mt-2 flex items-center justify-between gap-3 text-xs tabular-nums">
                    <span className="text-muted">
                      <span className="font-semibold text-forest">
                        {formatCount(totals.presentCount)} Present
                      </span>
                      <span aria-hidden="true"> · </span>
                      <span
                        className={cn(
                          "font-semibold",
                          totals.absentCount > 0 ? "text-error" : "text-muted",
                        )}
                      >
                        {formatCount(totals.absentCount)} Absent
                      </span>
                    </span>
                    <span className="font-semibold text-deep">
                      {totals.presentRate}% present
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <ul className="divide-y divide-line-soft">
              {groups.map((item) => {
                const markedTime = formatMarkedTime(item.lastMarkedAt);
                return (
                  <li
                    key={item.id}
                    className="grid gap-3 py-3.5 first:pt-1 last:pb-0 sm:grid-cols-[minmax(0,1fr)_minmax(15rem,1.25fr)] sm:items-center"
                  >
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-deep">
                        {item.label}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-muted tabular-nums">
                        {formatCount(item.totalMarked)} marked
                        {item.branchName && !selectedBranch
                          ? ` · ${item.branchName}`
                          : ""}
                        {markedTime ? ` · Updated ${markedTime}` : ""}
                      </p>
                    </div>

                    <div>
                      <AttendanceBar
                        label={item.label}
                        presentCount={item.presentCount}
                        absentCount={item.absentCount}
                        lateCount={item.lateCount}
                        excusedCount={item.excusedCount}
                        totalMarked={item.totalMarked}
                      />
                      <div className="mt-1.5 flex items-center justify-between gap-3 text-xs tabular-nums">
                        <span className="text-muted">
                          <span className="font-medium text-forest">
                            {formatCount(item.presentCount)} Present
                          </span>
                          <span aria-hidden="true"> · </span>
                          <span
                            className={cn(
                              "font-medium",
                              item.absentCount > 0
                                ? "text-error"
                                : "text-muted",
                            )}
                          >
                            {formatCount(item.absentCount)} Absent
                          </span>
                        </span>
                        <span className="font-semibold text-deep">
                          {item.presentRate}%
                        </span>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </div>
    </section>
  );
}
