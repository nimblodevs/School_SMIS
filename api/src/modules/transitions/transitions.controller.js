import { z } from "zod";
import { ValidationError } from "../../shared/errors/AppError.js";
import { TransitionsService } from "./transitions.service.js";
import {
  allocateStreamsSchema,
  approveRunSchema,
  approveTransferInSchema,
  completeTransferOutSchema,
  createPromotionRunSchema,
  createSuspensionSchema,
  createTransferInSchema,
  expelSchema,
  individualGraduateSchema,
  listClearancesSchema,
  listGraduationsSchema,
  listPromotionRunsSchema,
  listTransfersInSchema,
  listTransfersOutSchema,
  overrideRunItemSchema,
  promotionRuleSchema,
  readmitSchema,
  reinstateSchema,
  reverseStatusSchema,
  rollbackRunSchema,
  startTransferOutSchema,
  transitionSettingsSchema,
  transitionsReportQuerySchema,
  updateClearanceItemSchema,
  verifyDocumentQuerySchema,
  waiveClearanceSchema,
  withdrawSchema,
} from "./transitions.validation.js";

const uuidParamSchema = z.string().uuid();

function parseOrThrow(schema, payload) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message || "Validation failed",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

function parseUuid(value, label = "ID") {
  const parsed = uuidParamSchema.safeParse(value);
  if (!parsed.success) {
    throw new ValidationError(`Invalid ${label}`);
  }
  return parsed.data;
}

function auditContext(req) {
  return {
    ipAddress: req.ip || null,
    userAgent: req.get("user-agent") || null,
  };
}

