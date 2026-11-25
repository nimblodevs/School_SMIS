import { useMemo, useState } from "react";
import {
  AlertCircle,
  ArrowRight,
  BookOpenCheck,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  GraduationCap,
  RefreshCw,
  Sun,
} from "lucide-react";
import { Link } from "react-router-dom";
import { cn } from "../../lib/cn.js";
import {
  CALENDAR_CATEGORIES,
  CALENDAR_WEEKDAYS,
  buildCalendarMatrix,
  computeCalendarCategoryCounts,
  formatCalendarDateHeading,
  formatCalendarShortDate,
  formatMonthHeading,
  getTodayIsoDate,
  mapEventsToCalendarDates,
  shiftMonthKey,
} from "../../lib/schoolCalendarUtils.js";

const CATEGORY_META = {
  [CALENDAR_CATEGORIES.ACADEMIC]: {
    label: "Academic",
    pluralLabel: "Academic dates",
    icon: GraduationCap,
    cellItemClass: "bg-mint text-forest",
    indicatorClass: "bg-forest",
    detailBadgeClass: "bg-mint text-forest",
  },
  [CALENDAR_CATEGORIES.HOLIDAY]: {
    label: "Holiday",
    pluralLabel: "Holidays",
    icon: Sun,
    cellItemClass: "bg-warning-soft text-warning",
    indicatorClass: "bg-warning",
    detailBadgeClass: "bg-warning-soft text-warning",
  },
  [CALENDAR_CATEGORIES.EXAM]: {
    label: "Exam",
    pluralLabel: "Examinations",
    icon: BookOpenCheck,
    cellItemClass: "bg-info-soft text-info",
    indicatorClass: "bg-info",
    detailBadgeClass: "bg-info-soft text-info",
  },
};

function CalendarSkeleton() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading school calendar"
      className="grid gap-6 pt-4 lg:grid-cols-[minmax(0,1fr)_20rem]"
    >
      <div className="grid grid-cols-7 overflow-hidden rounded-xl border border-line">
        {Array.from({ length: 35 }, (_, idx) => (
          <div
            key={idx}
            className="min-h-14 border-r border-b border-line p-2 sm:min-h-24"
          >
            <div className="h-4 w-6 rounded bg-soft animate-pulse motion-reduce:animate-none" />
            <div className="mt-2 hidden h-3 w-full rounded bg-soft animate-pulse sm:block motion-reduce:animate-none" />
          </div>
        ))}
      </div>
      <div className="space-y-3 border-t border-line-soft pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6">
        <div className="h-5 w-44 rounded bg-soft animate-pulse motion-reduce:animate-none" />
        <div className="h-16 w-full rounded-xl bg-soft animate-pulse motion-reduce:animate-none" />
        <div className="h-16 w-full rounded-xl bg-soft animate-pulse motion-reduce:animate-none" />
      </div>
    </div>
  );
}

