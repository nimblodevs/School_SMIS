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

  const filtered = events
    .filter((item) => {
      if (!item?.date) return false;
      if (effectiveDate) return item.date === effectiveDate;
      if (item.date < effectiveFrom) return false;
      if (effectiveTo && item.date > effectiveTo) return false;
      return true;
    })
    .sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      if (a.category !== b.category) {
        return a.category === "EXAM" ? -1 : 1;
      }
      return String(a.title || "").localeCompare(String(b.title || ""));
    });

  const safeLimit = Math.min(50, Math.max(1, Number(limit) || 20));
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

  return {
    date: effectiveDate || null,
    fromDate: effectiveFrom,
    toDate: effectiveTo,
    counts,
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
      eq(terms.startDate, effectiveDate),
      eq(terms.endDate, effectiveDate),
    );
  } else {
    examFilters.push(gte(exams.examDate, effectiveFrom));
    assessmentFilters.push(gte(assessments.dueDate, effectiveFrom));
    if (effectiveTo) {
      examFilters.push(lte(exams.examDate, effectiveTo));
      assessmentFilters.push(lte(assessments.dueDate, effectiveTo));
      termRangeBounds.push(
        and(gte(terms.startDate, effectiveFrom), lte(terms.startDate, effectiveTo)),
        and(gte(terms.endDate, effectiveFrom), lte(terms.endDate, effectiveTo)),
      );
    } else {
      termRangeBounds.push(
        gte(terms.startDate, effectiveFrom),
        gte(terms.endDate, effectiveFrom),
      );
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
      .limit(50),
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
      .limit(50),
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
      .limit(20),
  ]);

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
        category: isActivity ? "ACTIVITY" : "EXAM",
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
          category: "ACTIVITY",
          categoryLabel: "School term",
          title: `${row.name} begins`,
          subtitle: row.academicYearName || "Academic calendar",
          date: row.startDate,
        },
      ];
      if (row.endDate && row.endDate !== row.startDate) {
        items.push({
          id: `term-end:${row.id}`,
          category: "ACTIVITY",
          categoryLabel: "School term",
          title: `${row.name} closes`,
          subtitle: row.academicYearName || "Academic calendar",
          date: row.endDate,
        });
      }
      return items;
    }),
  ];

  return buildUpcomingEventsPayload({
    events: rawEvents,
    date: effectiveDate,
    fromDate: effectiveFrom,
    toDate: effectiveTo,
    limit,
  });
}
