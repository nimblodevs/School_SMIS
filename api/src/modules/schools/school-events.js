import { and, asc, eq, gte, isNotNull, lte, or } from "drizzle-orm";
import {
  academicYears,
  assessments,
  exams,
  learningAreas,
  subjects,
  terms,
} from "../../db/schema.js";
import { BadRequestError } from "../../shared/errors/AppError.js";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const ASSESSMENT_TYPE_LABELS = {
  DIAGNOSTIC: "Diagnostic assessment",
  FORMATIVE: "Formative assessment",
  SCHOOL_BASED_ASSESSMENT: "School-based assessment",
  PROJECT: "Project activity",
  PRACTICAL: "Practical activity",
  OBSERVATION: "Observation activity",
  PORTFOLIO: "Portfolio review",
  ORAL: "Oral assessment",
  WRITTEN: "Written assessment",
  PERFORMANCE: "Performance activity",
  NATIONAL_ASSESSMENT: "National assessment",
};

const ACTIVITY_ASSESSMENT_TYPES = new Set([
  "PROJECT",
  "PRACTICAL",
  "OBSERVATION",
  "PORTFOLIO",
  "PERFORMANCE",
]);

export function normalizeEventDate(value, fieldName = "date") {
  if (value === undefined || value === null || value === "") return undefined;
  const normalized = String(value).trim();
  if (!DATE_PATTERN.test(normalized)) {
    throw new BadRequestError(`${fieldName} must be in YYYY-MM-DD format.`);
  }
  const parsed = new Date(`${normalized}T00:00:00.000Z`);
  if (
    Number.isNaN(parsed.getTime()) ||
    parsed.toISOString().slice(0, 10) !== normalized
  ) {
    throw new BadRequestError(`${fieldName} must be a valid calendar date.`);
  }
  return normalized;
}

function addDaysIso(isoDate, deltaDays) {
  const parsed = new Date(`${isoDate}T00:00:00.000Z`);
  parsed.setUTCDate(parsed.getUTCDate() + deltaDays);
  return parsed.toISOString().slice(0, 10);
}

