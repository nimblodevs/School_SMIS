export const WEEKDAYS = [
  "MONDAY",
  "TUESDAY",
  "WEDNESDAY",
  "THURSDAY",
  "FRIDAY",
  "SATURDAY",
];

export const WEEKDAY_LABELS = {
  MONDAY: "Monday",
  TUESDAY: "Tuesday",
  WEDNESDAY: "Wednesday",
  THURSDAY: "Thursday",
  FRIDAY: "Friday",
  SATURDAY: "Saturday",
};

const PRACTICAL_SUBJECT_KEYWORDS = [
  "CHEM",
  "PHYSICS",
  "BIO",
  "SCIENCE",
  "ICT",
  "COMPUTER",
  "LAB",
  "AGRIC",
  "HOME SCIENCE",
  "ART",
  "MUSIC",
  "PE",
  "PHYSICAL",
];

export function normalizeTimeString(value) {
  if (!value) return null;
  const trimmed = String(value).trim();
  const match = trimmed.match(/^(\d{2}):(\d{2})(?::(\d{2}))?$/);
  if (!match) return null;
  return `${match[1]}:${match[2]}:${match[3] || "00"}`;
}

export function timeToMinutes(value) {
  const normalized = normalizeTimeString(value);
  if (!normalized) return null;
  const [hours, minutes] = normalized.split(":").map(Number);
  return hours * 60 + minutes;
}

export function timesOverlap(startA, endA, startB, endB) {
  const a0 = timeToMinutes(startA);
  const a1 = timeToMinutes(endA);
  const b0 = timeToMinutes(startB);
  const b1 = timeToMinutes(endB);
  if (a0 == null || a1 == null || b0 == null || b1 == null) return false;
  return a0 < b1 && b0 < a1;
}

export function getWeekdayFromIsoDate(dateIso) {
  const match = String(dateIso || "").match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const dt = new Date(
    Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
  );
  const map = [
    "SUNDAY",
    "MONDAY",
    "TUESDAY",
    "WEDNESDAY",
    "THURSDAY",
    "FRIDAY",
    "SATURDAY",
  ];
  return map[dt.getUTCDay()] || null;
}

export function getEffectivePeriodsForDay(periods = [], dayOfWeek = null) {
  const active = periods.filter((p) => p.isActive !== false);
  const daySpecific = dayOfWeek
    ? active.filter((p) => p.dayOfWeek === dayOfWeek)
    : [];
  const list =
    daySpecific.length > 0
      ? daySpecific
      : active.filter((p) => !p.dayOfWeek);
  return [...list].sort(
    (a, b) =>
      Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0) ||
      String(a.startTime || "").localeCompare(String(b.startTime || "")),
  );
}

export function findNextConsecutiveLessonPeriod(periods = [], periodId, dayOfWeek) {
  const dayPeriods = getEffectivePeriodsForDay(periods, dayOfWeek);
  const idx = dayPeriods.findIndex((p) => p.id === periodId);
  if (idx < 0 || idx + 1 >= dayPeriods.length) return null;
  const next = dayPeriods[idx + 1];
  if (next.type !== "LESSON") return null;
  return next;
}

function doesCoCurricularVenueMatchRoom(venue, room) {
  if (!venue || !room) return false;
  const v = String(venue).trim().toUpperCase();
  const roomName = String(room.name || "").trim().toUpperCase();
  const roomCode = String(room.code || "").trim().toUpperCase();
  if (!v) return false;
  return v === roomName || (roomCode && v === roomCode) || v.includes(roomName);
}

function subjectLooksPractical(subject) {
  if (!subject) return false;
  const combined = `${subject.code || ""} ${subject.name || ""}`.toUpperCase();
  return PRACTICAL_SUBJECT_KEYWORDS.some((kw) => combined.includes(kw));
}