export function SchoolCalendar({
  eventsData,
  monthKey: controlledMonthKey,
  onMonthChange,
  selectedDate: controlledSelectedDate,
  onSelectDate,
  user,
  hasSchool = true,
  isLoading = false,
  isError = false,
  errorMessage = "",
  onRetry,
  onRefresh,
  isRefreshing = false,
  showFullCalendarLink = false,
  showAcademicSetupLink = false,
  className = "",
}) {
  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const defaultMonthKey = todayIso.slice(0, 7);

  const [internalMonthKey, setInternalMonthKey] = useState(defaultMonthKey);
  const activeMonthKey = controlledMonthKey || internalMonthKey;

  const [internalSelectedDate, setInternalSelectedDate] = useState(todayIso);
  const [categoryFilter, setCategoryFilter] = useState(CALENDAR_CATEGORIES.ALL);

  const matrix = useMemo(
    () => buildCalendarMatrix(activeMonthKey, todayIso),
    [activeMonthKey, todayIso],
  );

  const events = useMemo(
    () => (Array.isArray(eventsData?.events) ? eventsData.events : []),
    [eventsData],
  );

  const monthCounts = useMemo(
    () =>
      computeCalendarCategoryCounts(
        events,
        matrix.monthStartIso,
        matrix.monthEndIso,
      ),
    [events, matrix.monthStartIso, matrix.monthEndIso],
  );

  const eventsByDate = useMemo(
    () =>
      mapEventsToCalendarDates(events, {
        fromDate: matrix.fromDate,
        toDate: matrix.toDate,
        categoryFilter,
      }),
    [events, matrix.fromDate, matrix.toDate, categoryFilter],
  );

  const activeSelectedDate = useMemo(() => {
    if (controlledSelectedDate) return controlledSelectedDate;
    if (internalSelectedDate && internalSelectedDate.startsWith(activeMonthKey)) {
      return internalSelectedDate;
    }
    if (todayIso.startsWith(activeMonthKey)) {
      return todayIso;
    }
    const firstMonthEvent = events.find(
      (item) =>
        item?.date &&
        item.date >= matrix.monthStartIso &&
        item.date <= matrix.monthEndIso,
    );
    return firstMonthEvent?.date || matrix.monthStartIso;
  }, [
    controlledSelectedDate,
    internalSelectedDate,
    activeMonthKey,
    todayIso,
    events,
    matrix.monthStartIso,
    matrix.monthEndIso,
  ]);

  const selectedDayEvents = useMemo(
    () => eventsByDate.get(activeSelectedDate) || [],
    [eventsByDate, activeSelectedDate],
  );

  const monthEventsList = useMemo(() => {
    return events
      .filter((event) => {
        if (!event?.date) return false;
        const end =
          event.endDate && event.endDate >= event.date
            ? event.endDate
            : event.date;
        if (end < matrix.monthStartIso || event.date > matrix.monthEndIso) {
          return false;
        }
        if (categoryFilter === CALENDAR_CATEGORIES.ALL) return true;
        const sampleMap = mapEventsToCalendarDates([event], {
          fromDate: matrix.monthStartIso,
          toDate: matrix.monthEndIso,
          categoryFilter,
        });
        return sampleMap.size > 0;
      })
      .map((event) => {
        const mapped = mapEventsToCalendarDates([event], {
          fromDate: event.date,
          toDate: event.date,
        });
        const firstDayItems = mapped.get(event.date);
        return firstDayItems?.[0] || event;
      })
      .sort((a, b) => a.date.localeCompare(b.date));
  }, [events, matrix.monthStartIso, matrix.monthEndIso, categoryFilter]);

  const canManageAcademics = ["ADMIN", "MANAGER", "SUPER_ADMIN"].includes(
    user?.role,
  );

  const handleMonthChange = (nextMonthKey) => {
    if (!controlledMonthKey) {
      setInternalMonthKey(nextMonthKey);
    }
    if (!controlledSelectedDate) {
      setInternalSelectedDate(
        nextMonthKey === todayIso.slice(0, 7)
          ? todayIso
          : `${nextMonthKey}-01`,
      );
    }
    onMonthChange?.(nextMonthKey);
  };

  const handleSelectDate = (dateIso) => {
    const targetMonthKey = dateIso.slice(0, 7);
    if (targetMonthKey !== activeMonthKey) {
      if (!controlledMonthKey) setInternalMonthKey(targetMonthKey);
      onMonthChange?.(targetMonthKey);
    }
    if (!controlledSelectedDate) {
      setInternalSelectedDate(dateIso);
    }
    onSelectDate?.(dateIso);
  };

  const handleJumpToday = () => {
    const currentMonth = todayIso.slice(0, 7);
    if (!controlledMonthKey) setInternalMonthKey(currentMonth);
    if (!controlledSelectedDate) setInternalSelectedDate(todayIso);
    onMonthChange?.(currentMonth);
    onSelectDate?.(todayIso);
  };

  const filterTabs = [
    {
      id: CALENDAR_CATEGORIES.ALL,
      label: "All schedules",
      count: monthCounts.total,
    },
    {
      id: CALENDAR_CATEGORIES.ACADEMIC,
      label: "Academic dates",
      count: monthCounts.academic,
    },
    {
      id: CALENDAR_CATEGORIES.HOLIDAY,
      label: "Holidays",
      count: monthCounts.holidays,
    },
    {
      id: CALENDAR_CATEGORIES.EXAM,
      label: "Examinations",
      count: monthCounts.exams,
    },
  ];

  return (
    <section
      aria-label="School calendar"
      className={cn(
        "rounded-2xl border border-line bg-surface p-4 sm:p-6",
        className,
      )}
    >
      <div className="flex flex-col gap-4 border-b border-line-soft pb-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
              <h2 className="text-base font-semibold text-deep">
                School calendar
              </h2>
              {hasSchool ? (
                <span className="text-xs text-muted tabular-nums">
                  {monthCounts.academic} academic · {monthCounts.holidays}{" "}
                  {monthCounts.holidays === 1 ? "holiday" : "holidays"} ·{" "}
                  {monthCounts.exams}{" "}
                  {monthCounts.exams === 1 ? "exam" : "exams"}
                </span>
              ) : null}
            </div>
            <p className="mt-1 text-xs leading-5 text-muted">
              Academic milestones, gazetted holidays, mid-term breaks, and
              examination schedules
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {showFullCalendarLink && hasSchool ? (
              <Link
                to="/calendar"
                className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                Full calendar
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            ) : null}
            {showAcademicSetupLink && canManageAcademics && hasSchool ? (
              <Link
                to="/admissions/academic-years"
                className="inline-flex min-h-9 items-center gap-1.5 whitespace-nowrap rounded-xl border border-line bg-surface px-3 py-1.5 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                Academic setup
                <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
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
          </div>
        </div>

        {hasSchool ? (
          <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
            <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-start">
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  aria-label="Previous month"
                  onClick={() =>
                    handleMonthChange(shiftMonthKey(activeMonthKey, -1))
                  }
                  className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                >
                  <ChevronLeft aria-hidden="true" className="size-4" />
                </button>
                <h3 className="min-w-[9.5rem] px-2 text-center text-sm font-semibold tracking-tight text-deep tabular-nums sm:text-base">
                  {formatMonthHeading(activeMonthKey)}
                </h3>
                <button
                  type="button"
                  aria-label="Next month"
                  onClick={() =>
                    handleMonthChange(shiftMonthKey(activeMonthKey, 1))
                  }
                  className="grid size-9 place-items-center rounded-xl border border-line bg-surface text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                >
                  <ChevronRight aria-hidden="true" className="size-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={handleJumpToday}
                className="min-h-9 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-forest transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
              >
                Today
              </button>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div
                role="group"
                aria-label="Filter calendar by schedule type"
                className="grid grid-cols-2 gap-1 rounded-xl bg-soft p-1 sm:inline-flex sm:flex-wrap"
              >
                {filterTabs.map((tab) => {
                  const isActive = categoryFilter === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      aria-pressed={isActive}
                      onClick={() => setCategoryFilter(tab.id)}
                      className={cn(
                        "inline-flex min-h-9 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-8",
                        isActive
                          ? "bg-surface text-deep shadow-xs"
                          : "text-muted hover:text-deep",
                      )}
                    >
                      <span>{tab.label}</span>
                      <span className="text-[11px] font-medium text-muted tabular-nums">
                        {tab.count}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        ) : null}

        {hasSchool ? (
          <div
            aria-label="Calendar legend"
            className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted"
          >
            {Object.entries(CATEGORY_META).map(([categoryKey, meta]) => {
              const Icon = meta.icon;
              return (
                <span
                  key={categoryKey}
                  className="inline-flex items-center gap-1.5"
                >
                  <span
                    aria-hidden="true"
                    className={cn("size-2.5 rounded-[3px]", meta.indicatorClass)}
                  />
                  <Icon aria-hidden="true" className="size-3.5 text-muted" />
                  <span className="font-medium text-deep">
                    {meta.pluralLabel}
                  </span>
                </span>
              );
            })}
          </div>
        ) : null}
      </div>

      {!hasSchool && !isLoading ? (
        <div className="pt-5">
          <p className="text-sm font-semibold text-deep">No school selected</p>
          <p className="mt-1 text-xs leading-5 text-muted">
            Select or onboard a school to view its academic calendar, holidays,
            and examination dates.
          </p>
        </div>
      ) : isLoading ? (
        <CalendarSkeleton />
      ) : isError ? (
        <div className="pt-5">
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
                  Unable to load school calendar
                </p>
                <p className="mt-0.5 text-xs text-muted">
                  {errorMessage || "Check your connection and try again."}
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
        </div>
      ) : (
        <div className="grid gap-6 pt-5 lg:grid-cols-[minmax(0,1fr)_20.5rem]">
          <div className="min-w-0">
            <div
              role="grid"
              aria-label={`${formatMonthHeading(activeMonthKey)} calendar grid`}
              className="overflow-hidden rounded-xl border border-line"
            >
              <div
                role="row"
                className="grid grid-cols-7 border-b border-line bg-soft/65"
              >
                {CALENDAR_WEEKDAYS.map((weekday) => (
                  <div
                    key={weekday}
                    role="columnheader"
                    className="border-r border-line-soft px-1.5 py-2 text-center text-[11px] font-semibold tracking-wide text-muted uppercase last:border-r-0 sm:px-2.5 sm:text-left"
                  >
                    {weekday}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7">
                {matrix.cells.map((cell, index) => {
                  const dayEvents = eventsByDate.get(cell.dateIso) || [];
                  const isSelected = cell.dateIso === activeSelectedDate;
                  const visibleDesktopEvents = dayEvents.slice(0, 3);
                  const overflowCount = Math.max(0, dayEvents.length - 3);
                  const isLastColumn = (index + 1) % 7 === 0;
                  const isLastRow = index >= matrix.cells.length - 7;

                  return (
                    <button
                      key={cell.dateIso}
                      type="button"
                      role="gridcell"
                      aria-label={`${formatCalendarDateHeading(cell.dateIso)}, ${dayEvents.length} ${dayEvents.length === 1 ? "schedule item" : "schedule items"}`}
                      aria-pressed={isSelected}
                      onClick={() => handleSelectDate(cell.dateIso)}
                      className={cn(
                        "group flex min-h-13 flex-col items-start justify-start p-1.5 text-left transition-colors focus-visible:z-10 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-forest focus-visible:outline-none sm:min-h-[6.75rem] sm:p-2",
                        !isLastColumn && "border-r border-line",
                        !isLastRow && "border-b border-line",
                        !cell.inMonth
                          ? "bg-soft/45 text-muted/70"
                          : cell.isWeekend
                            ? "bg-soft/20 text-deep"
                            : "bg-surface text-deep",
                        isSelected
                          ? "bg-mint-soft/75 ring-2 ring-inset ring-forest"
                          : "hover:bg-soft/55",
                      )}
                    >
                      <div className="flex w-full items-center justify-between gap-1">
                        <span
                          className={cn(
                            "inline-flex min-w-6 items-center justify-center rounded-md px-1 py-0.5 text-xs font-semibold tabular-nums",
                            cell.isToday
                              ? "bg-forest text-on-forest"
                              : cell.inMonth
                                ? "text-deep"
                                : "text-muted/75",
                          )}
                        >
                          {cell.dayNumber}
                        </span>
                        {dayEvents.length > 0 ? (
                          <span className="hidden text-[10px] font-medium text-muted tabular-nums sm:inline">
                            {dayEvents.length}
                          </span>
                        ) : null}
                      </div>

                      {dayEvents.length > 0 ? (
                        <>
                          <div className="mt-1.5 flex flex-wrap gap-1 sm:hidden">
                            {dayEvents.slice(0, 3).map((evt) => {
                              const meta =
                                CATEGORY_META[evt.normalizedCategory] ||
                                CATEGORY_META[CALENDAR_CATEGORIES.ACADEMIC];
                              return (
                                <span
                                  key={`${cell.dateIso}-dot-${evt.id}`}
                                  aria-hidden="true"
                                  className={cn(
                                    "h-1.5 w-3 rounded-[2px]",
                                    meta.indicatorClass,
                                  )}
                                />
                              );
                            })}
                          </div>

                          <div className="mt-1.5 hidden w-full flex-col gap-1 sm:flex">
                            {visibleDesktopEvents.map((evt) => {
                              const meta =
                                CATEGORY_META[evt.normalizedCategory] ||
                                CATEGORY_META[CALENDAR_CATEGORIES.ACADEMIC];
                              const EventIcon = meta.icon;
                              return (
                                <span
                                  key={`${cell.dateIso}-${evt.id}`}
                                  title={`${evt.title}${evt.subtitle ? ` — ${evt.subtitle}` : ""}`}
                                  className={cn(
                                    "flex w-full min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] leading-4 font-medium",
                                    meta.cellItemClass,
                                  )}
                                >
                                  <EventIcon
                                    aria-hidden="true"
                                    className="size-3 shrink-0"
                                  />
                                  <span className="truncate">{evt.title}</span>
                                </span>
                              );
                            })}
                            {overflowCount > 0 ? (
                              <span className="px-1 text-[10px] font-semibold text-muted tabular-nums">
                                +{overflowCount} more
                              </span>
                            ) : null}
                          </div>
                        </>
                      ) : null}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <aside
            aria-label="Selected day and month schedule"
            className="flex flex-col gap-5 border-t border-line-soft pt-4 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-6"
          >
            <div>
              <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                Selected date
              </p>
              <div className="mt-1 flex items-baseline justify-between gap-2">
                <h4 className="text-sm font-semibold text-deep tabular-nums">
                  {formatCalendarDateHeading(activeSelectedDate)}
                </h4>
                <span className="text-xs text-muted tabular-nums">
                  {selectedDayEvents.length}{" "}
                  {selectedDayEvents.length === 1 ? "item" : "items"}
                </span>
              </div>

              {selectedDayEvents.length > 0 ? (
                <ul className="mt-3 divide-y divide-line-soft border-y border-line-soft">
                  {selectedDayEvents.map((evt) => {
                    const meta =
                      CATEGORY_META[evt.normalizedCategory] ||
                      CATEGORY_META[CALENDAR_CATEGORIES.ACADEMIC];
                    const EventIcon = meta.icon;
                    const hasSpan = evt.endDate && evt.endDate > evt.date;
                    return (
                      <li key={`day-${evt.id}`} className="py-3">
                        <div className="flex items-start gap-2.5">
                          <span
                            className={cn(
                              "mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg",
                              meta.detailBadgeClass,
                            )}
                          >
                            <EventIcon aria-hidden="true" className="size-3.5" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-deep">
                              {evt.title}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              <span>{evt.categoryLabel || meta.label}</span>
                              {hasSpan ? (
                                <>
                                  <span aria-hidden="true"> · </span>
                                  <span className="tabular-nums">
                                    {formatCalendarShortDate(evt.date)} –{" "}
                                    {formatCalendarShortDate(evt.endDate)}
                                  </span>
                                </>
                              ) : null}
                            </p>
                            {evt.subtitle ? (
                              <p className="mt-1 text-xs leading-4 text-muted">
                                {evt.subtitle}
                              </p>
                            ) : null}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-3 rounded-xl border border-line-soft bg-soft/45 px-3.5 py-4">
                  <p className="text-xs font-semibold text-deep">
                    No events scheduled on this day
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted">
                    Choose any highlighted date in the calendar grid or pick an
                    item below.
                  </p>
                </div>
              )}
            </div>

            <div className="min-w-0">
              <div className="flex items-center justify-between gap-2">
                <p className="text-[11px] font-semibold tracking-wider text-muted uppercase">
                  Schedule for {formatMonthHeading(activeMonthKey)}
                </p>
                <span className="text-xs text-muted tabular-nums">
                  {monthEventsList.length}
                </span>
              </div>

              {monthEventsList.length > 0 ? (
                <ul className="mt-2.5 max-h-72 space-y-1.5 overflow-y-auto pr-1">
                  {monthEventsList.map((evt) => {
                    const meta =
                      CATEGORY_META[evt.normalizedCategory] ||
                      CATEGORY_META[CALENDAR_CATEGORIES.ACADEMIC];
                    const isRowSelected = evt.date === activeSelectedDate;
                    return (
                      <li key={`month-list-${evt.id}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectDate(evt.date)}
                          className={cn(
                            "flex w-full items-center gap-2.5 rounded-xl border px-2.5 py-2 text-left transition-colors focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none",
                            isRowSelected
                              ? "border-forest/40 bg-mint-soft/75"
                              : "border-line-soft bg-surface hover:bg-soft/60",
                          )}
                        >
                          <span
                            aria-hidden="true"
                            className={cn(
                              "h-7 w-1.5 shrink-0 rounded-sm",
                              meta.indicatorClass,
                            )}
                          />
                          <div className="min-w-0 flex-1">
                            <p className="truncate text-xs font-semibold text-deep">
                              {evt.title}
                            </p>
                            <p className="mt-0.5 flex items-center gap-1.5 text-[11px] text-muted tabular-nums">
                              <span>{formatCalendarShortDate(evt.date)}</span>
                              <span aria-hidden="true">·</span>
                              <span className="truncate">
                                {evt.categoryLabel || meta.label}
                              </span>
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              ) : (
                <div className="mt-2.5 rounded-xl border border-line-soft bg-soft/45 px-3.5 py-4">
                  <div className="flex items-start gap-2.5">
                    <CalendarDays
                      aria-hidden="true"
                      className="mt-0.5 size-4 shrink-0 text-muted"
                    />
                    <div>
                      <p className="text-xs font-semibold text-deep">
                        {categoryFilter === CALENDAR_CATEGORIES.ALL
                          ? "No dates scheduled this month"
                          : "No matching schedules this month"}
                      </p>
                      <div className="mt-2 flex flex-wrap gap-2">
                        {categoryFilter !== CALENDAR_CATEGORIES.ALL ? (
                          <button
                            type="button"
                            onClick={() =>
                              setCategoryFilter(CALENDAR_CATEGORIES.ALL)
                            }
                            className="text-xs font-semibold text-forest underline-offset-2 hover:underline focus-visible:outline-none"
                          >
                            Show all categories
                          </button>
                        ) : (
                          <button
                            type="button"
                            onClick={handleJumpToday}
                            className="text-xs font-semibold text-forest underline-offset-2 hover:underline focus-visible:outline-none"
                          >
                            Jump to current month
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </aside>
        </div>
      )}
    </section>
  );
}
