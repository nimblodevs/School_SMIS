import { getDatabase, isDatabaseMocked } from "../../db/client.js";
import { schools } from "../../db/schema.js";
import { logger } from "../../config/logger.js";
import { AttendanceService } from "./attendance.service.js";

const DAILY_INTERVAL_MS = 24 * 60 * 60 * 1000;

export async function runDailyAttendanceFollowUpJob({ date } = {}) {
  if (isDatabaseMocked()) {
    return { skipped: true, reason: "Mock database active" };
  }

  const database = getDatabase();
  const schoolRows = await database
    .select({ id: schools.id })
    .from(schools);

  const results = [];
  for (const school of schoolRows) {
    try {
      const outcome = await AttendanceService.runFollowUpAlerts(
        school.id,
        null,
        { date },
      );
      results.push({
        schoolId: school.id,
        generatedCount: outcome.generatedCount,
      });
    } catch (error) {
      logger.warn(
        { schoolId: school.id, err: error?.message },
        "Daily attendance follow-up alert job failed for school",
      );
    }
  }
  return { skipped: false, results };
}

export function startAttendanceScheduler() {
  if (process.env.NODE_ENV === "test") return undefined;
  const timer = setInterval(() => {
    void runDailyAttendanceFollowUpJob();
  }, DAILY_INTERVAL_MS);
  timer.unref?.();
  return timer;
}
