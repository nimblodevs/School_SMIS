import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock3,
  Search,
  ShieldCheck,
} from "lucide-react";
import { formatSchoolName } from "../../lib/formatSchoolName.js";
import { listAuditLogs } from "../../lib/auditApi.js";
import { listSchools } from "../../lib/schoolApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { LoadingState } from "../../components/ui/LoadingState.jsx";

const actions = [
  "CREATE",
  "UPDATE",
  "DELETE",
  "AUTH_LOGIN_SUCCESS",
  "AUTH_LOGIN_FAILED",
  "AUTH_REFRESH_TOKEN_REUSE",
  "AUTH_LOGOUT",
  "PASSWORD_CHANGED",
  "PASSWORD_CHANGE_FAILED",
  "ACCOUNT_LOCKED",
  "IMPERSONATION_STARTED",
  "IMPERSONATED_ACTION",
  "IMPERSONATION_ENDED",
  "PAYMENT_RECORDED",
  "PAYMENT_ALLOCATED",
  "PAYMENT_REFUNDED",
  "INVOICE_ISSUED",
  "PAYROLL_PROCESSED",
  "INVITE",
];

const inputClass =
  "w-full rounded-xl border border-line bg-white px-3 py-2.5 text-sm text-deep outline-none transition focus:border-forest focus:ring-2 focus:ring-mint";

