import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  RefreshCw,
  X,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn.js";
import { DatePicker } from "../ui/DatePicker.jsx";

const monthShortFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  timeZone: "UTC",
});
const fullDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "short",
  month: "short",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

function parseIsoDate(dateString) {
  if (!dateString) return null;
  const parsed = new Date(`${dateString}T00:00:00.000Z`);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function getRelativeDayLabel(dateString, todayIso) {
  const target = parseIsoDate(dateString);
  const today = parseIsoDate(todayIso);
  if (!target || !today) return dateString;
  const diffDays = Math.round(
    (target.getTime() - today.getTime()) / (24 * 60 * 60 * 1000),
  );
  if (diffDays === 0) return "Today";
  if (diffDays === 1) return "Tomorrow";
  if (diffDays > 1 && diffDays <= 14) return `In ${diffDays} days`;
  return fullDateFormatter.format(target);
}

function EventsSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading upcoming events"
      className="divide-y divide-line-soft"
    >
      {[0, 1, 2].map((row) => (
        <div key={row} className="flex items-center gap-4 py-3.5 first:pt-0 last:pb-0">
          <div className="size-12 shrink-0 rounded-xl bg-soft animate-pulse motion-reduce:animate-none" />
          <div className="min-w-0 flex-1 space-y-2">
            <div className="h-4 w-48 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="h-3 w-36 rounded bg-soft animate-pulse motion-reduce:animate-none" />
          </div>
          <div className="h-3 w-20 shrink-0 rounded bg-soft animate-pulse motion-reduce:animate-none" />
        </div>
      ))}
    </div>
  );
}

const RANGE_OPTIONS = [
  { id: "all", label: "All upcoming" },
  { id: "7d", label: "Next 7 days" },
  { id: "30d", label: "Next 30 days" },
];