export function evaluatePlacementConflicts({
  candidate,
  entries = [],
  settings = {},
  periods = [],
  rooms = [],
  allocations = [],
  availabilities = [],
  subjects = [],
  coCurricularSessions = [],
  ignoreEntryIds = [],
}) {
  const hardConflicts = [];
  const softWarnings = [];

  const ignoreSet = new Set(ignoreEntryIds.filter(Boolean));
  const otherEntries = entries.filter((e) => !ignoreSet.has(e.id));

  const periodMap = new Map(periods.map((p) => [p.id, p]));
  const roomMap = new Map(rooms.map((r) => [r.id, r]));
  const subjectMap = new Map(subjects.map((s) => [s.id, s]));

  const targetPeriod = periodMap.get(candidate.periodId);
  if (!targetPeriod) {
    hardConflicts.push({
      code: "PERIOD_NOT_FOUND",
      message: "Selected timetable period does not exist.",
    });
    return {
      hasHardConflicts: true,
      hardConflicts,
      softWarnings,
      secondPeriod: null,
    };
  }

  if (targetPeriod.type !== "LESSON") {
    hardConflicts.push({
      code: "NON_LESSON_PERIOD",
      message: `Cannot place a class inside ${targetPeriod.name} (${targetPeriod.type}).`,
    });
  }

  const slotsToCheck = [targetPeriod];
  let secondPeriod = null;

  if (candidate.isDouble) {
    if (settings.allowDoublePeriods === false) {
      hardConflicts.push({
        code: "DOUBLE_PERIOD_DISABLED",
        message: "Double periods are disabled in timetable settings.",
      });
    } else {
      secondPeriod = findNextConsecutiveLessonPeriod(
        periods,
        targetPeriod.id,
        candidate.dayOfWeek,
      );
      if (!secondPeriod) {
        hardConflicts.push({
          code: "DOUBLE_PERIOD_NO_CONSECUTIVE",
          message: `No consecutive teaching period follows ${targetPeriod.name} on ${candidate.dayOfWeek}.`,
        });
      } else {
        slotsToCheck.push(secondPeriod);
      }
    }
  }

  for (const slot of slotsToCheck) {
    // 1. Stream double-booking or overlapping period time
    const streamConflict = otherEntries.find((entry) => {
      if (entry.dayOfWeek !== candidate.dayOfWeek) return false;
      if (entry.streamId !== candidate.streamId) return false;
      if (entry.periodId === slot.id) return true;
      const existingPeriod = periodMap.get(entry.periodId);
      return existingPeriod
        ? timesOverlap(
            slot.startTime,
            slot.endTime,
            existingPeriod.startTime,
            existingPeriod.endTime,
          )
        : false;
    });
    if (streamConflict) {
      hardConflicts.push({
        code: "STREAM_DOUBLE_BOOKED",
        periodId: slot.id,
        conflictEntryId: streamConflict.id,
        message: `Class stream already has a lesson scheduled during ${slot.name}.`,
      });
    }

    // 2. Teacher double-booking
    const teacherConflict = otherEntries.find((entry) => {
      if (entry.dayOfWeek !== candidate.dayOfWeek) return false;
      if (entry.teacherId !== candidate.teacherId) return false;
      if (entry.periodId === slot.id) return true;
      const existingPeriod = periodMap.get(entry.periodId);
      return existingPeriod
        ? timesOverlap(
            slot.startTime,
            slot.endTime,
            existingPeriod.startTime,
            existingPeriod.endTime,
          )
        : false;
    });
    if (teacherConflict) {
      hardConflicts.push({
        code: "TEACHER_DOUBLE_BOOKED",
        periodId: slot.id,
        conflictEntryId: teacherConflict.id,
        message: `Selected teacher is already teaching another class during ${slot.name}.`,
      });
    }

    // 3. Room double-booking + co-curricular venue overlap
    if (candidate.roomId) {
      const targetRoom = roomMap.get(candidate.roomId);
      if (targetRoom && targetRoom.isActive === false) {
        hardConflicts.push({
          code: "ROOM_INACTIVE",
          message: `Room ${targetRoom.name} is inactive.`,
        });
      }
      const roomConflict = otherEntries.find((entry) => {
        if (entry.dayOfWeek !== candidate.dayOfWeek) return false;
        if (!entry.roomId || entry.roomId !== candidate.roomId) return false;
        if (entry.periodId === slot.id) return true;
        const existingPeriod = periodMap.get(entry.periodId);
        return existingPeriod
          ? timesOverlap(
              slot.startTime,
              slot.endTime,
              existingPeriod.startTime,
              existingPeriod.endTime,
            )
          : false;
      });
      if (roomConflict) {
        hardConflicts.push({
          code: "ROOM_DOUBLE_BOOKED",
          periodId: slot.id,
          conflictEntryId: roomConflict.id,
          message: `Room ${targetRoom?.name || ""} is already booked during ${slot.name}.`,
        });
      }

      if (targetRoom && coCurricularSessions.length > 0) {
        const coCurrConflict = coCurricularSessions.find((session) => {
          const sessionDay = getWeekdayFromIsoDate(session.date);
          if (sessionDay !== candidate.dayOfWeek) return false;
          if (!doesCoCurricularVenueMatchRoom(session.venue, targetRoom)) {
            return false;
          }
          return timesOverlap(
            slot.startTime,
            slot.endTime,
            session.startTime,
            session.endTime,
          );
        });
        if (coCurrConflict) {
          hardConflicts.push({
            code: "COCURRICULAR_ROOM_CONFLICT",
            periodId: slot.id,
            message: `Room ${targetRoom.name} is booked for co-curricular session "${coCurrConflict.activityName || "Activity"}" (${coCurrConflict.date}).`,
          });
        }
      }
    }

    // 4. Teacher availability (approved UNAVAILABLE blocks; PREFERRED_OFF warns)
    const availabilityHit = availabilities.find(
      (av) =>
        av.teacherId === candidate.teacherId &&
        av.dayOfWeek === candidate.dayOfWeek &&
        av.periodId === slot.id &&
        av.approvalStatus !== "REJECTED",
    );
    if (availabilityHit?.availability === "UNAVAILABLE") {
      hardConflicts.push({
        code: "TEACHER_UNAVAILABLE",
        periodId: slot.id,
        message: `Teacher is marked UNAVAILABLE during ${slot.name}${availabilityHit.reason ? ` (${availabilityHit.reason})` : ""}.`,
      });
    } else if (availabilityHit?.availability === "PREFERRED_OFF") {
      softWarnings.push({
        code: "TEACHER_PREFERRED_OFF",
        periodId: slot.id,
        message: `Teacher requested ${slot.name} on ${candidate.dayOfWeek} as preferred-off.`,
      });
    }
  }

  // Soft checks evaluated against simulated day state
  const simulatedEntries = [
    ...otherEntries,
    ...slotsToCheck.map((slot) => ({
      id: "__candidate__",
      dayOfWeek: candidate.dayOfWeek,
      periodId: slot.id,
      streamId: candidate.streamId,
      subjectId: candidate.subjectId,
      teacherId: candidate.teacherId,
      roomId: candidate.roomId || null,
      isDouble: Boolean(candidate.isDouble),
      allocationId: candidate.allocationId || null,
    })),
  ];

  // Teacher daily & consecutive lessons
  const dayPeriods = getEffectivePeriodsForDay(periods, candidate.dayOfWeek);
  const teacherDayLessonPeriodIds = new Set(
    simulatedEntries
      .filter(
        (e) =>
          e.dayOfWeek === candidate.dayOfWeek &&
          e.teacherId === candidate.teacherId,
      )
      .map((e) => e.periodId),
  );

  const maxDaily = Number(settings.maxLessonsPerTeacherPerDay ?? 6);
  if (teacherDayLessonPeriodIds.size > maxDaily) {
    softWarnings.push({
      code: "MAX_DAILY_LOAD_EXCEEDED",
      message: `Teacher exceeds ${maxDaily} lessons on ${candidate.dayOfWeek} (${teacherDayLessonPeriodIds.size} scheduled).`,
    });
  }

  const maxConsecutive = Number(
    settings.maxConsecutiveLessonsPerTeacher ?? 3,
  );
  let consecutiveRun = 0;
  let longestRun = 0;
  const lessonSlotIndices = [];
  dayPeriods.forEach((period, index) => {
    if (period.type !== "LESSON") {
      // Breaks / lunch reset consecutive run without penalizing
      consecutiveRun = 0;
      return;
    }
    if (teacherDayLessonPeriodIds.has(period.id)) {
      consecutiveRun += 1;
      if (consecutiveRun > longestRun) longestRun = consecutiveRun;
      lessonSlotIndices.push(index);
    } else {
      consecutiveRun = 0;
    }
  });
  if (longestRun > maxConsecutive) {
    softWarnings.push({
      code: "MAX_CONSECUTIVE_EXCEEDED",
      message: `Teacher has ${longestRun} consecutive lessons on ${candidate.dayOfWeek} (limit ${maxConsecutive}).`,
    });
  }

  if (lessonSlotIndices.length >= 2) {
    const firstIdx = lessonSlotIndices[0];
    const lastIdx = lessonSlotIndices[lessonSlotIndices.length - 1];
    const idleLessonSlots = dayPeriods
      .slice(firstIdx + 1, lastIdx)
      .filter(
        (p) => p.type === "LESSON" && !teacherDayLessonPeriodIds.has(p.id),
      ).length;
    if (idleLessonSlots >= 3) {
      softWarnings.push({
        code: "TEACHER_FREE_PERIOD_GAPS",
        message: `Teacher has ${idleLessonSlots} idle teaching periods between first and last lesson on ${candidate.dayOfWeek}.`,
      });
    }
  }

  // Subject repeated same day (unless part of double period)
  const streamSubjectDayEntries = simulatedEntries.filter(
    (e) =>
      e.dayOfWeek === candidate.dayOfWeek &&
      e.streamId === candidate.streamId &&
      e.subjectId === candidate.subjectId,
  );
  const nonDoubleCount = streamSubjectDayEntries.filter(
    (e) => !e.isDouble,
  ).length;
  if (
    nonDoubleCount > 1 ||
    (candidate.isDouble && streamSubjectDayEntries.length > 2)
  ) {
    softWarnings.push({
      code: "SUBJECT_REPEATED_SAME_DAY",
      message: `Subject already appears on ${candidate.dayOfWeek} for this class stream.`,
    });
  }

  // Room type / lab requirement warning
  const allocation = allocations.find(
    (a) =>
      a.id === candidate.allocationId ||
      (a.streamId === candidate.streamId && a.subjectId === candidate.subjectId),
  );
  const selectedRoom = candidate.roomId ? roomMap.get(candidate.roomId) : null;
  const subjectRow = subjectMap.get(candidate.subjectId);

  if (allocation?.preferredRoomType) {
    if (!selectedRoom || selectedRoom.type !== allocation.preferredRoomType) {
      softWarnings.push({
        code: "PREFERRED_ROOM_TYPE_MISMATCH",
        message: `Allocation prefers a ${allocation.preferredRoomType} room${selectedRoom ? ` (selected ${selectedRoom.name} is ${selectedRoom.type})` : " (no room selected)"}.`,
      });
    }
  } else if (
    settings.requireLabForPractical !== false &&
    subjectLooksPractical(subjectRow) &&
    selectedRoom &&
    !["LAB", "ICT", "FIELD"].includes(selectedRoom.type)
  ) {
    softWarnings.push({
      code: "PRACTICAL_LAB_RECOMMENDED",
      message: `${subjectRow?.name || "Practical subject"} is placed in ${selectedRoom.name} (${selectedRoom.type}); a Lab/ICT/Field room is recommended.`,
    });
  }

  // Allocation demand & teacher match check
  if (allocation) {
    if (allocation.teacherId && allocation.teacherId !== candidate.teacherId) {
      softWarnings.push({
        code: "ALLOCATION_TEACHER_MISMATCH",
        message: "Assigned teacher differs from the term subject allocation.",
      });
    }
    const placedForAlloc = simulatedEntries.filter(
      (e) =>
        e.streamId === allocation.streamId &&
        e.subjectId === allocation.subjectId,
    ).length;
    if (placedForAlloc > Number(allocation.lessonsPerWeek ?? 0)) {
      softWarnings.push({
        code: "ALLOCATION_OVER_PLACED",
        message: `Places ${placedForAlloc} lessons vs ${allocation.lessonsPerWeek} required per week.`,
      });
    }
  }

  return {
    hasHardConflicts: hardConflicts.length > 0,
    hardConflicts,
    softWarnings,
    secondPeriod,
  };
}

