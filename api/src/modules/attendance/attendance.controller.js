import { AttendanceService } from "./attendance.service.js";

export class AttendanceController {
  static async recentSummary(req, res, next) {
    try {
      const date =
        typeof req.query.date === "string" && req.query.date.trim()
          ? req.query.date.trim()
          : undefined;
      const summary = await AttendanceService.getRecentSummary(
        req.selectedSchoolId,
        req.user,
        {
          branchId: req.selectedBranchId,
          date,
        },
      );
      return res.json({ success: true, data: summary });
    } catch (error) {
      return next(error);
    }
  }
}
