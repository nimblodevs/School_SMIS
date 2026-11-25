import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Check, X } from "lucide-react";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  listAbsenceRequests,
  listAttendanceCorrections,
  reviewAbsenceRequest,
  reviewAttendanceCorrection,
} from "../../lib/attendanceApi.js";

export function RequestsAndCorrectionsTab({ user, schoolId }) {
  const queryClient = useQueryClient();
  const [statusFilter, setStatusFilter] = useState("PENDING");
  const canApprove =
    ["SUPER_ADMIN", "ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));

  const requestsQuery = useQuery({
    queryKey: ["attendance", "absence-requests", schoolId, statusFilter],
    queryFn: () =>
      listAbsenceRequests({
        schoolId,
        status: statusFilter === "ALL" ? undefined : statusFilter,
      }),
  });

  const correctionsQuery = useQuery({
    queryKey: ["attendance", "corrections", schoolId, statusFilter],
    queryFn: () =>
      listAttendanceCorrections({
        schoolId,
        status: statusFilter === "ALL" ? undefined : statusFilter,
      }),
  });

  const reviewReqMutation = useMutation({
    mutationFn: ({ id, decision }) =>
      reviewAbsenceRequest(id, { decision }, { schoolId, actor: user }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["attendance"] });
      notifySuccess("Absence request updated.");
    },
    onError: (err) => notifyError(err),
  });

  const reviewCorrMutation = useMutation({
    mutationFn: ({ id, decision }) =>
      reviewAttendanceCorrection(id, { decision }, { schoolId, actor: user }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: ["attendance"] });
      notifySuccess("Attendance correction updated.");
    },
    onError: (err) => notifyError(err),
  });

  const requests = requestsQuery.data || [];
  const corrections = correctionsQuery.data || [];

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-xs text-muted">
          Approved absence requests automatically mark matching open or submitted sessions as Excused.
        </p>
        <div className="flex items-center gap-1.5">
          {["PENDING", "APPROVED", "REJECTED", "ALL"].map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              className={`rounded-xl border px-3 py-1.5 text-xs font-semibold ${
                statusFilter === s
                  ? "border-forest bg-mint/45 text-forest"
                  : "border-line bg-surface text-muted hover:text-deep"
              }`}
            >
              {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-deep">
          Parent &amp; Staff Absence Requests
        </h2>
        <div className="mt-4 divide-y divide-line-soft">
          {requests.length === 0 ? (
            <p className="py-5 text-center text-xs text-muted">
              No absence requests match the current filter.
            </p>
          ) : (
            requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-deep">
                    {req.studentName} ·{" "}
                    <span className="font-normal text-muted tabular-nums">
                      {req.fromDate} to {req.toDate}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Reason: <strong className="text-deep">{req.reasonName}</strong> ·
                    Submitted by {req.submittedByName} · {req.status}
                  </p>
                  {req.details ? (
                    <p className="mt-1 text-xs text-deep">{req.details}</p>
                  ) : null}
                </div>

                {canApprove && req.status === "PENDING" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        reviewReqMutation.mutate({
                          id: req.id,
                          decision: "APPROVE",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-on-forest hover:bg-forest-dark"
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        reviewReqMutation.mutate({
                          id: req.id,
                          decision: "REJECT",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-error-border bg-error-soft px-3 py-1.5 text-xs font-semibold text-error"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                      Reject
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-deep">
          Locked-Register Correction Requests
        </h2>
        <div className="mt-4 divide-y divide-line-soft">
          {corrections.length === 0 ? (
            <p className="py-5 text-center text-xs text-muted">
              No correction requests match the current filter.
            </p>
          ) : (
            corrections.map((corr) => (
              <div
                key={corr.id}
                className="flex flex-wrap items-start justify-between gap-3 py-3.5 first:pt-1 last:pb-1"
              >
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-deep">
                    {corr.studentName} ·{" "}
                    <span className="font-normal text-muted tabular-nums">
                      {corr.streamLabel} · {corr.date}
                    </span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">
                    Change:{" "}
                    <strong className="text-deep">
                      {corr.oldStatus} → {corr.newStatus}
                    </strong>{" "}
                    · Requested by {corr.requestedByName || "Teacher"} ·{" "}
                    {corr.status}
                  </p>
                  <p className="mt-1 text-xs text-deep">{corr.reason}</p>
                </div>

                {canApprove && corr.status === "PENDING" ? (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        reviewCorrMutation.mutate({
                          id: corr.id,
                          decision: "APPROVE",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-1.5 text-xs font-semibold text-on-forest hover:bg-forest-dark"
                    >
                      <Check aria-hidden="true" className="size-3.5" />
                      Approve
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        reviewCorrMutation.mutate({
                          id: corr.id,
                          decision: "REJECT",
                        })
                      }
                      className="inline-flex items-center gap-1 rounded-xl border border-error-border bg-error-soft px-3 py-1.5 text-xs font-semibold text-error"
                    >
                      <X aria-hidden="true" className="size-3.5" />
                      Reject
                    </button>
                  </div>
                ) : null}
              </div>
            ))
          )}
        </div>
      </section>
    </div>
  );
}
