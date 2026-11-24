import { z } from "zod";
import { ValidationError } from "../../shared/errors/AppError.js";
import { VisitorsService } from "./visitors.service.js";
import {
  addBlacklistSchema,
  checkInVisitSchema,
  checkOutVisitSchema,
  createAuthorizedGuardianSchema,
  createPickupSchema,
  createVisitPurposeSchema,
  createVisitorSchema,
  denyVisitSchema,
  listPickupsSchema,
  listVisitsSchema,
  preRegisterVisitSchema,
  updateAuthorizedGuardianSchema,
  updateVisitPurposeSchema,
  updateVisitorSchema,
  updateVisitorSettingsSchema,
  visitorReportsQuerySchema,
  visitorSearchSchema,
  walkInVisitSchema,
} from "./visitors.validation.js";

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

export class VisitorsController {
  static async meta(req, res, next) {
    try {
      const data = await VisitorsService.getMetadata(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async searchVisitors(req, res, next) {
    try {
      const query = parseOrThrow(visitorSearchSchema, req.query);
      const data = await VisitorsService.searchVisitors(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createVisitor(req, res, next) {
    try {
      const body = parseOrThrow(createVisitorSchema, req.body);
      const data = await VisitorsService.createVisitor(
        req.selectedSchoolId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(data.reused ? 200 : 201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateVisitor(req, res, next) {
    try {
      const visitorId = parseUuid(req.params.visitorId, "visitorId");
      const body = parseOrThrow(updateVisitorSchema, req.body);
      const data = await VisitorsService.updateVisitor(
        req.selectedSchoolId,
        req.user,
        visitorId,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listVisits(req, res, next) {
    try {
      const query = parseOrThrow(listVisitsSchema, req.query);
      const data = await VisitorsService.listVisits(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listOnSite(req, res, next) {
    try {
      const data = await VisitorsService.listOnSiteVisits(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async preRegisterVisit(req, res, next) {
    try {
      const body = parseOrThrow(preRegisterVisitSchema, req.body);
      const data = await VisitorsService.preRegisterVisit(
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

  static async walkInCheckIn(req, res, next) {
    try {
      const body = parseOrThrow(walkInVisitSchema, req.body);
      const data = await VisitorsService.walkInCheckIn(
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

  static async checkInVisit(req, res, next) {
    try {
      const visitId = parseUuid(req.params.visitId, "visitId");
      const body = parseOrThrow(checkInVisitSchema, req.body || {});
      const data = await VisitorsService.checkInExpectedVisit(
        req.selectedSchoolId,
        req.user,
        visitId,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async checkOutVisit(req, res, next) {
    try {
      const visitId = parseUuid(req.params.visitId, "visitId");
      const body = parseOrThrow(checkOutVisitSchema, req.body || {});
      const data = await VisitorsService.checkOutVisit(
        req.selectedSchoolId,
        req.user,
        visitId,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async denyVisit(req, res, next) {
    try {
      const visitId = parseUuid(req.params.visitId, "visitId");
      const body = parseOrThrow(denyVisitSchema, req.body);
      const data = await VisitorsService.denyVisit(
        req.selectedSchoolId,
        req.user,
        visitId,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async cancelVisit(req, res, next) {
    try {
      const visitId = parseUuid(req.params.visitId, "visitId");
      const data = await VisitorsService.cancelVisit(
        req.selectedSchoolId,
        req.user,
        visitId,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async runLifecycleJobs(req, res, next) {
    try {
      const runRetention = req.body?.runRetention === true;
      const data = await VisitorsService.syncLifecycleJobs(
        req.selectedSchoolId,
        {
          runRetention,
          actor: req.user,
          auditContext: auditContext(req),
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listPurposes(req, res, next) {
    try {
      const data = await VisitorsService.listPurposes(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createPurpose(req, res, next) {
    try {
      const body = parseOrThrow(createVisitPurposeSchema, req.body);
      const data = await VisitorsService.createPurpose(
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

  static async updatePurpose(req, res, next) {
    try {
      const purposeId = parseUuid(req.params.purposeId, "purposeId");
      const body = parseOrThrow(updateVisitPurposeSchema, req.body);
      const data = await VisitorsService.updatePurpose(
        req.selectedSchoolId,
        req.user,
        purposeId,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deletePurpose(req, res, next) {
    try {
      const purposeId = parseUuid(req.params.purposeId, "purposeId");
      const data = await VisitorsService.deletePurpose(
        req.selectedSchoolId,
        req.user,
        purposeId,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listBlacklist(req, res, next) {
    try {
      const includeRemoved = req.query.includeRemoved === "true";
      const data = await VisitorsService.listBlacklist(
        req.selectedSchoolId,
        req.user,
        { includeRemoved },
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async addToBlacklist(req, res, next) {
    try {
      const body = parseOrThrow(addBlacklistSchema, req.body);
      const data = await VisitorsService.addToBlacklist(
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

  static async removeFromBlacklist(req, res, next) {
    try {
      const entryId = parseUuid(req.params.entryId, "entryId");
      const data = await VisitorsService.removeFromBlacklist(
        req.selectedSchoolId,
        req.user,
        entryId,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listStudentGuardians(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const data = await VisitorsService.listStudentGuardians(
        req.selectedSchoolId,
        req.user,
        studentId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createStudentGuardian(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const body = parseOrThrow(createAuthorizedGuardianSchema, req.body);
      const data = await VisitorsService.createStudentGuardian(
        req.selectedSchoolId,
        req.user,
        studentId,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateStudentGuardian(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const guardianId = parseUuid(req.params.guardianId, "guardianId");
      const body = parseOrThrow(updateAuthorizedGuardianSchema, req.body);
      const data = await VisitorsService.updateStudentGuardian(
        req.selectedSchoolId,
        req.user,
        studentId,
        guardianId,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteStudentGuardian(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const guardianId = parseUuid(req.params.guardianId, "guardianId");
      const data = await VisitorsService.deleteStudentGuardian(
        req.selectedSchoolId,
        req.user,
        studentId,
        guardianId,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listParentChildren(req, res, next) {
    try {
      const data = await VisitorsService.listParentChildren(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listPickups(req, res, next) {
    try {
      const query = parseOrThrow(listPickupsSchema, req.query);
      const data = await VisitorsService.listPickups(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listParentChildPickups(req, res, next) {
    try {
      const studentId = parseUuid(req.params.studentId, "studentId");
      const query = parseOrThrow(listPickupsSchema, {
        ...req.query,
        studentId,
      });
      const data = await VisitorsService.listPickups(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createPickup(req, res, next) {
    try {
      const body = parseOrThrow(createPickupSchema, req.body);
      const data = await VisitorsService.createPickup(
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

  static async getSettings(req, res, next) {
    try {
      const data = await VisitorsService.getSettings(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const body = parseOrThrow(updateVisitorSettingsSchema, req.body);
      const data = await VisitorsService.updateSettings(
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

  static async reports(req, res, next) {
    try {
      const query = parseOrThrow(visitorReportsQuerySchema, req.query);
      const data = await VisitorsService.getReports(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