export function validateTimetableVersion({
  entries = [],
  settings = {},
  periods = [],
  rooms = [],
  allocations = [],
  availabilities = [],
  subjects = [],
  coCurricularSessions = [],
}) {
  const hardConflicts = [];
  const softWarnings = [];
  const seenSoftKeys = new Set();

  for (const entry of entries) {
    const ignoreIds = [entry.id];
    const result = evaluatePlacementConflicts({
      candidate: {
        ...entry,
        isDouble: false, // Each stored slot row represents 1 period
      },
      entries,
      settings,
      periods,
      rooms,
      allocations,
      availabilities,
      subjects,
      coCurricularSessions,
      ignoreEntryIds: ignoreIds,
    });

    for (const conflict of result.hardConflicts) {
      hardConflicts.push({
        ...conflict,
        entryId: entry.id,
        dayOfWeek: entry.dayOfWeek,
        periodId: entry.periodId,
        streamId: entry.streamId,
      });
    }

    for (const warn of result.softWarnings) {
      const key = `${warn.code}:${entry.dayOfWeek}:${entry.streamId}:${entry.subjectId}:${entry.teacherId}`;
      if (!seenSoftKeys.has(key)) {
        seenSoftKeys.add(key);
        softWarnings.push({
          ...warn,
          entryId: entry.id,
          dayOfWeek: entry.dayOfWeek,
          periodId: entry.periodId,
          streamId: entry.streamId,
        });
      }
    }
  }

  // Allocation coverage
  const allocationProgress = allocations.map((alloc) => {
    const matching = entries.filter(
      (e) => e.streamId === alloc.streamId && e.subjectId === alloc.subjectId,
    );
    const placedCount = matching.length;
    const requiredCount = Number(alloc.lessonsPerWeek ?? 0);
    const hasDouble = matching.some((e) => e.isDouble);
    if (alloc.requiresDouble && placedCount >= requiredCount && !hasDouble) {
      softWarnings.push({
        code: "MISSING_DOUBLE_PERIOD",
        allocationId: alloc.id,
        streamId: alloc.streamId,
        subjectId: alloc.subjectId,
        message: `${alloc.streamLabel || alloc.streamName || "Stream"} · ${alloc.subjectName || "Subject"} requires a double period.`,
      });
    }
    return {
      allocationId: alloc.id,
      streamId: alloc.streamId,
      streamLabel: alloc.streamLabel || null,
      subjectId: alloc.subjectId,
      subjectName: alloc.subjectName || null,
      teacherId: alloc.teacherId,
      teacherName: alloc.teacherName || null,
      requiredLessons: requiredCount,
      placedLessons: placedCount,
      remainingLessons: Math.max(0, requiredCount - placedCount),
      overPlacedLessons: Math.max(0, placedCount - requiredCount),
      isComplete: placedCount === requiredCount,
    };
  });

  const unplacedAllocations = allocationProgress.filter(
    (item) => item.remainingLessons > 0,
  );
  const totalRequiredLessons = allocationProgress.reduce(
    (sum, item) => sum + item.requiredLessons,
    0,
  );
  const totalPlacedLessons = allocationProgress.reduce(
    (sum, item) => sum + Math.min(item.placedLessons, item.requiredLessons),
    0,
  );

  return {
    readyToPublish:
      hardConflicts.length === 0 && unplacedAllocations.length === 0,
    canPublishWithOverride: hardConflicts.length === 0,
    hardConflictCount: hardConflicts.length,
    softWarningCount: softWarnings.length,
    unplacedAllocationCount: unplacedAllocations.length,
    totalRequiredLessons,
    totalPlacedLessons,
    hardConflicts,
    softWarnings,
    unplacedAllocations,
    allocationProgress,
  };
}

