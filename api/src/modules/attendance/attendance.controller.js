import { BadRequestError } from "../../shared/errors/AppError.js";
import { AttendanceService } from "./attendance.service.js";
import {
  absenceReasonCreateSchema,
  absenceReasonUpdateSchema,
  absenceRequestCreateSchema,
  absenceRequestReviewSchema,
  alertActionSchema,
  bulkRecordsSchema,
  closureCreateSchema,
  correctionRequestSchema,
  correctionReviewSchema,
  openSessionSchema,
  parentAbsenceRequestCreateSchema,
  policyUpdateSchema,
  staffAttendanceUpsertSchema,
} from "./attendance.validation.js";

function parseSchema(schema, payload) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    const firstIssue = parsed.error.issues[0];
    throw new BadRequestError(
      firstIssue?.message || "Invalid request payload.",
    );
  }
  return parsed.data;
}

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

  static async meta(req, res, next) {
    try {
      const data = await AttendanceService.getMeta(
        req.selectedSchoolId,
        req.user,
        { branchId: req.selectedBranchId },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listSessions(req, res, next) {
    try {
      const data = await AttendanceService.listSessions(
        req.selectedSchoolId,
        req.user,
        {
          date: req.query.date,
          streamId: req.query.streamId,
          type: req.query.type,
          status: req.query.status,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async openSession(req, res, next) {
    try {
      const input = parseSchema(openSessionSchema, req.body || {});
      const data = await AttendanceService.openSession(
        req.selectedSchoolId,
        req.user,
        input,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getSession(req, res, next) {
    try {
      const data = await AttendanceService.getSessionDetail(
        req.selectedSchoolId,
        req.user,
        req.params.id,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async upsertSessionRecords(req, res, next) {
    try {
      const input = parseSchema(bulkRecordsSchema, req.body || {});
      const data = await AttendanceService.upsertSessionRecords(
        req.selectedSchoolId,
        req.user,
        req.params.id,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async submitSession(req, res, next) {
    try {
      const data = await AttendanceService.submitSession(
        req.selectedSchoolId,
        req.user,
        req.params.id,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async lockSession(req, res, next) {
    try {
      const data = await AttendanceService.lockSession(
        req.selectedSchoolId,
        req.user,
        req.params.id,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async requestCorrection(req, res, next) {
    try {
      const input = parseSchema(correctionRequestSchema, req.body || {});
      const data = await AttendanceService.requestCorrection(
        req.selectedSchoolId,
        req.user,
        req.params.recordId,
        input,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listCorrections(req, res, next) {
    try {
      const data = await AttendanceService.listCorrections(
        req.selectedSchoolId,
        { status: req.query.status },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reviewCorrection(req, res, next) {
    try {
      const input = parseSchema(correctionReviewSchema, req.body || {});
      const data = await AttendanceService.reviewCorrection(
        req.selectedSchoolId,
        req.user,
        req.params.id,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async studentHistory(req, res, next) {
    try {
      const data = await AttendanceService.getStudentAttendanceHistory(
        req.selectedSchoolId,
        req.user,
        req.params.studentId,
        {
          termId: req.query.termId,
          fromDate: req.query.fromDate,
          toDate: req.query.toDate,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async classSummary(req, res, next) {
    try {
      const data = await AttendanceService.getClassAttendanceSummary(
        req.selectedSchoolId,
        req.params.streamId,
        {
          termId: req.query.termId,
          fromDate: req.query.fromDate,
          toDate: req.query.toDate,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listReasons(req, res, next) {
    try {
      const includeInactive = req.query.includeInactive === "true";
      const data = await AttendanceService.listReasons(req.selectedSchoolId, {
        includeInactive,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createReason(req, res, next) {
    try {
      const input = parseSchema(absenceReasonCreateSchema, req.body || {});
      const data = await AttendanceService.createReason(
        req.selectedSchoolId,
        req.user,
        input,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateReason(req, res, next) {
    try {
      const input = parseSchema(absenceReasonUpdateSchema, req.body || {});
      const data = await AttendanceService.updateReason(
        req.selectedSchoolId,
        req.user,
        req.params.id,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listAbsenceRequests(req, res, next) {
    try {
      const data = await AttendanceService.listAbsenceRequests(
        req.selectedSchoolId,
        req.user,
        {
          status: req.query.status,
          studentId: req.query.studentId,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createAbsenceRequest(req, res, next) {
    try {
      const input = parseSchema(absenceRequestCreateSchema, req.body || {});
      const data = await AttendanceService.createAbsenceRequest(
        req.selectedSchoolId,
        req.user,
        input,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reviewAbsenceRequest(req, res, next) {
    try {
      const input = parseSchema(absenceRequestReviewSchema, req.body || {});
      const data = await AttendanceService.reviewAbsenceRequest(
        req.selectedSchoolId,
        req.user,
        req.params.id,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getPolicy(req, res, next) {
    try {
      const data = await AttendanceService.getPolicy(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updatePolicy(req, res, next) {
    try {
      const input = parseSchema(policyUpdateSchema, req.body || {});
      const data = await AttendanceService.updatePolicy(
        req.selectedSchoolId,
        req.user,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listClosures(req, res, next) {
    try {
      const data = await AttendanceService.listClosures(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createClosure(req, res, next) {
    try {
      const input = parseSchema(closureCreateSchema, req.body || {});
      const data = await AttendanceService.createClosure(
        req.selectedSchoolId,
        req.user,
        input,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteClosure(req, res, next) {
    try {
      const data = await AttendanceService.deleteClosure(
        req.selectedSchoolId,
        req.user,
        req.params.id,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getStaffAttendance(req, res, next) {
    try {
      const data = await AttendanceService.getDailyStaffSheet(
        req.selectedSchoolId,
        req.user,
        {
          date: req.query.date,
          branchId: req.selectedBranchId,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async upsertStaffAttendance(req, res, next) {
    try {
      const input = parseSchema(staffAttendanceUpsertSchema, req.body || {});
      const data = await AttendanceService.upsertStaffAttendance(
        req.selectedSchoolId,
        req.user,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listAlerts(req, res, next) {
    try {
      const data = await AttendanceService.listAlerts(req.selectedSchoolId, {
        status: req.query.status,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async runFollowUpAlerts(req, res, next) {
    try {
      const data = await AttendanceService.runFollowUpAlerts(
        req.selectedSchoolId,
        req.user,
        { date: req.body?.date || req.query.date },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateAlertStatus(req, res, next) {
    try {
      const input = parseSchema(alertActionSchema, req.body || {});
      const data = await AttendanceService.updateAlertStatus(
        req.selectedSchoolId,
        req.user,
        req.params.id,
        input,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reports(req, res, next) {
    try {
      const format = req.query.format === "csv" ? "csv" : "json";
      const result = await AttendanceService.getAttendanceReport(
        req.selectedSchoolId,
        {
          termId: req.query.termId,
          streamId: req.query.streamId,
          fromDate: req.query.fromDate,
          toDate: req.query.toDate,
          format,
        },
      );
      if (format === "csv") {
        res.setHeader("Content-Type", "text/csv; charset=utf-8");
        res.setHeader(
          "Content-Disposition",
          'attachment; filename="attendance-report.csv"',
        );
        return res.status(200).send(result.csv);
      }
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  static async myAttendance(req, res, next) {
    try {
      const data = await AttendanceService.getStudentOwnAttendance(
        req.selectedSchoolId,
        req.user,
        {
          termId: req.query.termId,
          fromDate: req.query.fromDate,
          toDate: req.query.toDate,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async parentOverview(req, res, next) {
    try {
      const data = await AttendanceService.getParentOverview(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async parentChildAttendance(req, res, next) {
    try {
      const data = await AttendanceService.getStudentAttendanceHistory(
        req.selectedSchoolId,
        req.user,
        req.params.studentId,
        {
          termId: req.query.termId,
          fromDate: req.query.fromDate,
          toDate: req.query.toDate,
        },
        { isParentPortal: true },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listParentChildAbsenceRequests(req, res, next) {
    try {
      const data = await AttendanceService.listParentChildAbsenceRequests(
        req.selectedSchoolId,
        req.user,
        req.params.studentId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createParentChildAbsenceRequest(req, res, next) {
    try {
      const input = parseSchema(parentAbsenceRequestCreateSchema, req.body || {});
      const data = await AttendanceService.createAbsenceRequest(
        req.selectedSchoolId,
        req.user,
        { ...input, studentId: req.params.studentId },
        { isParentPortal: true },
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
