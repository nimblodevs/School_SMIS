import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Clock3,
  ChevronDown,
  Search,
  ShieldCheck,
  ShieldAlert,
  UsersRound,
  X,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { listAuditLogs } from "../../lib/auditApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { InputField } from "../../components/ui/InputField.jsx";
import { DatePicker } from "../../components/ui/DatePicker.jsx";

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
  "h-12 w-full rounded-xl border border-line bg-white px-3.5 text-sm text-deep outline-none transition hover:border-forest/40 focus:border-forest focus:ring-4 focus:ring-mint/50";

function actionLabel(action) {
  return action
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function actionStyle(action) {
  if (
    action.includes("FAILED") ||
    action.includes("REUSE") ||
    action.includes("LOCKED")
  ) {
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
  const [search, setSearch] = useState("");
  const [action, setAction] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(10);
  const [supportSchoolId, setSupportSchoolId] = useState(
    () => window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
  );
  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const handleSupportScopeChange = () => {
      setSupportSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
      setPage(1);
    };
    window.addEventListener(
      "schoolSmisSupportScopeChanged",
      handleSupportScopeChange,
    );
    return () =>
      window.removeEventListener(
        "schoolSmisSupportScopeChanged",
        handleSupportScopeChange,
      );
  }, [isPlatformAdmin]);
  const selectedSchoolId = actor?.schoolId || (isPlatformAdmin ? supportSchoolId : "");
  const filters = { search, action, from, to, page, pageSize };
  const logsQuery = useQuery({
    queryKey: ["audit-logs", selectedSchoolId, filters],
    queryFn: ({ signal }) =>
      listAuditLogs(filters, selectedSchoolId, { signal }),
    enabled: Boolean(selectedSchoolId),
  });
  const data = logsQuery.data?.data;
  const logs = data?.logs || [];
  const hasActiveFilters = Boolean(search || action || from || to);
  const securityEvents = logs.filter(
    (log) =>
      log.action.includes("FAILED") ||
      log.action.includes("LOCKED") ||
      log.action.includes("REUSE"),
  ).length;
  const activeActors = new Set(
    logs.map((log) => log.actorName).filter(Boolean),
  ).size;
  const activityTypes = new Set(logs.map((log) => log.entityType)).size;
  const summaryCards = [
    {
      label: "Matching events",
      value: data?.total,
      detail: "For current filters",
      Icon: Activity,
      iconClass: "bg-mint text-forest",
    },
    {
      label: "Security alerts",
      value: securityEvents,
      detail: "On this page",
      Icon: ShieldAlert,
      iconClass: "bg-rose-50 text-rose-700",
    },
    {
      label: "Active actors",
      value: activeActors,
      detail: "On this page",
      Icon: UsersRound,
      iconClass: "bg-sky-50 text-sky-700",
    },
    {
      label: "Record types",
      value: activityTypes,
      detail: "On this page",
      Icon: CheckCircle2,
      iconClass: "bg-emerald-50 text-emerald-700",
    },
  ];

  return (
    <PageContainer width="wide" className="space-y-5">
      <header className="relative overflow-hidden rounded-[1.75rem] bg-sidebar p-5 text-white shadow-xl sm:px-7 sm:py-5">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -right-12 -top-24 size-80 rounded-full bg-mint-strong/10 blur-3xl"
        />
        <div className="relative flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-mint-strong">
              <Activity aria-hidden="true" className="size-4" />
              Security &amp; governance
            </p>
            <h1 className="mt-1.5 text-2xl font-semibold tracking-tight sm:text-3xl">
              Audit trail
            </h1>
            <p className="mt-1.5 max-w-xl text-sm leading-5 text-white/65">
              Review important account and school activity in one timeline.
            </p>
          </div>
          <div className="inline-flex w-fit items-center gap-2 rounded-xl border border-white/10 bg-white/[0.07] px-3.5 py-2.5 text-xs font-semibold text-white/80">
            <ShieldCheck
              aria-hidden="true"
              className="size-4 text-mint-strong"
            />
            Administrator view
          </div>
        </div>
      </header>

      <section
        aria-label="Audit activity summary"
        className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4"
      >
        {summaryCards.map(({ label, value, detail, Icon, iconClass }) => (
          <article
            key={label}
            className="flex items-center gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)]"
          >
            <span className={`grid size-10 shrink-0 place-items-center rounded-xl ${iconClass}`}>
              <Icon aria-hidden="true" className="size-[18px]" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-[11px] font-semibold text-muted">{label}</p>
              <p className="mt-0.5 text-xl font-semibold tracking-tight text-deep">
                {logsQuery.isPending || value === undefined
                  ? "—"
                  : value.toLocaleString()}
              </p>
              <p className="mt-0.5 truncate text-[10px] text-muted">{detail}</p>
            </div>
          </article>
        ))}
      </section>

      <section className="overflow-visible rounded-3xl border border-line/80 bg-white shadow-[0_18px_50px_-38px_rgba(13,47,34,0.45)]">
        <div className="border-b border-line bg-soft/50 p-4 sm:p-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-deep">Activity register</h2>
              <p className="mt-1 text-xs text-muted">
                Search, filter, and review recent account and school activity.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {hasActiveFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setAction("");
                    setFrom("");
                    setTo("");
                    setPage(1);
                  }}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-lg px-3 text-xs font-semibold text-forest transition hover:bg-mint/40 sm:min-h-9"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Clear filters
                </button>
              ) : null}
              <span className="inline-flex items-center gap-2 rounded-full border border-line bg-white px-3 py-1.5 text-xs font-semibold text-deep">
                <span className="size-1.5 rounded-full bg-forest" />
                {logsQuery.isPending
                  ? "Loading…"
                  : `${data?.total || 0} events`}
              </span>
            </div>
          </div>
          <div className="grid grid-cols-1 items-start gap-3 sm:grid-cols-2 xl:grid-cols-[minmax(14rem,1.5fr)_minmax(11rem,1fr)_minmax(10rem,0.8fr)_minmax(10rem,0.8fr)]">
            <InputField
              label="Search audit logs"
              type="search"
              icon={Search}
              className="h-12"
              floatingLabel
              value={search}
              onChange={(event) => {
                setSearch(event.target.value);
                setPage(1);
              }}
            />
            <label className="relative block">
              <select
                className={`${inputClass} appearance-none px-3.5 pr-10`}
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
              <span className="pointer-events-none absolute -top-2 left-3 z-10 bg-white px-1 text-[11px] font-semibold text-muted">
                Activity
              </span>
              <ChevronDown
                aria-hidden="true"
                className="pointer-events-none absolute right-3.5 top-1/2 size-4 -translate-y-1/2 text-muted"
              />
            </label>
            <DatePicker
              label="From"
              name="auditFromDate"
              value={from}
              onChange={(value) => {
                setFrom(value);
                setPage(1);
              }}
              maxDate={to || new Date().toISOString().slice(0, 10)}
              compact
              floatingLabel
              controlClassName="h-12 rounded-xl px-3.5 shadow-none hover:border-forest/40"
            />
            <DatePicker
              label="To"
              name="auditToDate"
              value={to}
              onChange={(value) => {
                setTo(value);
                setPage(1);
              }}
              minDate={from || undefined}
              maxDate={new Date().toISOString().slice(0, 10)}
              compact
              floatingLabel
              calendarAlignment="right"
              controlClassName="h-12 rounded-xl px-3.5 shadow-none hover:border-forest/40"
            />
          </div>
        </div>

        {!selectedSchoolId ? (
          <p className="px-5 py-14 text-center text-sm text-muted">
            Choose a school in the top navigation to view its audit trail.
          </p>
        ) : logsQuery.isPending ? (
          <LoadingState label="Loading audit activity…" />
        ) : logsQuery.isError ? (
          <RetryState
            label="Audit trail unavailable"
            onRetry={() => logsQuery.refetch()}
          />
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
          <>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[48rem] border-collapse text-left">
                <thead>
                  <tr className="border-b border-line bg-page/70">
                    {["Activity", "Record", "Performed by", "Date and time"].map(
                      (heading) => (
                        <th
                          key={heading}
                          scope="col"
                          className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.12em] text-muted"
                        >
                          {heading}
                        </th>
                      ),
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line/70">
                  {logs.map((log) => (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-page/50"
                    >
                      <td className="px-5 py-4">
                        <span className="flex items-center gap-2.5">
                          <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-mint/50 text-forest">
                            <Activity aria-hidden="true" className="size-4" />
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${actionStyle(log.action)}`}
                          >
                            {actionLabel(log.action)}
                          </span>
                        </span>
                      </td>
                      <td className="px-5 py-4">
                        <p className="text-xs font-semibold text-deep">
                          {log.entityType}
                        </p>
                        <p className="mt-1 max-w-48 truncate text-[11px] text-muted">
                          {log.entityId ? `Record ${log.entityId}` : "No record ID"}
                        </p>
                      </td>
                      <td className="px-5 py-4 text-xs font-medium text-deep">
                        {log.actorName || "System"}
                      </td>
                      <td className="whitespace-nowrap px-5 py-4 text-xs text-muted">
                        <span className="inline-flex items-center gap-1.5">
                          <Clock3 aria-hidden="true" className="size-3.5" />
                          {new Date(log.createdAt).toLocaleString()}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <ul className="divide-y divide-line/70 md:hidden">
              {logs.map((log) => (
                <li key={log.id} className="space-y-2.5 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-center gap-2">
                      <span className="grid size-8 shrink-0 place-items-center rounded-xl bg-mint/50 text-forest">
                        <Activity aria-hidden="true" className="size-4" />
                      </span>
                      <span
                        className={`rounded-full px-2.5 py-1 text-[10px] font-bold ${actionStyle(log.action)}`}
                      >
                        {actionLabel(log.action)}
                      </span>
                    </span>
                    <span className="text-xs font-medium text-deep">
                      {log.actorName || "System"}
                    </span>
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-semibold text-deep">
                      {log.entityType}
                    </p>
                    <p className="mt-0.5 break-all text-[11px] text-muted">
                      {log.entityId ? `Record ${log.entityId}` : "No record ID"}
                    </p>
                  </div>
                  <p className="inline-flex items-center gap-1.5 text-[11px] text-muted">
                    <Clock3 aria-hidden="true" className="size-3.5 shrink-0" />
                    {new Date(log.createdAt).toLocaleString()}
                  </p>
                </li>
              ))}
            </ul>
          </>
        )}

        {data ? (
          <div className="flex flex-col gap-3 border-t border-line bg-soft/40 px-4 py-4 sm:flex-row sm:items-center sm:justify-between sm:px-5">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-muted">
              <span>
                Showing{" "}
                <span className="font-semibold text-deep">
                  {data.total ? (page - 1) * pageSize + 1 : 0}–
                  {Math.min(page * pageSize, data.total)}
                </span>{" "}
                of <span className="font-semibold text-deep">{data.total}</span>{" "}
                events
              </span>
              <label className="inline-flex items-center gap-2">
                Rows per page
                <select
                  aria-label="Rows per page"
                  className="h-11 rounded-lg border border-line bg-white px-2.5 text-xs font-semibold text-deep outline-none transition hover:border-forest/40 focus:border-forest focus:ring-4 focus:ring-mint/50 sm:h-9"
                  value={pageSize}
                  onChange={(event) => {
                    setPageSize(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[10, 25, 50, 100].map((size) => (
                    <option key={size} value={size}>
                      {size}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-3 sm:justify-end">
              <span className="text-xs font-semibold text-deep">
                Page {data.totalPages ? data.page : 1} of{" "}
                {Math.max(1, data.totalPages)}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  disabled={page <= 1 || logsQuery.isFetching}
                  onClick={() => setPage((current) => Math.max(1, current - 1))}
                  aria-label="Previous page"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-deep shadow-sm transition hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                  Previous
                </button>
                <button
                  type="button"
                  disabled={
                    page >= Math.max(1, data.totalPages) || logsQuery.isFetching
                  }
                  onClick={() =>
                    setPage((current) =>
                      Math.min(Math.max(1, data.totalPages), current + 1),
                    )
                  }
                  aria-label="Next page"
                  className="inline-flex h-11 items-center gap-1.5 rounded-lg border border-line bg-white px-3 text-xs font-semibold text-deep shadow-sm transition hover:bg-page focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest disabled:cursor-not-allowed disabled:opacity-40 sm:h-9"
                >
                  Next
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              </div>
            </div>
          </div>
        ) : null}
      </section>
    </PageContainer>
  );
}
