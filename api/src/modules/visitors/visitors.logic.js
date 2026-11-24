export const DEFAULT_VISIT_PURPOSES = [
  { name: "MEETING", label: "Meeting", isSystem: true },
  { name: "PARENT_VISIT", label: "Parent Visit", isSystem: true },
  { name: "DELIVERY", label: "Delivery", isSystem: true },
  { name: "CONTRACTOR", label: "Contractor", isSystem: true },
  { name: "INTERVIEW", label: "Interview", isSystem: true },
  { name: "OFFICIAL", label: "Official Visit", isSystem: true },
  { name: "OTHER", label: "Other", isSystem: true },
];

export const FULL_ID_VIEW_ROLES = new Set(["SUPER_ADMIN", "ADMIN", "MANAGER"]);

export function normalizeRole(role) {
  return role?.toUpperCase() === "SCHOOL_ADMIN" ? "ADMIN" : role;
}

export function normalizeIdNumber(idNumber) {
  return String(idNumber || "")
    .trim()
    .replace(/\s+/g, " ")
    .toUpperCase();
}

export function maskIdNumber(idNumber) {
  const clean = String(idNumber || "").trim();
  if (!clean) return null;
  if (clean.length <= 4) {
    return "*".repeat(clean.length);
  }
  const tail = clean.slice(-4);
  return `${"*".repeat(Math.max(4, clean.length - 4))}${tail}`;
}

export function canViewFullIdNumber(actor) {
  if (!actor) return false;
  return FULL_ID_VIEW_ROLES.has(normalizeRole(actor.role));
}

export function formatIdNumberForActor(idNumber, actor) {
  const clean = String(idNumber || "").trim();
  if (!clean) {
    return { idNumber: null, maskedIdNumber: null, idNumberMasked: false };
  }
  const masked = maskIdNumber(clean);
  if (canViewFullIdNumber(actor)) {
    return {
      idNumber: clean,
      maskedIdNumber: masked,
      idNumberMasked: false,
    };
  }
  return {
    idNumber: masked,
    maskedIdNumber: masked,
    idNumberMasked: true,
  };
}

export function formatBadgeNumber(prefix = "VIS", sequence = 1) {
  const cleanPrefix =
    String(prefix || "VIS")
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, "") || "VIS";
  const seqNum = Math.max(1, Number(sequence || 1));
  return `${cleanPrefix}-${String(seqNum).padStart(4, "0")}`;
}

export function isExpiredExpectedVisit(
  visit,
  now = new Date(),
  noShowWindowMinutes = 60,
) {
  if (!visit || visit.status !== "EXPECTED" || !visit.expectedAt) {
    return false;
  }
  const expectedMs = new Date(visit.expectedAt).getTime();
  if (Number.isNaN(expectedMs)) return false;
  const windowMs = Math.max(5, Number(noShowWindowMinutes || 60)) * 60_000;
  return expectedMs + windowMs <= now.getTime();
}

export function computeEodCutoffForCheckIn(checkInAt, eodFlagHour = 18) {
  const checkInDate = new Date(checkInAt);
  if (Number.isNaN(checkInDate.getTime())) return null;
  const hour = Math.min(23, Math.max(0, Number(eodFlagHour ?? 18)));
  const cutoff = new Date(checkInDate);
  cutoff.setUTCHours(hour, 0, 0, 0);
  if (cutoff.getTime() <= checkInDate.getTime()) {
    cutoff.setUTCDate(cutoff.getUTCDate() + 1);
  }
  return cutoff;
}

export function isUnclosedPastEodVisit(
  visit,
  now = new Date(),
  eodFlagHour = 18,
) {
  if (!visit || visit.status !== "CHECKED_IN" || !visit.checkInAt) {
    return false;
  }
  const cutoff = computeEodCutoffForCheckIn(visit.checkInAt, eodFlagHour);
  if (!cutoff) return false;
  return now.getTime() >= cutoff.getTime();
}

export function verifyPickupAuthorization({
  verifiedAgainst,
  authorizedGuardian = null,
  oneTimeAuthNotes = "",
  parentContacted = false,
}) {
  if (verifiedAgainst === "AUTHORIZED_GUARDIAN") {
    if (!authorizedGuardian || authorizedGuardian.isActive !== true) {
      return {
        valid: false,
        message:
          "Collector must match an active authorized guardian for this student.",
      };
    }
    return { valid: true };
  }

  if (verifiedAgainst === "ONE_TIME_AUTHORIZATION") {
    if (!parentContacted) {
      return {
        valid: false,
        message:
          "Parent must be contacted and confirmed before granting one-time pickup authorization.",
      };
    }
    if (!String(oneTimeAuthNotes || "").trim()) {
      return {
        valid: false,
        message:
          "One-time authorization notes are required when releasing to an unlisted collector.",
      };
    }
    return { valid: true };
  }

  return {
    valid: false,
    message:
      "Pickup requires verification against an active authorized guardian or documented one-time parent authorization.",
  };
}

export function computeVisitDurationMinutes(checkInAt, checkOutAt) {
  if (!checkInAt || !checkOutAt) return null;
  const start = new Date(checkInAt).getTime();
  const end = new Date(checkOutAt).getTime();
  if (Number.isNaN(start) || Number.isNaN(end) || end < start) return null;
  return Math.round((end - start) / 60_000);
}

