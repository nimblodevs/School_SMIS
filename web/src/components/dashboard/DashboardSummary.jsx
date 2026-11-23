import {
  AlertCircle,
  ArrowRight,
  BookMarked,
  CheckCircle2,
  ClipboardList,
  Clock,
  GraduationCap,
  Minus,
  RefreshCw,
  TrendingDown,
  TrendingUp,
  UsersRound,
  WalletCards,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn.js";

const countFormatter = new Intl.NumberFormat("en-US");
const currencyFormatter = new Intl.NumberFormat("en-KE", {
  style: "currency",
  currency: "KES",
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
});

function formatCount(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return countFormatter.format(Number(value));
}

function formatCurrency(value) {
  if (value === null || value === undefined || Number.isNaN(Number(value))) {
    return "—";
  }
  return currencyFormatter.format(Number(value));
}

function formatTrendText(trend) {
  if (!trend) return null;
  if (typeof trend.percentChange === "number") {
    const sign = trend.percentChange > 0 ? "+" : "";
    return `${sign}${trend.percentChange}% ${trend.periodLabel || "from last month"}`;
  }
  if (trend.unit === "currency" && typeof trend.delta === "number") {
    return `+${formatCurrency(trend.delta)} ${trend.newLabel || "this month"}`;
  }
  if (typeof trend.delta === "number") {
    return `+${formatCount(trend.delta)} ${trend.newLabel || "new this month"}`;
  }
  return trend.label || null;
}

function TrendIndicator({ trend }) {
  const text = formatTrendText(trend);
  if (!text) return null;

  const DirectionIcon =
    trend.direction === "up"
      ? TrendingUp
      : trend.direction === "down"
        ? TrendingDown
        : Minus;
  const toneClass =
    trend.tone === "positive"
      ? "text-forest"
      : trend.tone === "negative"
        ? "text-error"
        : "text-muted";

  return (
    <p
      className={cn(
        "mt-1.5 flex items-center gap-1.5 text-xs font-medium tabular-nums",
        toneClass,
      )}
    >
      <DirectionIcon aria-hidden="true" className="size-3.5 shrink-0" />
      <span>{text}</span>
    </p>
  );
}

function SummarySkeletonGrid() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading school statistics"
      className="space-y-4"
    >
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((item) => (
          <div
            key={item}
            className="rounded-2xl border border-line bg-surface p-5 motion-reduce:animate-none"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="space-y-3">
                <div className="h-3.5 w-28 rounded bg-soft animate-pulse motion-reduce:animate-none" />
                <div className="h-8 w-24 rounded bg-soft animate-pulse motion-reduce:animate-none" />
                <div className="h-3 w-32 rounded bg-soft animate-pulse motion-reduce:animate-none" />
              </div>
              <div className="size-10 rounded-xl bg-mint/60 animate-pulse motion-reduce:animate-none" />
            </div>
            <div className="mt-4 h-3.5 w-40 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          </div>
        ))}
      </div>

      <div className="rounded-2xl border border-line bg-surface p-5 motion-reduce:animate-none">
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-2">
            <div className="h-3.5 w-28 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-48 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="size-10 rounded-xl bg-mint/60 animate-pulse motion-reduce:animate-none" />
        </div>
        <div className="mt-5 grid gap-4 sm:grid-cols-3">
          {[0, 1, 2].map((col) => (
            <div key={col} className="space-y-2">
              <div className="h-3 w-24 rounded bg-soft animate-pulse motion-reduce:animate-none" />
              <div className="h-7 w-16 rounded bg-soft animate-pulse motion-reduce:animate-none" />
              <div className="h-3 w-32 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export function DashboardSummary({
  summary,
  school,
  selectedBranch,
  user,
  isLoading = false,
  isError = false,
  errorMessage = "",
  onRetry,
  onRefresh,
  isRefreshing = false,
  hasSchool = true,
  className = "",
}) {
  const role = user?.role;
  const modulePermissions = user?.modulePermissions || [];
  const isPlatformAdmin = role === "SUPER_ADMIN" && !user?.isImpersonated;

  const canViewStudents =
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(role) ||
    isPlatformAdmin ||
    (role === "STAFF" && modulePermissions.includes("STUDENTS"));
  const canViewTeachers =
    ["ADMIN", "BRANCH_ADMIN"].includes(role) || isPlatformAdmin;
  const canViewFees =
    ["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(role) ||
    (role === "STAFF" && modulePermissions.includes("FEES"));
  const canViewAdmissions =
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER"].includes(
      role,
    ) ||
    (role === "STAFF" && modulePermissions.includes("STUDENTS"));
  const canViewLibrary =
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "STUDENT",
    ].includes(role) ||
    (role === "STAFF" && modulePermissions.includes("LIBRARY"));

  const scopeLabel = selectedBranch
    ? selectedBranch.name
    : school?.schoolType === "multi-branch"
      ? `${summary?.branchCount ?? school?.branches?.length ?? 0} campuses`
      : "All school records";

  const totalStudents = summary?.totalStudents;
  const activeStudents = summary?.activeStudents;
  const totalTeachers = summary?.totalTeachers;
  const activeTeachers = summary?.activeTeachers;
  const totalStaff = summary?.totalStaff;
  const pendingAdmissions = summary?.pendingAdmissions;
  const totalAdmissions = summary?.totalAdmissions;
  const libraryStats = summary?.library;
  const hasLibraryData =
    libraryStats !== undefined && libraryStats !== null;
  const libraryTotalBooks = libraryStats?.totalCopies;
  const libraryTotalTitles = libraryStats?.totalTitles ?? 0;
  const libraryAvailableCopies = libraryStats?.availableCopies ?? 0;
  const libraryBooksIssued = libraryStats?.booksIssued;
  const libraryOverdueReturns = libraryStats?.overdueReturns ?? 0;
  const hasOverdueBooks = hasLibraryData && libraryOverdueReturns > 0;
  const trends = summary?.trends;

  const pendingFees = summary?.pendingFeePayments;
  const pendingInvoiceCount = pendingFees?.pendingCount ?? 0;
  const overdueInvoiceCount = pendingFees?.overdueCount ?? 0;
  const outstandingAmount = pendingFees?.outstandingAmount;
  const hasFeeData =
    pendingFees !== undefined &&
    pendingFees !== null &&
    outstandingAmount !== undefined;

  const feeState = !hasFeeData
    ? "neutral"
    : overdueInvoiceCount > 0
      ? "overdue"
      : pendingInvoiceCount > 0
        ? "pending"
        : "settled";

  const feeToneClasses = {
    neutral: "bg-mint text-forest",
    settled: "bg-mint text-forest",
    pending: "admission-status-warning",
    overdue: "bg-error-soft text-error",
  }[feeState];

  const cards = [
    {
      id: "total-students",
      label: "Total students",
      value: formatCount(totalStudents),
      trend: totalStudents !== undefined ? trends?.totalStudents : null,
      icon: UsersRound,
      iconTone: "bg-mint text-forest",
      detail:
        totalStudents === undefined
          ? "Student directory access required"
          : totalStudents === 0
            ? `No students enrolled · ${scopeLabel}`
            : `${formatCount(activeStudents ?? totalStudents)} active · ${scopeLabel}`,
      to: canViewStudents ? "/students" : null,
      actionLabel: "View students",
    },
    {
      id: "active-teachers",
      label: "Active teachers",
      value: formatCount(activeTeachers),
      trend: activeTeachers !== undefined ? trends?.activeTeachers : null,
      icon: GraduationCap,
      iconTone: "bg-mint text-forest",
      detail:
        activeTeachers === undefined
          ? "Staff directory access required"
          : totalTeachers === 0
            ? `No teachers assigned · ${scopeLabel}`
            : `${formatCount(totalTeachers)} total teachers · ${formatCount(totalStaff ?? 0)} staff`,
      to: canViewTeachers ? "/users?role=TEACHER" : null,
      actionLabel: "Manage teachers",
    },
    {
      id: "pending-fees",
      label: "Pending fee payments",
      value: hasFeeData ? formatCurrency(outstandingAmount) : "—",
      trend: hasFeeData
        ? (trends?.pendingFeePayments ?? pendingFees?.trend)
        : null,
      icon: WalletCards,
      iconTone: feeToneClasses,
      statusIcon:
        feeState === "overdue"
          ? AlertCircle
          : feeState === "pending"
            ? Clock
            : feeState === "settled"
              ? CheckCircle2
              : null,
      statusTextColor:
        feeState === "overdue"
          ? "text-error"
          : feeState === "pending"
            ? "text-accent"
            : "text-muted",
      detail: !hasFeeData
        ? "Finance module access required"
        : overdueInvoiceCount > 0
          ? `${formatCount(overdueInvoiceCount)} overdue · ${formatCount(pendingInvoiceCount)} open invoices`
          : pendingInvoiceCount > 0
            ? `${formatCount(pendingInvoiceCount)} ${pendingInvoiceCount === 1 ? "invoice" : "invoices"} awaiting payment`
            : "All fee invoices settled",
      to: canViewFees ? "/fees" : null,
      actionLabel: "Review fees",
    },
    {
      id: "pending-admissions",
      label: "Pending admissions",
      value: formatCount(pendingAdmissions),
      trend: pendingAdmissions !== undefined ? trends?.pendingAdmissions : null,
      icon: ClipboardList,
      iconTone: "bg-mint text-forest",
      detail:
        pendingAdmissions === undefined
          ? "Admissions access required"
          : totalAdmissions === 0
            ? "No applications submitted yet"
            : `${formatCount(totalAdmissions)} total applications`,
      to: canViewAdmissions ? "/admissions" : null,
      actionLabel: "Review admissions",
    },
  ];

  return (
    <section
      aria-label="School summary"
      className={cn("space-y-4", className)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-deep">School summary</h2>
          <p className="mt-0.5 text-xs text-muted">
            Key enrollment, teaching staff, fee balances, and library circulation
            {selectedBranch ? ` · ${selectedBranch.name}` : ""}
          </p>
        </div>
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
      </div>

      {!hasSchool && !isLoading ? (
        <div className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-line bg-surface p-5 sm:flex-row sm:items-center">
          <div>
            <p className="text-sm font-semibold text-deep">
              No school profile selected
            </p>
            <p className="mt-1 text-xs leading-5 text-muted">
              Complete school onboarding or select a school from the directory to
              view live student, teacher, and fee statistics.
            </p>
          </div>
          <Link
            to={isPlatformAdmin ? "/school/directory" : "/onboarding"}
            className="inline-flex min-h-10 shrink-0 items-center gap-2 whitespace-nowrap rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-on-forest transition-colors hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none"
          >
            {isPlatformAdmin ? "Open school directory" : "Start school setup"}
            <ArrowRight aria-hidden="true" className="size-3.5" />
          </Link>
        </div>
      ) : isLoading ? (
        <SummarySkeletonGrid />
      ) : isError ? (
        <div
          role="alert"
          className="flex flex-col items-start justify-between gap-4 rounded-2xl border border-error-border bg-error-soft p-5 sm:flex-row sm:items-center"
        >
          <div className="flex items-start gap-3">
            <AlertCircle
              aria-hidden="true"
              className="mt-0.5 size-5 shrink-0 text-error"
            />
            <div>
              <p className="text-sm font-semibold text-error">
                Unable to load school summary
              </p>
              <p className="mt-0.5 text-xs text-muted">
                {errorMessage ||
                  "Check your connection or permissions and try again."}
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
      ) : (
        <div className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => {
              const Icon = card.icon;
              const StatusIcon = card.statusIcon;
              return (
                <article
                  key={card.id}
                  className="flex flex-col justify-between rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-line-strong"
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-muted">
                          {card.label}
                        </p>
                        <p className="mt-3 truncate text-2xl font-semibold tracking-tight tabular-nums text-deep sm:text-[1.75rem]">
                          {card.value}
                        </p>
                        <TrendIndicator trend={card.trend} />
                      </div>
                      <span
                        className={cn(
                          "flex size-10 shrink-0 items-center justify-center rounded-xl",
                          card.iconTone,
                        )}
                      >
                        <Icon
                          aria-hidden="true"
                          className="size-[18px]"
                          strokeWidth={1.8}
                        />
                      </span>
                    </div>
                    <p
                      className={cn(
                        "mt-3 flex items-center gap-1.5 text-xs leading-5",
                        card.statusTextColor || "text-muted",
                      )}
                    >
                      {StatusIcon ? (
                        <StatusIcon
                          aria-hidden="true"
                          className="size-3.5 shrink-0"
                        />
                      ) : null}
                      <span>{card.detail}</span>
                    </p>
                  </div>

                  {card.to ? (
                    <div className="mt-4 border-t border-line-soft pt-3">
                      <Link
                        to={card.to}
                        className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs font-semibold text-forest transition-colors hover:text-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                      >
                        {card.actionLabel}
                        <ArrowRight aria-hidden="true" className="size-3.5" />
                      </Link>
                    </div>
                  ) : null}
                </article>
              );
            })}
          </div>

          <article
            aria-label="Library overview"
            className="rounded-2xl border border-line bg-surface p-5 transition-colors hover:border-line-strong"
          >
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs font-semibold text-muted">
                  Library circulation
                </p>
                <p className="mt-1 text-sm font-semibold text-deep">
                  {hasLibraryData
                    ? `${formatCount(libraryAvailableCopies)} available on shelf across ${formatCount(libraryTotalTitles)} catalog ${libraryTotalTitles === 1 ? "title" : "titles"}`
                    : "Library access required"}
                </p>
                {hasLibraryData ? (
                  <TrendIndicator trend={trends?.library} />
                ) : null}
              </div>

              <div className="flex shrink-0 items-center gap-3">
                {canViewLibrary ? (
                  <Link
                    to="/library"
                    className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                  >
                    Open library
                    <ArrowRight aria-hidden="true" className="size-3.5" />
                  </Link>
                ) : null}
                <span
                  className={cn(
                    "flex size-10 shrink-0 items-center justify-center rounded-xl",
                    hasOverdueBooks
                      ? "bg-error-soft text-error"
                      : "bg-mint text-forest",
                  )}
                >
                  <BookMarked
                    aria-hidden="true"
                    className="size-[18px]"
                    strokeWidth={1.8}
                  />
                </span>
              </div>
            </div>

            <div className="mt-5 grid divide-y divide-line-soft border-t border-line-soft pt-4 sm:grid-cols-3 sm:divide-x sm:divide-y-0">
              <div className="pb-3 sm:pr-5 sm:pb-0">
                <p className="text-xs font-semibold text-muted">Total Books</p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-deep">
                  {hasLibraryData ? formatCount(libraryTotalBooks) : "—"}
                </p>
                <p className="mt-1 text-xs text-muted tabular-nums">
                  {hasLibraryData
                    ? `${formatCount(libraryTotalTitles)} distinct titles`
                    : "Catalog access required"}
                </p>
              </div>

              <div className="py-3 sm:px-5 sm:py-0">
                <p className="text-xs font-semibold text-muted">Books Issued</p>
                <p className="mt-1.5 text-2xl font-semibold tracking-tight tabular-nums text-deep">
                  {hasLibraryData ? formatCount(libraryBooksIssued) : "—"}
                </p>
                <p className="mt-1 text-xs text-muted">
                  {!hasLibraryData
                    ? "Circulation access required"
                    : libraryStats?.scopedToBorrower
                      ? "Your active loans"
                      : "Currently checked out"}
                </p>
              </div>

              <div className="pt-3 sm:pl-5 sm:pt-0">
                <p className="text-xs font-semibold text-muted">
                  Overdue Returns
                </p>
                <p
                  className={cn(
                    "mt-1.5 text-2xl font-semibold tracking-tight tabular-nums",
                    hasOverdueBooks ? "text-error" : "text-deep",
                  )}
                >
                  {hasLibraryData ? formatCount(libraryOverdueReturns) : "—"}
                </p>
                <p
                  className={cn(
                    "mt-1 flex items-center gap-1.5 text-xs",
                    hasOverdueBooks ? "text-error" : "text-muted",
                  )}
                >
                  {hasLibraryData ? (
                    hasOverdueBooks ? (
                      <>
                        <AlertCircle
                          aria-hidden="true"
                          className="size-3.5 shrink-0"
                        />
                        <span>Follow-up required</span>
                      </>
                    ) : (
                      <>
                        <CheckCircle2
                          aria-hidden="true"
                          className="size-3.5 shrink-0 text-forest"
                        />
                        <span>All returns on time</span>
                      </>
                    )
                  ) : (
                    <span>Overdue status unavailable</span>
                  )}
                </p>
              </div>
            </div>
          </article>
        </div>
      )}
    </section>
  );
}