export class TransitionsController {
  static async meta(req, res, next) {
    try {
      const data = await TransitionsService.getMetadata(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listDocumentTemplates(req, res, next) {
    try {
      const data = await TransitionsService.getDocumentTemplates();
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async verifyDocument(req, res, next) {
    try {
      const query = parseOrThrow(verifyDocumentQuerySchema, req.query);
      const data = await TransitionsService.verifyPublicDocument(query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const body = parseOrThrow(transitionSettingsSchema, req.body);
      const data = await TransitionsService.updateSettings(
        req.selectedSchoolId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listPromotionRules(req, res, next) {
    try {
      const data = await TransitionsService.listPromotionRules(
        req.selectedSchoolId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async upsertPromotionRule(req, res, next) {
    try {
      const body = parseOrThrow(promotionRuleSchema, req.body);
      const data = await TransitionsService.upsertPromotionRule(
        req.selectedSchoolId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deletePromotionRule(req, res, next) {
    try {
      const ruleId = parseUuid(req.params.ruleId, "ruleId");
      const data = await TransitionsService.deletePromotionRule(
        req.selectedSchoolId,
        ruleId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listPromotionRuns(req, res, next) {
    try {
      const query = parseOrThrow(listPromotionRunsSchema, req.query);
      const data = await TransitionsService.listPromotionRuns(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createPromotionRun(req, res, next) {
    try {
      const body = parseOrThrow(createPromotionRunSchema, req.body);
      const data = await TransitionsService.createPromotionRun(
        req.selectedSchoolId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getPromotionRun(req, res, next) {
    try {
      const runId = parseUuid(req.params.runId, "runId");
      const data = await TransitionsService.getPromotionRunDetails(
        req.selectedSchoolId,
        runId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async overridePromotionRunItem(req, res, next) {
    try {
      const runId = parseUuid(req.params.runId, "runId");
      const itemId = parseUuid(req.params.itemId, "itemId");
      const body = parseOrThrow(overrideRunItemSchema, req.body);
      const data = await TransitionsService.overridePromotionRunItem(
        req.selectedSchoolId,
        runId,
        itemId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async allocateRunStreams(req, res, next) {
    try {
      const runId = parseUuid(req.params.runId, "runId");
      const body = parseOrThrow(allocateStreamsSchema, req.body);
      const data = await TransitionsService.allocateRunStreams(
        req.selectedSchoolId,
        runId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approvePromotionRun(req, res, next) {
    try {
      const runId = parseUuid(req.params.runId, "runId");
      const body = parseOrThrow(approveRunSchema, req.body || {});
      const data = await TransitionsService.approvePromotionRun(
        req.selectedSchoolId,
        runId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async executePromotionRun(req, res, next) {
    try {
      const runId = parseUuid(req.params.runId, "runId");
      const data = await TransitionsService.executePromotionRun(
        req.selectedSchoolId,
        runId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async rollbackPromotionRun(req, res, next) {
    try {
      const runId = parseUuid(req.params.runId, "runId");
      const body = parseOrThrow(rollbackRunSchema, req.body);
      const data = await TransitionsService.rollbackPromotionRun(
        req.selectedSchoolId,
        runId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getStudentStatusHistory(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const data = await TransitionsService.getStudentStatusHistory(
        req.selectedSchoolId,
        studentId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async suspendStudent(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(createSuspensionSchema, req.body);
      const data = await TransitionsService.suspendStudent(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reinstateStudent(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(reinstateSchema, req.body);
      const data = await TransitionsService.reinstateStudent(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async syncExpiredSuspensions(req, res, next) {
    try {
      const data = await TransitionsService.syncExpiredSuspensions(
        req.selectedSchoolId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async withdrawStudent(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(withdrawSchema, req.body);
      const data = await TransitionsService.withdrawStudent(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async expelStudent(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(expelSchema, req.body);
      const data = await TransitionsService.expelStudent(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listTransfersOut(req, res, next) {
    try {
      const query = parseOrThrow(listTransfersOutSchema, req.query);
      const data = await TransitionsService.listTransfersOut(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async startTransferOut(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(startTransferOutSchema, req.body);
      const data = await TransitionsService.startTransferOut(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approveTransferOut(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const data = await TransitionsService.approveTransferOut(
        req.selectedSchoolId,
        studentId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async completeTransferOut(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(completeTransferOutSchema, req.body || {});
      const data = await TransitionsService.completeTransferOut(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listExitClearances(req, res, next) {
    try {
      const query = parseOrThrow(listClearancesSchema, req.query);
      const data = await TransitionsService.listExitClearances(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateExitClearanceItem(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(updateClearanceItemSchema, req.body);
      const data = await TransitionsService.updateExitClearanceItem(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async waiveExitClearance(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(waiveClearanceSchema, req.body);
      const data = await TransitionsService.waiveExitClearance(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listGraduations(req, res, next) {
    try {
      const query = parseOrThrow(listGraduationsSchema, req.query);
      const data = await TransitionsService.listGraduations(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async graduateStudent(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(individualGraduateSchema, req.body);
      const data = await TransitionsService.graduateStudent(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async readmitStudent(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(readmitSchema, req.body);
      const data = await TransitionsService.readmitStudent(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reverseStatus(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(reverseStatusSchema, req.body);
      const data = await TransitionsService.reverseTerminalStatus(
        req.selectedSchoolId,
        studentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listTransfersIn(req, res, next) {
    try {
      const query = parseOrThrow(listTransfersInSchema, req.query);
      const data = await TransitionsService.listTransfersIn(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createTransferIn(req, res, next) {
    try {
      const body = parseOrThrow(createTransferInSchema, req.body);
      const data = await TransitionsService.createTransferIn(
        req.selectedSchoolId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approveTransferIn(req, res, next) {
    try {
      const transferInId = parseUuid(req.params.transferInId, "transferInId");
      const body = parseOrThrow(approveTransferInSchema, req.body || {});
      const data = await TransitionsService.approveTransferIn(
        req.selectedSchoolId,
        transferInId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reports(req, res, next) {
    try {
      const query = parseOrThrow(transitionsReportQuerySchema, req.query);
      const data = await TransitionsService.getTransitionsReport(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async parentTransitions(req, res, next) {
    try {
      const data = await TransitionsService.getParentTransitions(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