export function rankCoverCandidates({
  entry,
  date,
  dayOfWeek,
  entries = [],
  substitutions = [],
  teachers = [],
  teacherSubjects = [],
  availabilities = [],
  absentTeacherIds = [],
}) {
  const absentSet = new Set(absentTeacherIds.filter(Boolean));
  const targetDay = dayOfWeek || getWeekdayFromIsoDate(date);

  const subjectQualifiedMap = new Map();
  for (const row of teacherSubjects) {
    if (!subjectQualifiedMap.has(row.teacherId)) {
      subjectQualifiedMap.set(row.teacherId, new Set());
    }
    subjectQualifiedMap.get(row.teacherId).add(row.subjectId);
  }

  const coverCountMap = new Map();
  const busyOnDateSlot = new Set();
  for (const sub of substitutions) {
    if (sub.coverTeacherId && sub.status === "ASSIGNED") {
      coverCountMap.set(
        sub.coverTeacherId,
        (coverCountMap.get(sub.coverTeacherId) || 0) + 1,
      );
      if (sub.date === date && sub.periodId === entry.periodId) {
        busyOnDateSlot.add(sub.coverTeacherId);
      }
    }
  }

  const busyTeachingSlot = new Set(
    entries
      .filter((e) => e.dayOfWeek === targetDay && e.periodId === entry.periodId)
      .map((e) => e.teacherId),
  );

  const dayLoadMap = new Map();
  for (const e of entries) {
    if (e.dayOfWeek === targetDay) {
      dayLoadMap.set(e.teacherId, (dayLoadMap.get(e.teacherId) || 0) + 1);
    }
  }

  const candidates = [];
  for (const teacher of teachers) {
    if (teacher.id === entry.teacherId) continue;
    if (absentSet.has(teacher.id)) continue;
    if (busyTeachingSlot.has(teacher.id)) continue;
    if (busyOnDateSlot.has(teacher.id)) continue;

    const avHit = availabilities.find(
      (av) =>
        av.teacherId === teacher.id &&
        av.dayOfWeek === targetDay &&
        av.periodId === entry.periodId &&
        av.approvalStatus !== "REJECTED",
    );
    if (avHit?.availability === "UNAVAILABLE") continue;

    const qualifiedSubjects = subjectQualifiedMap.get(teacher.id);
    const isSubjectQualified = Boolean(
      qualifiedSubjects && qualifiedSubjects.has(entry.subjectId),
    );
    const coversCount = coverCountMap.get(teacher.id) || 0;
    const dailyLessonCount = dayLoadMap.get(teacher.id) || 0;
    const isPreferredOff = avHit?.availability === "PREFERRED_OFF";

    candidates.push({
      teacherId: teacher.id,
      teacherName: teacher.fullName || teacher.name || "Teacher",
      employeeNumber: teacher.employeeNumber || null,
      isSubjectQualified,
      coversToDate: coversCount,
      dailyLessonCount,
      isPreferredOff,
      scoreLabel: isSubjectQualified
        ? `Subject match · ${coversCount} covers`
        : `${coversCount} covers · ${dailyLessonCount} lessons today`,
    });
  }

  candidates.sort((a, b) => {
    if (a.isSubjectQualified !== b.isSubjectQualified) {
      return a.isSubjectQualified ? -1 : 1;
    }
    if (a.coversToDate !== b.coversToDate) {
      return a.coversToDate - b.coversToDate;
    }
    if (a.isPreferredOff !== b.isPreferredOff) {
      return a.isPreferredOff ? 1 : -1;
    }
    if (a.dailyLessonCount !== b.dailyLessonCount) {
      return a.dailyLessonCount - b.dailyLessonCount;
    }
    return a.teacherName.localeCompare(b.teacherName);
  });

  return candidates;
}