export function UpcomingEvents({
  eventsData,
  selectedDate = "",
  onDateChange,
  rangeWindow = "all",
  onRangeChange,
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
  const canManageAcademics = ["ADMIN", "MANAGER", "SUPER_ADMIN"].includes(role);
  const todayIso = new Date().toISOString().slice(0, 10);
  const events = Array.isArray(eventsData?.events) ? eventsData.events : [];
  const counts = eventsData?.counts ?? {
    total: events.length,
    exams: events.filter((item) => item.category === "EXAM").length,
    activities: events.filter((item) => item.category !== "EXAM").length,
  };

  return (
    <section
      aria-label="Upcoming events"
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
                Upcoming events
              </h2>
              {events.length > 0 ? (
                <span className="text-xs text-muted tabular-nums">
                  {counts.exams} {counts.exams === 1 ? "exam" : "exams"} ·{" "}
                  {counts.activities}{" "}
                  {counts.activities === 1 ? "activity" : "activities"}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">
              {selectedDate
                ? `Showing scheduled activities and exam dates for ${fullDateFormatter.format(parseIsoDate(selectedDate) || new Date())}`
                : "Scheduled school activities, term dates, and exam dates"}
            </p>
          </div>

          {onRefresh && hasSchool ? (
            <button
              type="button"
              onClick={onRefresh}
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
        </div>

        {hasSchool ? (
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div
              role="group"
              aria-label="Event date range"
              className="grid w-full grid-cols-3 gap-1 rounded-xl bg-soft p-1 sm:inline-flex sm:w-auto sm:flex-wrap"
            >
              {RANGE_OPTIONS.map((option) => {
                const isActive = !selectedDate && rangeWindow === option.id;
                return (
                  <button
                    key={option.id}
                    type="button"
                    aria-pressed={isActive}
                    onClick={() => {
                      if (selectedDate) onDateChange?.("");
                      onRangeChange?.(option.id);
                    }}
                    className={cn(
                      "min-h-10 shrink-0 whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-8 sm:px-3",
                      isActive
                        ? "bg-surface text-deep shadow-xs"
                        : "text-muted hover:text-deep",
                    )}
                  >
                    {option.label}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2">
              <DatePicker
                label="Filter by date"
                name="upcomingEventsDate"
                value={selectedDate}
                onChange={(nextDate) => onDateChange?.(nextDate)}
                minDate={todayIso}
                compact
                floatingLabel
                calendarAlignment="right"
                className="min-w-0 flex-1 sm:w-48 sm:flex-initial"
                controlClassName="h-10 rounded-xl px-3 text-xs shadow-none sm:h-9"
              />
              {selectedDate ? (
                <button
                  type="button"
                  onClick={() => onDateChange?.("")}
                  aria-label="Clear selected date"
                  className="inline-flex h-10 shrink-0 items-center gap-1 whitespace-nowrap rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-muted transition-colors hover:bg-soft hover:text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:h-9"
                >
                  <X aria-hidden="true" className="size-3.5" />
                  Clear
                </button>
              ) : null}
            </div>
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
              Select or onboard a school to view scheduled activities and exam
              dates.
            </p>
          </div>
        ) : isLoading ? (
          <EventsSkeleton />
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
                  Unable to load upcoming events
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {errorMessage ||
                    "Check your connection and try again."}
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
        ) : events.length === 0 ? (
          <div className="flex flex-col items-start justify-between gap-4 py-3 sm:flex-row sm:items-center">
            <div className="flex items-start gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-mint text-forest">
                <CalendarDays aria-hidden="true" className="size-[18px]" />
              </span>
              <div>
                <p className="text-sm font-semibold text-deep">
                  {selectedDate
                    ? "No events scheduled on this date"
                    : "No upcoming school events scheduled"}
                </p>
                <p className="mt-1 text-xs leading-5 text-muted">
                  {selectedDate
                    ? "Try clearing the date filter or choosing another day on the academic calendar."
                    : "Exam schedules, term milestones, and planned school activities will appear here once added."}
                </p>
              </div>
            </div>
            {selectedDate ? (
              <button
                type="button"
                onClick={() => onDateChange?.("")}
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                Show all upcoming
              </button>
            ) : canManageAcademics ? (
              <Link
                to="/admissions/academic-years"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3.5 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                Open academic calendar
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
          </div>
        ) : (
          <ul className="divide-y divide-line-soft">
            {events.map((event) => {
              const parsed = parseIsoDate(event.date);
              const monthText = parsed
                ? monthShortFormatter.format(parsed)
                : "";
              const dayText = parsed
                ? String(parsed.getUTCDate()).padStart(2, "0")
                : "--";
              const isExam = event.category === "EXAM";
              const CategoryIcon = isExam ? BookOpenCheck : CalendarDays;

              return (
                <li
                  key={event.id}
                  className="flex flex-col gap-2 py-3.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
                >
                  <div className="flex min-w-0 items-start gap-3.5 sm:items-center">
                    <div
                      className={cn(
                        "flex size-12 shrink-0 flex-col items-center justify-center rounded-xl tabular-nums",
                        isExam
                          ? "bg-mint text-forest"
                          : "bg-soft text-deep",
                      )}
                    >
                      <span className="text-[10px] font-semibold uppercase tracking-wide">
                        {monthText}
                      </span>
                      <span className="text-base font-semibold leading-tight">
                        {dayText}
                      </span>
                    </div>

                    <div className="min-w-0">
                      <p className="line-clamp-2 text-sm font-semibold text-deep sm:truncate">
                        {event.title}
                      </p>
                      <p className="mt-0.5 flex flex-wrap items-center gap-x-1.5 text-xs text-muted">
                        <CategoryIcon
                          aria-hidden="true"
                          className={cn(
                            "size-3.5 shrink-0",
                            isExam ? "text-forest" : "text-muted",
                          )}
                        />
                        <span
                          className={cn(
                            "font-medium",
                            isExam ? "text-forest" : "text-deep",
                          )}
                        >
                          {event.categoryLabel}
                        </span>
                        {event.subtitle ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="truncate">{event.subtitle}</span>
                          </>
                        ) : null}
                      </p>
                    </div>
                  </div>

                  <span className="pl-[3.875rem] text-xs font-medium text-muted tabular-nums sm:shrink-0 sm:pl-0 sm:text-right">
                    {getRelativeDayLabel(event.date, todayIso)}
                  </span>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </section>
  );
}
