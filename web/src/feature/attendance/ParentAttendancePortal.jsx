import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Send } from "lucide-react";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  createParentChildAbsenceRequest,
  getParentAttendanceOverview,
  getParentChildAttendance,
  listParentChildAbsenceRequests,
} from "../../lib/attendanceApi.js";

export function ParentAttendancePortal({ user, schoolId }) {
  const queryClient = useQueryClient();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [fromDate, setFromDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [toDate, setToDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [reasonId, setReasonId] = useState("");
  const [details, setDetails] = useState("");

  const overviewQuery = useQuery({
    queryKey: ["attendance", "parent-overview", schoolId, user?.id],
    queryFn: () => getParentAttendanceOverview({ schoolId, actor: user }),
  });

  const children = overviewQuery.data?.children || [];
  const reasons = overviewQuery.data?.reasons || [];
  const effectiveChildId = selectedChildId || children[0]?.id || "";
  const effectiveReasonId = reasonId || reasons[0]?.id || "";

  const historyQuery = useQuery({
    queryKey: ["attendance", "parent-child-history", schoolId, effectiveChildId],
    queryFn: () => getParentChildAttendance(effectiveChildId, { schoolId }),
    enabled: Boolean(effectiveChildId),
  });

  const requestsQuery = useQuery({
    queryKey: ["attendance", "parent-child-requests", schoolId, effectiveChildId],
    queryFn: () => listParentChildAbsenceRequests(effectiveChildId, { schoolId }),
    enabled: Boolean(effectiveChildId),
  });

  const submitMutation = useMutation({
    mutationFn: () =>
      createParentChildAbsenceRequest(
        effectiveChildId,
        {
          fromDate,
          toDate,
          reasonId: effectiveReasonId,
          details: details.trim() || null,
        },
        { schoolId, actor: user },
      ),
    onSuccess: () => {
      setDetails("");
      void queryClient.invalidateQueries({
        queryKey: ["attendance", "parent-child-requests"],
      });
      notifySuccess("Absence request submitted for review.");
    },
    onError: (err) => notifyError(err),
  });

  const summary = historyQuery.data?.summary;
  const records = historyQuery.data?.records || [];
  const requests = requestsQuery.data || [];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-deep">
              Child Attendance Portal
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              Review term attendance records and submit advance absence or medical excuse notices.
            </p>
          </div>
          {children.length > 0 ? (
            <label className="flex items-center gap-2 text-xs font-medium text-muted">
              <span>Learner</span>
              <select
                value={effectiveChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className="rounded-xl border border-line bg-page px-3 py-2 text-sm font-semibold text-deep"
              >
                {children.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.fullName}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </section>

      {summary ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Attendance Rate</p>
            <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
              {summary.attendancePercent}%
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Present</p>
            <p className="mt-1 text-2xl font-bold text-forest tabular-nums">
              {summary.present}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Excused / Late</p>
            <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
              {summary.excused} / {summary.late}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Absent</p>
            <p className="mt-1 text-2xl font-bold text-error tabular-nums">
              {summary.absent}
            </p>
          </div>
        </div>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-deep">
            Submit Absence / Excuse Notice
          </h2>
          <div className="mt-4 space-y-3">
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="block space-y-1 text-xs font-medium text-muted">
                <span>From Date</span>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => setFromDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
                />
              </label>
              <label className="block space-y-1 text-xs font-medium text-muted">
                <span>To Date</span>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => setToDate(e.target.value)}
                  className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
                />
              </label>
            </div>
            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Reason</span>
              <select
                value={effectiveReasonId}
                onChange={(e) => setReasonId(e.target.value)}
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
              >
                {reasons.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Details</span>
              <textarea
                rows={3}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder="Share relevant details for the class teacher or office…"
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
              />
            </label>
            <button
              type="button"
              disabled={!effectiveChildId || !effectiveReasonId || submitMutation.isPending}
              onClick={() => submitMutation.mutate()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
            >
              <Send aria-hidden="true" className="size-3.5" />
              {submitMutation.isPending ? "Submitting…" : "Submit Absence Request"}
            </button>
          </div>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-deep">
            Submitted Requests
          </h2>
          <div className="mt-3 divide-y divide-line-soft">
            {requests.length === 0 ? (
              <p className="py-6 text-center text-xs text-muted">
                No absence requests submitted yet.
              </p>
            ) : (
              requests.map((req) => (
                <div key={req.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-deep tabular-nums">
                      {req.fromDate} – {req.toDate}
                    </span>
                    <span className="font-semibold text-muted">{req.status}</span>
                  </div>
                  <p className="mt-0.5 text-muted">
                    {req.reasonName}
                    {req.details ? ` · ${req.details}` : ""}
                  </p>
                </div>
              ))
            )}
          </div>
        </section>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-deep">
          Daily Attendance History
        </h2>
        <div className="mt-3 divide-y divide-line-soft">
          {records.length === 0 ? (
            <p className="py-6 text-center text-xs text-muted">
              No daily attendance records recorded yet.
            </p>
          ) : (
            records.map((rec) => (
              <div
                key={rec.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-deep tabular-nums">
                    {rec.date} · {rec.streamLabel}
                  </p>
                  <p className="text-muted">
                    {rec.reasonName ? `${rec.reasonName} · ` : ""}
                    {rec.note || "Regular roll call"}
                  </p>
                </div>
                <span className="font-semibold text-deep">
                  {rec.status.replaceAll("_", " ")}
                </span>
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