export function buildVisitorReportsPayload({
  visits = [],
  purposes = [],
  pickups = [],
  actor = null,
  fromDate = null,
  toDate = null,
}) {
  const purposeMap = new Map(purposes.map((p) => [p.id, p]));
  const totalVisits = visits.length;
  let checkedInNow = 0;
  let checkedOutCount = 0;
  let expectedCount = 0;
  let deniedCount = 0;
  let noShowCount = 0;
  let cancelledCount = 0;
  let unclosedFlaggedCount = 0;
  let durationSum = 0;
  let durationCount = 0;

  const uniqueVisitorIds = new Set();
  const purposeBuckets = new Map();
  const visitorFrequency = new Map();
  const hourBuckets = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    label: `${String(hour).padStart(2, "0")}:00`,
    count: 0,
  }));
  const dailyBuckets = new Map();

  for (const visit of visits) {
    if (visit.visitorId) uniqueVisitorIds.add(visit.visitorId);
    if (visit.status === "CHECKED_IN") checkedInNow += 1;
    else if (visit.status === "CHECKED_OUT") checkedOutCount += 1;
    else if (visit.status === "EXPECTED") expectedCount += 1;
    else if (visit.status === "DENIED") deniedCount += 1;
    else if (visit.status === "NO_SHOW") noShowCount += 1;
    else if (visit.status === "CANCELLED") cancelledCount += 1;

    if (visit.status === "CHECKED_IN" && visit.flaggedUnclosedAt) {
      unclosedFlaggedCount += 1;
    }

    const duration = computeVisitDurationMinutes(
      visit.checkInAt,
      visit.checkOutAt,
    );
    if (duration !== null) {
      durationSum += duration;
      durationCount += 1;
    }

    const purpose = purposeMap.get(visit.purposeId);
    const purposeKey = visit.purposeId || "UNKNOWN";
    const currentPurpose = purposeBuckets.get(purposeKey) || {
      purposeId: visit.purposeId || null,
      purposeName: purpose?.name || visit.purposeName || "OTHER",
      label: purpose?.label || visit.purposeLabel || "Other",
      count: 0,
    };
    currentPurpose.count += 1;
    purposeBuckets.set(purposeKey, currentPurpose);

    if (visit.visitorId) {
      const maskedInfo = formatIdNumberForActor(visit.visitorIdNumber, actor);
      const currentFreq = visitorFrequency.get(visit.visitorId) || {
        visitorId: visit.visitorId,
        fullName: visit.visitorName || "Visitor",
        company: visit.visitorCompany || null,
        idNumber: maskedInfo.idNumber,
        idNumberMasked: maskedInfo.idNumberMasked,
        isBlacklisted: Boolean(visit.visitorBlacklisted),
        visitCount: 0,
        lastVisitAt: null,
      };
      currentFreq.visitCount += 1;
      const refTimestamp =
        visit.checkInAt || visit.expectedAt || visit.createdAt || null;
      if (
        refTimestamp &&
        (!currentFreq.lastVisitAt ||
          new Date(refTimestamp).getTime() >
            new Date(currentFreq.lastVisitAt).getTime())
      ) {
        currentFreq.lastVisitAt = refTimestamp;
      }
      visitorFrequency.set(visit.visitorId, currentFreq);
    }

    const refTime = visit.checkInAt || visit.expectedAt || visit.createdAt;
    if (refTime) {
      const parsed = new Date(refTime);
      if (!Number.isNaN(parsed.getTime())) {
        if (visit.checkInAt) {
          const checkInHour = new Date(visit.checkInAt).getUTCHours();
          if (hourBuckets[checkInHour]) {
            hourBuckets[checkInHour].count += 1;
          }
        }
        const dayKey = parsed.toISOString().slice(0, 10);
        const dayEntry = dailyBuckets.get(dayKey) || {
          date: dayKey,
          total: 0,
          checkedIn: 0,
          checkedOut: 0,
          denied: 0,
          noShow: 0,
        };
        dayEntry.total += 1;
        if (visit.status === "CHECKED_IN") dayEntry.checkedIn += 1;
        if (visit.status === "CHECKED_OUT") dayEntry.checkedOut += 1;
        if (visit.status === "DENIED") dayEntry.denied += 1;
        if (visit.status === "NO_SHOW") dayEntry.noShow += 1;
        dailyBuckets.set(dayKey, dayEntry);
      }
    }
  }

  const byPurpose = Array.from(purposeBuckets.values())
    .sort((a, b) => b.count - a.count)
    .map((entry) => ({
      ...entry,
      percentage:
        totalVisits > 0
          ? Math.round((entry.count / totalVisits) * 1000) / 10
          : 0,
    }));

  const activeHours = hourBuckets.filter((h) => h.count > 0);
  const peakHour =
    activeHours.length > 0
      ? [...activeHours].sort((a, b) => b.count - a.count)[0]
      : null;

  const frequentVisitors = Array.from(visitorFrequency.values())
    .sort((a, b) => b.visitCount - a.visitCount)
    .slice(0, 10);

  const dailyCounts = Array.from(dailyBuckets.values()).sort((a, b) =>
    a.date.localeCompare(b.date),
  );

  return {
    filters: { fromDate, toDate },
    summary: {
      totalVisits,
      checkedInNow,
      checkedOutCount,
      expectedCount,
      deniedCount,
      noShowCount,
      cancelledCount,
      unclosedFlaggedCount,
      uniqueVisitors: uniqueVisitorIds.size,
      averageDurationMinutes:
        durationCount > 0 ? Math.round(durationSum / durationCount) : 0,
      pickupCount: pickups.length,
    },
    peakHour,
    peakHours: activeHours,
    hourlyDistribution: hourBuckets.filter((h) => h.hour >= 6 && h.hour <= 20),
    byPurpose,
    frequentVisitors,
    dailyCounts,
    dailyLog: visits,
  };
}
