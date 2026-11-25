const monthYearFormatter = new Intl.DateTimeFormat("en-US", {
  month: "long",
  year: "numeric",
  timeZone: "UTC",
});

const fullDateFormatter = new Intl.DateTimeFormat("en-US", {
  weekday: "long",
  month: "long",
  day: "numeric",
  year: "numeric",
  timeZone: "UTC",
});

const shortDateFormatter = new Intl.DateTimeFormat("en-US", {
  month: "short",
  day: "numeric",
  timeZone: "UTC",
});

export const CALENDAR_WEEKDAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

export const CALENDAR_CATEGORIES = {
  ALL: "ALL",
  ACADEMIC: "ACADEMIC",
  HOLIDAY: "HOLIDAY",
  EXAM: "EXAM",
};

export function getTodayIsoDate() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

export function parseIsoDateUtc(dateString) {
  if (!dateString || typeof dateString !== "string") return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateString.trim());
  if (!match) return null;
  const [, yearStr, monthStr, dayStr] = match;
  const year = Number(yearStr);
  const month = Number(monthStr);
  const day = Number(dayStr);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  if (
    parsed.getUTCFullYear() !== year ||
    parsed.getUTCMonth() !== month - 1 ||
    parsed.getUTCDate() !== day
  ) {
    return null;
  }
  return parsed;
}

export function toIsoDateUtc(date) {
  return date.toISOString().slice(0, 10);
}

export function formatMonthKey(year, monthIndex) {
  return `${year}-${String(monthIndex + 1).padStart(2, "0")}`;
}

export function parseMonthKey(monthKey) {
  const match = /^(\d{4})-(\d{2})$/.exec(String(monthKey || "").trim());
  if (match) {
    const year = Number(match[1]);
    const monthIndex = Number(match[2]) - 1;
    if (monthIndex >= 0 && monthIndex <= 11) {
      return { year, monthIndex };
    }
  }
  const now = new Date();
  return { year: now.getFullYear(), monthIndex: now.getMonth() };
}

export function shiftMonthKey(monthKey, deltaMonths) {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const shifted = new Date(Date.UTC(year, monthIndex + deltaMonths, 1));
  return formatMonthKey(shifted.getUTCFullYear(), shifted.getUTCMonth());
}

export function formatMonthHeading(monthKey) {
  const { year, monthIndex } = parseMonthKey(monthKey);
  return monthYearFormatter.format(new Date(Date.UTC(year, monthIndex, 1)));
}

export function formatCalendarDateHeading(dateIso) {
  const parsed = parseIsoDateUtc(dateIso);
  return parsed ? fullDateFormatter.format(parsed) : dateIso;
}

export function formatCalendarShortDate(dateIso) {
  const parsed = parseIsoDateUtc(dateIso);
  return parsed ? shortDateFormatter.format(parsed) : dateIso;
}

export function buildCalendarMatrix(monthKey, todayIso = getTodayIsoDate()) {
  const { year, monthIndex } = parseMonthKey(monthKey);
  const firstOfMonth = new Date(Date.UTC(year, monthIndex, 1));
  const startOffset = (firstOfMonth.getUTCDay() + 6) % 7; // Mon = 0 .. Sun = 6
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  const firstVisible = new Date(Date.UTC(year, monthIndex, 1 - startOffset));
  const cells = [];

  for (let index = 0; index < totalCells; index += 1) {
    const cellDate = new Date(firstVisible.getTime() + index * 86_400_000);
    const dateIso = toIsoDateUtc(cellDate);
    const dayOfWeek = cellDate.getUTCDay();
    cells.push({
      dateIso,
      dayNumber: cellDate.getUTCDate(),
      inMonth:
        cellDate.getUTCFullYear() === year &&
        cellDate.getUTCMonth() === monthIndex,
      isWeekend: dayOfWeek === 0 || dayOfWeek === 6,
      isToday: dateIso === todayIso,
    });
  }

  return {
    monthKey: formatMonthKey(year, monthIndex),
    fromDate: cells[0].dateIso,
    toDate: cells[cells.length - 1].dateIso,
    monthStartIso: formatMonthKey(year, monthIndex) + "-01",
    monthEndIso: `${formatMonthKey(year, monthIndex)}-${String(daysInMonth).padStart(2, "0")}`,
    cells,
  };
}

