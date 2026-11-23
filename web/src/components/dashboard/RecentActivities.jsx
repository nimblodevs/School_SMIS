import { useEffect, useState } from "react";
import {
  Activity,
  AlertCircle,
  ArrowRight,
  Banknote,
  BookMarked,
  RefreshCw,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  UserPlus,
  UsersRound,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn.js";

const CATEGORY_TABS = [
  { id: "all", label: "All" },
  { id: "library", label: "Library" },
  { id: "admissions", label: "Admissions" },
  { id: "settings", label: "Settings" },
  { id: "finance", label: "Finance" },
  { id: "security", label: "Security" },
];

const exactDateTimeFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  year: "numeric",
  hour: "numeric",
  minute: "2-digit",
});

function formatRelativeTimestamp(isoValue, referenceMs) {
  if (!isoValue) return "";
  const parsed = new Date(isoValue);
  const timestamp = parsed.getTime();
  if (Number.isNaN(timestamp)) return "";
  const diffSeconds = Math.max(0, Math.floor((referenceMs - timestamp) / 1000));
  if (diffSeconds < 60) return "Just now";
  const diffMinutes = Math.floor(diffSeconds / 60);
  if (diffMinutes < 60) return `${diffMinutes}m ago`;
  const diffHours = Math.floor(diffMinutes / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays < 7) return `${diffDays}d ago`;
  return exactDateTimeFormatter.format(parsed);
}

function formatExactTimestamp(isoValue) {
  if (!isoValue) return "";
  const parsed = new Date(isoValue);
  if (Number.isNaN(parsed.getTime())) return "";
  return exactDateTimeFormatter.format(parsed);
}

function getFallbackActivity(log) {
  const action = log?.action || "";
  const entityType = log?.entityType || "System";
  return {
    category: "general",
    categoryLabel: entityType,
    title: `${entityType} ${action.toLowerCase().replaceAll("_", " ")}`.trim(),
    description: "School workspace activity recorded",
    href: "/audit-logs",
  };
}

function getActivityAppearance(log, activity) {
  const action = log?.action || "";
  const isAlert =
    action.includes("FAILED") ||
    action.includes("LOCKED") ||
    action.includes("REUSE");

  if (isAlert) {
    return {
      Icon: ShieldAlert,
      boxClass: "bg-error-soft text-error",
    };
  }

  switch (activity.category) {
    case "library":
      return { Icon: BookMarked, boxClass: "bg-mint text-forest" };
    case "admissions":
      return { Icon: UserPlus, boxClass: "bg-mint text-forest" };
    case "settings":
      return { Icon: Settings2, boxClass: "bg-soft text-deep" };
    case "finance":
      return { Icon: Banknote, boxClass: "bg-mint text-forest" };
    case "users":
      return { Icon: UsersRound, boxClass: "bg-soft text-deep" };
    case "security":
      return { Icon: ShieldCheck, boxClass: "bg-soft text-deep" };
    default:
      return { Icon: Activity, boxClass: "bg-soft text-deep" };
  }
}

function ActivitiesSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading recent activities"
      className="divide-y divide-line-soft"
    >
      {[0, 1, 2, 3].map((row) => (
        <div
          key={row}
          className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
        >
          <div className="flex min-w-0 flex-1 items-center gap-3.5">
            <div className="size-10 shrink-0 rounded-xl bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="min-w-0 flex-1 space-y-2">
              <div className="h-4 w-52 max-w-full rounded bg-soft animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-72 max-w-full rounded bg-soft animate-pulse motion-reduce:animate-none" />
            </div>
          </div>
          <div className="h-3 w-16 shrink-0 rounded bg-soft animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

export function RecentActivities({
  logsData,
  category = "all",
  onCategoryChange,
  hasSchool = true,
  isLoading = false,
  isError = false,
  errorMessage = "",
  onRetry,
  onRefresh,
  isRefreshing = false,
  className = "",
}) {
  const [referenceMs, setReferenceMs] = useState(() => Date.now());

  useEffect(() => {
    const interval = window.setInterval(() => {
      setReferenceMs(Date.now());
    }, 60_000);
    return () => window.clearInterval(interval);
  }, []);

  const logs = Array.isArray(logsData?.logs) ? logsData.logs : [];
  const totalCount = Number(logsData?.total ?? logs.length);
  const activeTabLabel =
    CATEGORY_TABS.find((tab) => tab.id === category)?.label || "All";

  const handleRefresh = () => {
    setReferenceMs(Date.now());
    onRefresh?.();
  };

  return (
    <section
      aria-label="Recent activities"
      className={cn(
        "rounded-2xl border border-line bg-surface p-4 sm:p-6",
        className,
      )}
    >
      <div className="flex flex-col gap-4 border-b border-line-soft pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1">
              <h2 className="text-base font-semibold text-deep">
                Recent activities
              </h2>
              {hasSchool && !isLoading && !isError ? (
                <span className="text-xs text-muted tabular-nums">
                  {totalCount.toLocaleString("en-US")}{" "}
                  {totalCount === 1 ? "event" : "events"}
                  {category !== "all" ? ` in ${activeTabLabel}` : ""}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">
              Latest school activity across library checkouts, admissions,
              settings updates, and account changes
            </p>
          </div>

          <div className="flex w-full shrink-0 flex-wrap items-center gap-2 sm:w-auto sm:flex-nowrap">
            {onRefresh && hasSchool ? (
              <button
                type="button"
                onClick={handleRefresh}
                disabled={isRefreshing || isLoading}
                className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-60 sm:min-h-9"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={cn("size-3.5", isRefreshing ? "animate-spin" : "")}
                />
                {isRefreshing ? "Refreshing…" : "Refresh"}
              </button>
            ) : null}
            {hasSchool ? (
              <Link
                to="/audit-logs"
                className="inline-flex min-h-10 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-9"
              >
                Full audit log
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
          </div>
        </div>

        {hasSchool && onCategoryChange ? (
          <div
            role="group"
            aria-label="Filter recent activities by category"
            className="flex w-full max-w-full items-center gap-1 overflow-x-auto rounded-xl bg-soft p-1 sm:inline-flex sm:w-auto sm:flex-wrap sm:self-start"
          >
            {CATEGORY_TABS.map((tab) => {
              const isActive = category === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={isActive}
                  onClick={() => onCategoryChange(tab.id)}
                  className={cn(
                    "min-h-10 shrink-0 whitespace-nowrap rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-8",
                    isActive
                      ? "bg-surface text-deep shadow-xs"
                      : "text-muted hover:text-deep",
                  )}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>
        ) : null}
      </div>

      <div className="pt-4">
        {!hasSchool && !isLoading ? (
          <div className="py-2">
            <p className="text-sm font-semibold text-deep">
              No school selected
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Select or onboard a school to monitor library circulation,
              admissions, and settings updates.
            </p>
          </div>
        ) : isLoading ? (
          <ActivitiesSkeleton />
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
                  Unable to load recent activities
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {errorMessage ||
                    "Check your connection or administrator access and try again."}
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
        ) : logs.length === 0 ? (
          <div className="flex flex-col items-start justify-between gap-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <Activity aria-hidden="true" className="size-[18px]" />
              </span>
              <div>
                <p className="text-sm font-semibold text-deep">
                  {category === "all"
                    ? "No recent activities recorded yet"
                    : `No ${activeTabLabel.toLowerCase()} activity recorded yet`}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {category === "all"
                    ? "Important events like library checkouts, new admissions, and settings updates will appear here automatically."
                    : "Try switching to all activity or check back after changes are made in this module."}
                </p>
              </div>
            </div>
            {category !== "all" && onCategoryChange ? (
              <button
                type="button"
                onClick={() => onCategoryChange("all")}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                Show all activity
              </button>
            ) : null}
          </div>
        ) : (
          <ul className="divide-y divide-line-soft">
            {logs.map((log) => {
              const activity = log.activity || getFallbackActivity(log);
              const { Icon, boxClass } = getActivityAppearance(log, activity);
              const relativeTime = formatRelativeTimestamp(
                log.createdAt,
                referenceMs,
              );
              const exactTime = formatExactTimestamp(log.createdAt);
              const actorLabel = log.actorName || "System";

              return (
                <li
                  key={log.id}
                  className="flex flex-col gap-2.5 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="flex min-w-0 items-start gap-3.5">
                    <span
                      className={cn(
                        "flex size-10 shrink-0 items-center justify-center rounded-xl",
                        boxClass,
                      )}
                    >
                      <Icon aria-hidden="true" className="size-[18px]" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                        <p className="line-clamp-2 text-sm font-semibold text-deep sm:truncate">
                          {activity.title}
                        </p>
                      </div>
                      <p className="mt-0.5 line-clamp-2 text-xs text-muted sm:truncate">
                        {activity.description}
                      </p>
                      <p className="mt-1 flex flex-wrap items-center gap-x-1.5 text-[11px] text-muted">
                        <span className="font-medium text-deep">
                          {activity.categoryLabel}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>By {actorLabel}</span>
                      </p>
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center justify-between gap-3 pl-[3.375rem] sm:justify-end sm:pl-0">
                    <time
                      dateTime={log.createdAt}
                      title={exactTime}
                      className="text-xs font-medium text-muted tabular-nums"
                    >
                      {relativeTime}
                    </time>
                    {activity.href ? (
                      <Link
                        to={activity.href}
                        aria-label={`Open ${activity.categoryLabel} for ${activity.title}`}
                        className="inline-flex size-10 items-center justify-center rounded-lg text-muted transition-colors hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:size-8"
                      >
                        <ArrowRight aria-hidden="true" className="size-3.5" />
                      </Link>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
