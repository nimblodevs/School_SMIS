import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { AlertTriangle, CheckCircle2, Play, RefreshCw } from "lucide-react";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  getRecentAttendanceSummary,
  listAttendanceAlerts,
  runAttendanceFollowUpAlerts,
  updateAttendanceAlertStatus,
} from "../../lib/attendanceApi.js";
import { cn } from "../../lib/cn.js";

const ALERT_TYPE_LABELS = {
  UNSUBMITTED_SESSION: "Unsubmitted session",
  CONSECUTIVE_ABSENCE: "Consecutive absences",
  CHRONIC_ABSENCE: "Chronic absence",
};

export function AttendanceOverviewTab({ user, schoolId, selectedDate }) {
  const queryClient = useQueryClient();
  const canRunCheck =
    ["SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));

  const summaryQuery = useQuery({
    queryKey: ["attendance", "overview-summary", schoolId, selectedDate],
    queryFn: () => getRecentAttendanceSummary({ schoolId, date: selectedDate }),
  });

  const alertsQuery = useQuery({
    queryKey: ["attendance", "alerts", schoolId],
    queryFn: () => listAttendanceAlerts({ schoolId }),
  });

  const runCheckMutation = useMutation({
    mutationFn: () =>
      runAttendanceFollowUpAlerts({ date: selectedDate }, { schoolId }),
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: ["attendance"] });
      notifySuccess(
        data?.generatedCount > 0
          ? `Follow-up check raised ${data.generatedCount} new alert(s).`
          : "Follow-up check completed — no new alerts raised.",
      );
    },
    onError: (err) => notifyError(err),
  });

  const statusMutation = useMutation({
    mutationFn: ({ alertId, status }) =>
      updateAttendanceAlertStatus(alertId, { status }, { schoolId }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["attendance", "alerts"] });
      notifySuccess("Alert updated.");
    },
    onError: (err) => notifyError(err),
  });

  const summary = summaryQuery.data;
  const totals = summary?.totals || {
    totalMarked: 0,
    presentCount: 0,
    absentCount: 0,
    lateCount: 0,
    excusedCount: 0,
    presentRate: 0,
  };
  const alerts = alertsQuery.data || [];
  const openAlerts = alerts.filter((a) => a.status === "OPEN");

  return (
    <div className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Present Rate</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {totals.presentRate}%
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {totals.presentCount} of {totals.totalMarked} marked
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Absent Today</p>
          <p className="mt-1 text-2xl font-bold text-error tabular-nums">
            {totals.absentCount}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {totals.lateCount} late · {totals.excusedCount} excused / early
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Streams Marked</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {summary?.groups?.length || 0}
          </p>
          <p className="mt-1 text-xs text-muted tabular-nums">
            {summary?.activeEnrolledCount || 0} active learners
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Open Alerts</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {openAlerts.length}
          </p>
          <p className="mt-1 text-xs text-muted">
            Follow-ups &amp; unsubmitted sessions
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-4">
          <div>
            <h2 className="text-base font-semibold text-deep">
              Attendance Follow-up Alerts
            </h2>
            <p className="mt-0.5 text-xs text-muted">
              Automated detection for unsubmitted registers, consecutive unexcused absences, and chronic absence thresholds.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => void alertsQuery.refetch()}
              className="inline-flex items-center gap-1.5 rounded-xl border border-line bg-page px-3 py-1.5 text-xs font-semibold text-deep hover:bg-soft"
            >
              <RefreshCw aria-hidden="true" className="size-3.5" />
              Refresh
            </button>
            {canRunCheck ? (
              <button
                type="button"
                onClick={() => runCheckMutation.mutate()}
                disabled={runCheckMutation.isPending}
                className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-3.5 py-1.5 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
              >
                <Play aria-hidden="true" className="size-3.5" />
                {runCheckMutation.isPending ? "Checking…" : "Run Daily Check"}
              </button>
            ) : null}
          </div>
        </div>

        <div className="mt-4 divide-y divide-line-soft">
          {alerts.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No attendance alerts recorded.
            </p>
          ) : (
            alerts.map((alert) => (
              <div
                key={alert.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2 text-xs">
                    {alert.status === "RESOLVED" ? (
                      <CheckCircle2 aria-hidden="true" className="size-4 text-forest" />
                    ) : (
                      <AlertTriangle
                        aria-hidden="true"
                        className={cn(
                          "size-4",
                          alert.status === "OPEN" ? "text-error" : "text-amber-600",
                        )}
                      />
                    )}
                    <span className="font-semibold text-deep">
                      {ALERT_TYPE_LABELS[alert.type] || alert.type}
                    </span>
                    <span className="text-muted tabular-nums">
                      {alert.date} · {alert.status}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-deep">{alert.message}</p>
                </div>

                <div className="flex items-center gap-2">
                  {alert.status === "OPEN" ? (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({
                          alertId: alert.id,
                          status: "ACKNOWLEDGED",
                        })
                      }
                      className="rounded-xl border border-line bg-page px-3 py-1.5 text-xs font-semibold text-deep hover:bg-soft"
                    >
                      Acknowledge
                    </button>
                  ) : null}
                  {alert.status !== "RESOLVED" ? (
                    <button
                      type="button"
                      onClick={() =>
                        statusMutation.mutate({
                          alertId: alert.id,
                          status: "RESOLVED",
                        })
                      }
                      className="rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-on-forest hover:bg-forest-dark"
                    >
                      Resolve
                    </button>
                  ) : null}
                </div>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