function actionLabel(action) {
  return action
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function actionStyle(action) {
  if (action.includes("FAILED") || action.includes("REUSE")) {
    return "bg-rose-50 text-rose-700";
  }
  if (action.startsWith("CREATE") || action.includes("SUCCESS")) {
    return "bg-emerald-50 text-emerald-700";
  }
  if (action.startsWith("UPDATE") || action.includes("CHANGED")) {
    return "bg-sky-50 text-sky-700";
  }
  return "bg-mint/50 text-forest";
}

export function AuditLogsPage() {
  const actor = useAuth((state) => state.user);
  const isPlatformAdmin =
    actor?.role === "SUPER_ADMIN" && !actor.isImpersonated;
  const [schoolId, setSchoolId] = useState(
    () =>
      actor?.schoolId ||
      window.sessionStorage.getItem("schoolSmisSupportSchoolId") ||
      "",
  );
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const schoolQuery = useQuery({
    queryKey: ["schools", "audit-scope"],
    queryFn: () => listSchools({ page: 1, pageSize: 100, isActive: true }),
    enabled: isPlatformAdmin,
  });
  const selectedSchoolId = isPlatformAdmin ? schoolId : actor?.schoolId;
  const schools = schoolQuery.data?.data?.schools || [];
  const filters = { search, action, from, to, page, pageSize: 50 };
  const logsQuery = useQuery({
    queryKey: ["audit-logs", selectedSchoolId, filters],
    queryFn: ({ signal }) =>
      listAuditLogs(filters, selectedSchoolId, { signal }),
    enabled: Boolean(selectedSchoolId),
  });
  const data = logsQuery.data?.data;
  const logs = data?.logs || [];

  return (
    <div className="mx-auto w-full max-w-7xl space-y-6">
      <header className="relative overflow-hidden rounded-[2rem] bg-sidebar p-6 text-white shadow-xl sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
              <Activity aria-hidden="true" className="size-4" />
              Security &amp; governance
            </p>
            <h1 className="mt-2 text-3xl font-semibold tracking-tight">
              Audit trail
            </h1>
            <p className="mt-2 max-w-xl text-sm text-white/65">
              Review important account and school activity in one timeline.
            </p>
          </div>
          <div className="inline-flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.07] px-3.5 py-2.5 text-xs font-semibold text-white/80">
            <ShieldCheck
              aria-hidden="true"
              className="size-4 text-mint-strong"
            />
            Administrator view
          </div>
        </div>
      </header>

      {isPlatformAdmin ? (
        <label className="grid max-w-xl gap-1.5 text-xs font-semibold text-deep">
          School
          <select
            className={inputClass}
            value={schoolId}
            onChange={(event) => {
              setSchoolId(event.target.value);
              setPage(1);
              window.sessionStorage.setItem(
                "schoolSmisSupportSchoolId",
                event.target.value,
              );
            }}
            disabled={schoolQuery.isPending}
          >
            <option value="">Select a school</option>
            {schools.map((school) => (
              <option key={school.id} value={school.id}>
                {formatSchoolName(school.schoolName)} · {school.schoolCode}
              </option>
            ))}
          </select>
        </label>
      ) : null}

      <section className="overflow-hidden rounded-3xl border border-line/80 bg-white shadow-sm">
        <div className="grid gap-3 border-b border-line p-4 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1fr)_12rem_12rem_12rem] sm:p-5">
          <label className="relative">
            <span className="sr-only">Search audit logs</span>
            <Search
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted"
            />
            <input
              className={`${inputClass} pl-9`}
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
              placeholder="Search actor or record"
            />
          </label>
          <label className="grid gap-1 text-[10px] font-bold uppercase tracking-wide text-muted">
            Activity
            <select
              className={inputClass}
              value={action}
              onChange={(event) => {
                setAction(event.target.value);
                setPage(1);
              }}
            >
              <option value="">All activity</option>
              {actions.map((value) => (
                <option key={value} value={value}>
                  {actionLabel(value)}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-[10px] font-bold uppercase tracking-wide text-muted">
            From
            <input
              className={inputClass}
              type="date"
              value={from}
              max={to || undefined}
              onChange={(event) => {
                setFrom(event.target.value);
                setPage(1);
              }}
            />
          </label>
          <label className="grid gap-1 text-[10px] font-bold uppercase tracking-wide text-muted">
            To
            <input
              className={inputClass}
              type="date"
              value={to}
              min={from || undefined}
              onChange={(event) => {
                setTo(event.target.value);
                setPage(1);
              }}
            />
          </label>
        </div>

        {!selectedSchoolId ? (
          <p className="px-5 py-14 text-center text-sm text-muted">
            Select a school to view its audit trail.
          </p>
        ) : logsQuery.isPending ? (
          <LoadingState label="Loading audit activity…" />
        ) : logsQuery.error ? (
          <div className="m-4 rounded-2xl border border-error-border bg-error-soft p-5 text-sm text-error">
            <p role="alert">{logsQuery.error.message}</p>
            <button
              type="button"
              onClick={() => logsQuery.refetch()}
              className="mt-3 font-bold"
            >
              Try again
            </button>
          </div>
        ) : logs.length === 0 ? (
          <div className="px-5 py-14 text-center">
            <CalendarDays
              aria-hidden="true"
              className="mx-auto size-8 text-muted/50"
            />
            <p className="mt-3 text-sm font-semibold text-deep">
              No activity found
            </p>
            <p className="mt-1 text-xs text-muted">
              Adjust the filters or check again later.
            </p>
          </div>
        ) : (
          <div className="divide-y divide-line/70">
            {logs.map((log) => (
              <article
                key={log.id}
                className="grid gap-3 px-4 py-4 transition hover:bg-page/45 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-center sm:px-5"
              >
                <div className="flex min-w-0 items-start gap-3">
                  <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-xl bg-page text-forest">
                    <Activity aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${actionStyle(log.action)}`}
                      >
                        {actionLabel(log.action)}
                      </span>
                      <span className="text-xs font-semibold text-deep">
                        {log.entityType}
                      </span>
                    </div>
                    <p className="mt-1 truncate text-xs text-muted">
                      {log.actorName || "System"}{" "}
                      <span aria-hidden="true">·</span>{" "}
                      {log.entityId ? `Record ${log.entityId}` : "No record ID"}
                    </p>
                  </div>
                </div>
                <p className="inline-flex items-center gap-1.5 pl-12 text-[11px] text-muted sm:pl-0">
                  <Clock3 aria-hidden="true" className="size-3.5" />
                  {new Date(log.createdAt).toLocaleString()}
                </p>
              </article>
            ))}
          </div>
        )}

        {data && data.totalPages > 1 ? (
          <div className="flex items-center justify-between border-t border-line px-4 py-3 text-xs text-muted sm:px-5">
            <span>
              {data.total} event{data.total === 1 ? "" : "s"} · page {data.page}{" "}
              of {data.totalPages}
            </span>
            <div className="flex gap-2">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((current) => current - 1)}
                aria-label="Previous page"
                className="grid size-9 place-items-center rounded-lg border border-line text-deep disabled:opacity-40"
              >
                <ChevronLeft aria-hidden="true" className="size-4" />
              </button>
              <button
                type="button"
                disabled={page >= data.totalPages}
                onClick={() => setPage((current) => current + 1)}
                aria-label="Next page"
                className="grid size-9 place-items-center rounded-lg border border-line text-deep disabled:opacity-40"
              >
                <ChevronRight aria-hidden="true" className="size-4" />
              </button>
            </div>
          </div>
        ) : null}
      </section>
    </div>
  );
}