export function normalizeCalendarCategory(event) {
  const rawCategory = String(event?.category || "").toUpperCase();
  if (rawCategory === "EXAM") return CALENDAR_CATEGORIES.EXAM;
  if (rawCategory === "HOLIDAY") return CALENDAR_CATEGORIES.HOLIDAY;

  const label = `${event?.categoryLabel || ""} ${event?.title || ""}`.toLowerCase();
  if (
    label.includes("holiday") ||
    label.includes("mid-term break") ||
    label.includes("midterm break")
  ) {
    return CALENDAR_CATEGORIES.HOLIDAY;
  }
  return CALENDAR_CATEGORIES.ACADEMIC;
}

export function computeCalendarCategoryCounts(events = [], monthStartIso, monthEndIso) {
  return events.reduce(
    (acc, event) => {
      if (!event?.date) return acc;
      const start = event.date;
      const end = event.endDate && event.endDate >= start ? event.endDate : start;
      if (monthStartIso && end < monthStartIso) return acc;
      if (monthEndIso && start > monthEndIso) return acc;

      const normalized = normalizeCalendarCategory(event);
      acc.total += 1;
      if (normalized === CALENDAR_CATEGORIES.EXAM) acc.exams += 1;
      else if (normalized === CALENDAR_CATEGORIES.HOLIDAY) acc.holidays += 1;
      else acc.academic += 1;
      return acc;
    },
    { total: 0, academic: 0, holidays: 0, exams: 0 },
  );
}

const categorySortWeight = {
  [CALENDAR_CATEGORIES.EXAM]: 0,
  [CALENDAR_CATEGORIES.HOLIDAY]: 1,
  [CALENDAR_CATEGORIES.ACADEMIC]: 2,
};

export function mapEventsToCalendarDates(
  events = [],
  { fromDate, toDate, categoryFilter = CALENDAR_CATEGORIES.ALL } = {},
) {
  const byDate = new Map();
  const minDate = parseIsoDateUtc(fromDate);
  const maxDate = parseIsoDateUtc(toDate);

  for (const event of events) {
    const start = parseIsoDateUtc(event?.date);
    if (!start) continue;
    const rawEnd = parseIsoDateUtc(event?.endDate);
    const end = rawEnd && rawEnd >= start ? rawEnd : start;
    const normalizedCategory = normalizeCalendarCategory(event);

    if (
      categoryFilter !== CALENDAR_CATEGORIES.ALL &&
      normalizedCategory !== categoryFilter
    ) {
      continue;
    }

    const clampedStart = minDate && start < minDate ? minDate : start;
    const clampedEnd = maxDate && end > maxDate ? maxDate : end;
    if (clampedEnd < clampedStart) continue;

    const enrichedEvent = {
      ...event,
      normalizedCategory,
    };

    for (
      let cursor = new Date(clampedStart.getTime());
      cursor <= clampedEnd;
      cursor.setUTCDate(cursor.getUTCDate() + 1)
    ) {
      const key = toIsoDateUtc(cursor);
      const list = byDate.get(key) || [];
      list.push(enrichedEvent);
      byDate.set(key, list);
    }
  }

  for (const [key, list] of byDate.entries()) {
    list.sort((a, b) => {
      const weightDiff =
        (categorySortWeight[a.normalizedCategory] ?? 3) -
        (categorySortWeight[b.normalizedCategory] ?? 3);
      if (weightDiff !== 0) return weightDiff;
      return String(a.title || "").localeCompare(String(b.title || ""));
    });
    byDate.set(key, list);
  }

  return byDate;
}