function computeEasterSundayIso(year) {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

export function buildPublicHolidaysForYear(year) {
  const easterSunday = computeEasterSundayIso(year);
  const goodFriday = addDaysIso(easterSunday, -2);
  const easterMonday = addDaysIso(easterSunday, 1);

  return [
    {
      id: `holiday:new-year-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "New Year's Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-01-01`,
    },
    {
      id: `holiday:good-friday-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Good Friday",
      subtitle: "National public holiday · School closed",
      date: goodFriday,
    },
    {
      id: `holiday:easter-monday-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Easter Monday",
      subtitle: "National public holiday · School closed",
      date: easterMonday,
    },
    {
      id: `holiday:labour-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Labour Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-05-01`,
    },
    {
      id: `holiday:madaraka-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Madaraka Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-06-01`,
    },
    {
      id: `holiday:mazingira-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Mazingira Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-10-10`,
    },
    {
      id: `holiday:mashujaa-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Mashujaa Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-10-20`,
    },
    {
      id: `holiday:jamhuri-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Jamhuri Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-12-12`,
    },
    {
      id: `holiday:christmas-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Christmas Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-12-25`,
    },
    {
      id: `holiday:boxing-day-${year}`,
      category: "HOLIDAY",
      categoryLabel: "Public holiday",
      title: "Utamaduni / Boxing Day",
      subtitle: "National public holiday · School closed",
      date: `${year}-12-26`,
    },
  ];
}

function buildMidTermBreakEvent(termRow) {
  if (!termRow?.startDate || !termRow?.endDate) return null;
  const start = new Date(`${termRow.startDate}T00:00:00.000Z`);
  const end = new Date(`${termRow.endDate}T00:00:00.000Z`);
  const durationDays = Math.round((end.getTime() - start.getTime()) / 86_400_000);
  if (!Number.isFinite(durationDays) || durationDays < 45) return null;

  const midpoint = new Date(start.getTime() + Math.floor(durationDays / 2) * 86_400_000);
  const utcDay = midpoint.getUTCDay();
  const offsetToThursday = 4 - utcDay;
  midpoint.setUTCDate(midpoint.getUTCDate() + offsetToThursday);
  const breakStart = midpoint.toISOString().slice(0, 10);
  const breakEnd = addDaysIso(breakStart, 1);

  if (breakStart <= termRow.startDate || breakEnd >= termRow.endDate) return null;

  return {
    id: `term-midbreak:${termRow.id}`,
    category: "HOLIDAY",
    categoryLabel: "Mid-term break",
    title: `${termRow.name} Mid-Term Break`,
    subtitle: [termRow.academicYearName || "Academic calendar", "2-day break"]
      .filter(Boolean)
      .join(" · "),
    date: breakStart,
    endDate: breakEnd,
  };
}

export function buildUpcomingEventsPayload({
  events = [],
  date,
  fromDate,
  toDate,
  limit = 20,
}) {
  const effectiveDate = normalizeEventDate(date, "date");
  const effectiveFrom = effectiveDate
    ? effectiveDate
    : normalizeEventDate(fromDate, "fromDate") ||
      new Date().toISOString().slice(0, 10);
  const effectiveTo = effectiveDate
    ? effectiveDate
    : normalizeEventDate(toDate, "toDate") || null;

  if (effectiveTo && effectiveFrom && effectiveTo < effectiveFrom) {
    throw new BadRequestError("toDate must be on or after fromDate.");
  }

  const categoryPriority = {
    EXAM: 0,
    HOLIDAY: 1,
    ACADEMIC: 2,
    ACTIVITY: 3,
  };

  const filtered = events
    .filter((item) => {
      if (!item?.date) return false;
      const itemStart = item.date;
      const itemEnd =
        item.endDate && item.endDate >= itemStart ? item.endDate : itemStart;
      if (effectiveDate) {
        return itemStart <= effectiveDate && itemEnd >= effectiveDate;
      }
      if (itemEnd < effectiveFrom) return false;
      if (effectiveTo && itemStart > effectiveTo) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      const priorityA = categoryPriority[a.category] ?? 3;
      const priorityB = categoryPriority[b.category] ?? 3;
      if (priorityA !== priorityB) return priorityA - priorityB;
      return String(a.title || "").localeCompare(String(b.title || ""));
    });

  const safeLimit = Math.min(200, Math.max(1, Number(limit) || 20));
  const sliced = filtered.slice(0, safeLimit);
  const counts = filtered.reduce(
    (acc, item) => {
      acc.total += 1;
      if (item.category === "EXAM") acc.exams += 1;
      else acc.activities += 1;
      return acc;
    },
    { total: 0, exams: 0, activities: 0 },
  );
  const categoryCounts = filtered.reduce(
    (acc, item) => {
      if (item.category === "EXAM") acc.exams += 1;
      else if (item.category === "HOLIDAY") acc.holidays += 1;
      else acc.academic += 1;
      return acc;
    },
    { academic: 0, holidays: 0, exams: 0 },
  );

  return {
    date: effectiveDate || null,
    fromDate: effectiveFrom,
    toDate: effectiveTo,
    counts,
    categoryCounts,
    events: sliced,
  };
}

export async function fetchSchoolUpcomingEvents(
  db,
  schoolId,
  { date, fromDate, toDate, limit = 20 } = {},
) {
  const effectiveDate = normalizeEventDate(date, "date");
  const effectiveFrom = effectiveDate
    ? effectiveDate
    : normalizeEventDate(fromDate, "fromDate") ||
      new Date().toISOString().slice(0, 10);
  const effectiveTo = effectiveDate
    ? effectiveDate
    : normalizeEventDate(toDate, "toDate") || null;

  if (effectiveTo && effectiveFrom && effectiveTo < effectiveFrom) {
    throw new BadRequestError("toDate must be on or after fromDate.");
  }

  const examFilters = [eq(exams.schoolId, schoolId)];
  const assessmentFilters = [
    eq(assessments.schoolId, schoolId),
    isNotNull(assessments.dueDate),
  ];
  const termRangeBounds = [];

  if (effectiveDate) {
    examFilters.push(eq(exams.examDate, effectiveDate));
    assessmentFilters.push(eq(assessments.dueDate, effectiveDate));
    termRangeBounds.push(
      and(lte(terms.startDate, effectiveDate), gte(terms.endDate, effectiveDate)),
    );
  } else {
    examFilters.push(gte(exams.examDate, effectiveFrom));
    assessmentFilters.push(gte(assessments.dueDate, effectiveFrom));
    if (effectiveTo) {
      examFilters.push(lte(exams.examDate, effectiveTo));
      assessmentFilters.push(lte(assessments.dueDate, effectiveTo));
      termRangeBounds.push(
        and(lte(terms.startDate, effectiveTo), gte(terms.endDate, effectiveFrom)),
      );
    } else {
      termRangeBounds.push(gte(terms.endDate, effectiveFrom));
    }
  }

  const [examRows, assessmentRows, termRows] = await Promise.all([
    db
      .select({
        id: exams.id,
        name: exams.name,
        examDate: exams.examDate,
        maxScore: exams.maxScore,
        termName: terms.name,
        subjectName: subjects.name,
        subjectCode: subjects.code,
      })
      .from(exams)
      .leftJoin(terms, eq(terms.id, exams.termId))
      .leftJoin(subjects, eq(subjects.id, exams.subjectId))
      .where(and(...examFilters))
      .orderBy(asc(exams.examDate), asc(exams.name))
      .limit(100),
    db
      .select({
        id: assessments.id,
        title: assessments.title,
        type: assessments.type,
        description: assessments.description,
        dueDate: assessments.dueDate,
        termName: terms.name,
        learningAreaName: learningAreas.name,
      })
      .from(assessments)
      .leftJoin(terms, eq(terms.id, assessments.termId))
      .leftJoin(learningAreas, eq(learningAreas.id, assessments.learningAreaId))
      .where(and(...assessmentFilters))
      .orderBy(asc(assessments.dueDate), asc(assessments.title))
      .limit(100),
    db
      .select({
        id: terms.id,
        name: terms.name,
        startDate: terms.startDate,
        endDate: terms.endDate,
        academicYearName: academicYears.name,
      })
      .from(terms)
      .leftJoin(academicYears, eq(academicYears.id, terms.academicYearId))
      .where(and(eq(terms.schoolId, schoolId), or(...termRangeBounds)))
      .orderBy(asc(terms.startDate))
      .limit(30),
  ]);

  const holidayHorizonEnd =
    effectiveDate || effectiveTo || addDaysIso(effectiveFrom, 365);
  const startYear = Number(effectiveFrom.slice(0, 4));
  const endYear = Math.min(startYear + 2, Number(holidayHorizonEnd.slice(0, 4)));
  const publicHolidays = [];
  for (let year = startYear; year <= endYear; year += 1) {
    publicHolidays.push(...buildPublicHolidaysForYear(year));
  }

  const rawEvents = [
    ...examRows.map((row) => ({
      id: `exam:${row.id}`,
      category: "EXAM",
      categoryLabel: "Exam",
      title: row.subjectName ? `${row.name} · ${row.subjectName}` : row.name,
      subtitle: [
        row.termName,
        row.subjectCode,
        row.maxScore ? `Max score ${row.maxScore}` : null,
      ]
        .filter(Boolean)
        .join(" · "),
      date: row.examDate,
    })),
    ...assessmentRows.map((row) => {
      const isActivity = ACTIVITY_ASSESSMENT_TYPES.has(row.type);
      return {
        id: `assessment:${row.id}`,
        category: isActivity ? "ACADEMIC" : "EXAM",
        categoryLabel: ASSESSMENT_TYPE_LABELS[row.type] || "Assessment",
        title: row.title,
        subtitle: [row.learningAreaName, row.termName, row.description]
          .filter(Boolean)
          .join(" · "),
        date: row.dueDate,
      };
    }),
    ...termRows.flatMap((row) => {
      const items = [
        {
          id: `term-start:${row.id}`,
          category: "ACADEMIC",
          categoryLabel: "Academic date",
          title: `${row.name} begins`,
          subtitle: row.academicYearName || "Academic calendar",
          date: row.startDate,
        },
      ];
      if (row.endDate && row.endDate !== row.startDate) {
        items.push({
          id: `term-end:${row.id}`,
          category: "ACADEMIC",
          categoryLabel: "Academic date",
          title: `${row.name} closes`,
          subtitle: row.academicYearName || "Academic calendar",
          date: row.endDate,
        });
      }
      const midBreak = buildMidTermBreakEvent(row);
      if (midBreak) {
        items.push(midBreak);
      }
      return items;
    }),
    ...publicHolidays,
  ];

  return buildUpcomingEventsPayload({
    events: rawEvents,
    date: effectiveDate,
    fromDate: effectiveFrom,
    toDate: effectiveTo,
    limit,
  });
}
