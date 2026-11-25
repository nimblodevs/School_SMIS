import { z } from "zod";
import { ValidationError } from "../../shared/errors/AppError.js";
import { StaffService } from "./staff.service.js";
import {
  addEmploymentSchema,
  adjustLeaveBalanceSchema,
  approveStatusChangeSchema,
  approveStatutorySchema,
  changeStatusSchema,
  createDepartmentSchema,
  createDocumentSchema,
  createLeaveRequestSchema,
  createLeaveTypeSchema,
  createQualificationSchema,
  createRoleAssignmentSchema,
  createStaffSchema,
  emergencyContactSchema,
  listStaffQuerySchema,
  manageStaffAccountSchema,
  reviewLeaveRequestSchema,
  rollForwardRolesSchema,
  updateChecklistSchema,
  updateDepartmentSchema,
  updateEmploymentSchema,
  updateHrSettingsSchema,
  updateLeaveTypeSchema,
  updateSelfServiceSchema,
  updateStaffSchema,
  updateStatutorySchema,
  upsertSpecializationSchema,
} from "./staff.validation.js";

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

export class StaffController {
  static async meta(req, res, next) {
    try {
      const data = await StaffService.getMetadata(req.selectedSchoolId, req.user);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listStaff(req, res, next) {
    try {
      const query = parseOrThrow(listStaffQuerySchema, req.query);
      const data = await StaffService.listStaff(req.selectedSchoolId, req.user, query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async publicDirectory(req, res, next) {
    try {
      const data = await StaffService.listPublicDirectory(req.selectedSchoolId, req.user);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createStaff(req, res, next) {
    try {
      const body = parseOrThrow(createStaffSchema, req.body);
      const data = await StaffService.createStaff(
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

  static async getStaffProfile(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const data = await StaffService.getStaffProfile(
        req.selectedSchoolId,
        staffId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateStaffProfile(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(updateStaffSchema, req.body);
      const data = await StaffService.updateStaffProfile(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async addEmployment(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(addEmploymentSchema, req.body);
      const data = await StaffService.addEmployment(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateEmployment(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const employmentId = parseUuid(req.params.employmentId, "employmentId");
      const body = parseOrThrow(updateEmploymentSchema, req.body);
      const data = await StaffService.updateEmployment(
        req.selectedSchoolId,
        staffId,
        employmentId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async addQualification(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(createQualificationSchema, req.body);
      const data = await StaffService.addQualification(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteQualification(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const qualId = parseUuid(req.params.qualId, "qualId");
      const data = await StaffService.deleteQualification(
        req.selectedSchoolId,
        staffId,
        qualId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async upsertSpecialization(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(upsertSpecializationSchema, req.body);
      const data = await StaffService.upsertSpecialization(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteSpecialization(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const specId = parseUuid(req.params.specId, "specId");
      const data = await StaffService.deleteSpecialization(
        req.selectedSchoolId,
        staffId,
        specId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listRoleAssignments(req, res, next) {
    try {
      const data = await StaffService.listRoleAssignments(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createRoleAssignment(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(createRoleAssignmentSchema, req.body);
      const data = await StaffService.createRoleAssignment(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteRoleAssignment(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const assignmentId = parseUuid(req.params.assignmentId, "assignmentId");
      const data = await StaffService.deleteRoleAssignment(
        req.selectedSchoolId,
        staffId,
        assignmentId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async rollForwardRoles(req, res, next) {
    try {
      const body = parseOrThrow(rollForwardRolesSchema, req.body);
      const data = await StaffService.rollForwardRoleAssignments(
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

  static async addDocument(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(createDocumentSchema, req.body);
      const data = await StaffService.addDocument(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteDocument(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const docId = parseUuid(req.params.docId, "docId");
      const data = await StaffService.deleteDocument(
        req.selectedSchoolId,
        staffId,
        docId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async addEmergencyContact(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(emergencyContactSchema, req.body);
      const data = await StaffService.upsertEmergencyContact(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async deleteEmergencyContact(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const contactId = parseUuid(req.params.contactId, "contactId");
      const data = await StaffService.deleteEmergencyContact(
        req.selectedSchoolId,
        staffId,
        contactId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getStatutory(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const reveal = req.query.reveal === "true";
      const data = await StaffService.getStatutoryInfo(
        req.selectedSchoolId,
        staffId,
        req.user,
        { reveal },
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateStatutory(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(updateStatutorySchema, req.body);
      const data = await StaffService.updateStatutoryInfo(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approveStatutory(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(approveStatutorySchema, req.body);
      const data = await StaffService.approvePendingBankChange(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async changeStatus(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(changeStatusSchema, req.body);
      const data = await StaffService.changeStaffStatus(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approveStatusChange(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const changeId = parseUuid(req.params.changeId, "changeId");
      const body = parseOrThrow(approveStatusChangeSchema, req.body);
      const data = await StaffService.approveStatusChange(
        req.selectedSchoolId,
        staffId,
        changeId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateChecklist(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(updateChecklistSchema, req.body);
      const data = await StaffService.updateChecklist(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async manageAccount(req, res, next) {
    try {
      const staffId = parseUuid(req.params.staffId, "staffId");
      const body = parseOrThrow(manageStaffAccountSchema, req.body);
      const data = await StaffService.manageAccount(
        req.selectedSchoolId,
        staffId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listDepartments(req, res, next) {
    try {
      const data = await StaffService.listDepartments(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createDepartment(req, res, next) {
    try {
      const body = parseOrThrow(createDepartmentSchema, req.body);
      const data = await StaffService.createDepartment(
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

  static async updateDepartment(req, res, next) {
    try {
      const deptId = parseUuid(req.params.deptId, "deptId");
      const body = parseOrThrow(updateDepartmentSchema, req.body);
      const data = await StaffService.updateDepartment(
        req.selectedSchoolId,
        deptId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listLeaveTypes(req, res, next) {
    try {
      const data = await StaffService.listLeaveTypes(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createLeaveType(req, res, next) {
    try {
      const body = parseOrThrow(createLeaveTypeSchema, req.body);
      const data = await StaffService.createLeaveType(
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

  static async updateLeaveType(req, res, next) {
    try {
      const leaveTypeId = parseUuid(req.params.leaveTypeId, "leaveTypeId");
      const body = parseOrThrow(updateLeaveTypeSchema, req.body);
      const data = await StaffService.updateLeaveType(
        req.selectedSchoolId,
        leaveTypeId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listLeaveBalances(req, res, next) {
    try {
      const data = await StaffService.listLeaveBalances(
        req.selectedSchoolId,
        req.user,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async adjustLeaveBalance(req, res, next) {
    try {
      const body = parseOrThrow(adjustLeaveBalanceSchema, req.body);
      const data = await StaffService.adjustLeaveBalance(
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

  static async listLeaveRequests(req, res, next) {
    try {
      const data = await StaffService.listLeaveRequests(
        req.selectedSchoolId,
        req.user,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createLeaveRequest(req, res, next) {
    try {
      const body = parseOrThrow(createLeaveRequestSchema, req.body);
      const data = await StaffService.createLeaveRequest(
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

  static async approveLeaveRequest(req, res, next) {
    try {
      const requestId = parseUuid(req.params.requestId, "requestId");
      const body = parseOrThrow(reviewLeaveRequestSchema, req.body || {});
      const data = await StaffService.approveLeaveRequest(
        req.selectedSchoolId,
        requestId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async rejectLeaveRequest(req, res, next) {
    try {
      const requestId = parseUuid(req.params.requestId, "requestId");
      const body = parseOrThrow(reviewLeaveRequestSchema, req.body || {});
      const data = await StaffService.rejectLeaveRequest(
        req.selectedSchoolId,
        requestId,
        req.user,
        body,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async cancelLeaveRequest(req, res, next) {
    try {
      const requestId = parseUuid(req.params.requestId, "requestId");
      const data = await StaffService.cancelLeaveRequest(
        req.selectedSchoolId,
        requestId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getSelfService(req, res, next) {
    try {
      const data = await StaffService.getSelfService(req.selectedSchoolId, req.user);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateSelfService(req, res, next) {
    try {
      const body = parseOrThrow(updateSelfServiceSchema, req.body);
      const data = await StaffService.updateSelfService(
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

  static async getSettings(req, res, next) {
    try {
      const data = await StaffService.getSettings(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const body = parseOrThrow(updateHrSettingsSchema, req.body);
      const data = await StaffService.updateSettings(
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

  static async getAlerts(req, res, next) {
    try {
      const sendNotifications = req.query.notify === "true";
      const data = await StaffService.getAlerts(req.selectedSchoolId, req.user, {
        sendNotifications,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getReports(req, res, next) {
    try {
      const data = await StaffService.getReports(req.selectedSchoolId, req.user);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