export function sanitizeCsvCell(value) {
  const str = String(value ?? "");
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  if (/[",\n\r]/.test(safe)) {
    return `"${safe.replaceAll('"', '""')}"`;
  }
  return safe;
}

export function formatTimetableCsv(entries = []) {
  const headers = [
    "Day",
    "Period",
    "Start Time",
    "End Time",
    "Class",
    "Subject",
    "Teacher",
    "Room",
    "Double Period",
    "Locked",
  ];
  const rows = entries.map((e) =>
    [
      e.dayOfWeek,
      e.periodName,
      e.startTime,
      e.endTime,
      e.streamLabel || `${e.className || ""} ${e.streamName || ""}`.trim(),
      e.subjectName,
      e.teacherName,
      e.roomName || "",
      e.isDouble ? "Yes" : "No",
      e.lockedByAdmin ? "Yes" : "No",
    ]
      .map(sanitizeCsvCell)
      .join(","),
  );
  return [headers.join(","), ...rows].join("\n");
}

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function buildPrintableTimetableHtml({
  schoolName,
  title,
  subtitle,
  days = [],
  periods = [],
  entries = [],
}) {
  const activeDays = days.length > 0 ? days : WEEKDAYS.slice(0, 5);
  const sortedPeriods = [...periods].sort(
    (a, b) => Number(a.sortOrder ?? 0) - Number(b.sortOrder ?? 0),
  );

  const cellMap = new Map();
  for (const entry of entries) {
    const key = `${entry.dayOfWeek}:${entry.periodId}`;
    if (!cellMap.has(key)) cellMap.set(key, []);
    cellMap.get(key).push(entry);
  }

  const headCells = activeDays
    .map((day) => `<th>${escapeHtml(WEEKDAY_LABELS[day] || day)}</th>`)
    .join("");

  const bodyRows = sortedPeriods
    .map((period) => {
      if (period.type !== "LESSON") {
        return `<tr class="non-lesson"><td><strong>${escapeHtml(period.name)}</strong><br><small>${escapeHtml(String(period.startTime).slice(0, 5))}–${escapeHtml(String(period.endTime).slice(0, 5))}</small></td><td colspan="${activeDays.length}">${escapeHtml(period.type)}</td></tr>`;
      }
      const cols = activeDays
        .map((day) => {
          const items = cellMap.get(`${day}:${period.id}`) || [];
          if (items.length === 0) return `<td class="empty">—</td>`;
          const inner = items
            .map(
              (item) =>
                `<div class="slot"><strong>${escapeHtml(item.subjectName)}</strong><br><span>${escapeHtml(item.streamLabel || "")}</span><br><small>${escapeHtml(item.teacherName)}${item.roomName ? ` · ${escapeHtml(item.roomName)}` : ""}</small></div>`,
            )
            .join("");
          return `<td>${inner}</td>`;
        })
        .join("");
      return `<tr><td><strong>${escapeHtml(period.name)}</strong><br><small>${escapeHtml(String(period.startTime).slice(0, 5))}–${escapeHtml(String(period.endTime).slice(0, 5))}</small></td>${cols}</tr>`;
    })
    .join("");

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<title>${escapeHtml(title)} — ${escapeHtml(schoolName)}</title>
<style>
  body { font-family: system-ui, -apple-system, sans-serif; color: #0f172a; margin: 24px; }
  h1 { margin: 0 0 4px; font-size: 20px; }
  p.sub { margin: 0 0 16px; color: #475569; font-size: 13px; }
  table { width: 100%; border-collapse: collapse; font-size: 12px; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; vertical-align: top; text-align: left; }
  th { background: #f8fafc; font-weight: 600; }
  tr.non-lesson td { background: #f1f5f9; text-align: center; font-weight: 600; color: #475569; }
  td.empty { color: #94a3b8; text-align: center; }
  .slot + .slot { margin-top: 6px; padding-top: 6px; border-top: 1px dashed #cbd5e1; }
  @media print { body { margin: 10mm; } }
</style>
</head>
<body>
  <h1>${escapeHtml(schoolName)} · ${escapeHtml(title)}</h1>
  ${subtitle ? `<p class="sub">${escapeHtml(subtitle)}</p>` : ""}
  <table>
    <thead><tr><th>Period</th>${headCells}</tr></thead>
    <tbody>${bodyRows}</tbody>
  </table>
</body>
</html>`;
}
