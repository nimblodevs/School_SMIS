import { BadRequestError } from "../../shared/errors/AppError.js";
import { StudentService } from "./students.service.js";
import {
  createStudentSchema,
  bulkPromotionSchema,
  listStudentsSchema,
  listTransportAssignmentsSchema,
  transportResourceCreateSchemas,
  transportResourceSchema,
  transportResourceUpdateSchemas,
  setPlacementSchema,
  setStudentLifecycleSchema,
  setStudentSuspensionSchema,
  setStudentStatusSchema,
  studentIdSchema,
  transportAssignmentSchema,
  updateStudentSchema,
} from "./students.validation.js";

function auditContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.headers["user-agent"],
  };
}

function parseStudentId(params) {
  const validation = studentIdSchema.safeParse(params);
  if (!validation.success)
    throw new BadRequestError("Validation error", validation.error.format());
  return validation.data.studentId;
}

export class StudentController {
  static async list(req, res, next) {
    try {
      const validation = listStudentsSchema.safeParse(req.query);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await StudentService.list(
        req.selectedSchoolId,
        req.user,
        validation.data,
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async listTransport(req, res, next) {
    try {
      const validation = listTransportAssignmentsSchema.safeParse(req.query);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await StudentService.listTransport(
        req.selectedSchoolId,
        req.user,
        validation.data,
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async assignTransport(req, res, next) {
    try {
      const validation = transportAssignmentSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await StudentService.assignTransport(
        req.selectedSchoolId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.status(200).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async listTransportResources(req, res, next) {
    try {
      const result = await StudentService.listTransportResources(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async createTransportResource(req, res, next) {
    try {
      const resource = transportResourceSchema.safeParse(req.params.resource);
      if (!resource.success)
        throw new BadRequestError("Validation error", resource.error.format());
      const validation = transportResourceCreateSchemas[
        resource.data
      ].safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await StudentService.createTransportResource(
        req.selectedSchoolId,
        req.user,
        resource.data,
        validation.data,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async updateTransportResource(req, res, next) {
    try {
      const resource = transportResourceSchema.safeParse(req.params.resource);
      if (!resource.success)
        throw new BadRequestError("Validation error", resource.error.format());
      const idValidation = studentIdSchema.safeParse({
        studentId: req.params.resourceId,
      });
      if (!idValidation.success)
        throw new BadRequestError(
          "Validation error",
          idValidation.error.format(),
        );
      const validation = transportResourceUpdateSchemas[
        resource.data
      ].safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await StudentService.updateTransportResource(
        req.selectedSchoolId,
        req.user,
        resource.data,
        idValidation.data.studentId,
        validation.data,
        auditContext(req),
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const validation = createStudentSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const student = await StudentService.create(
        req.selectedSchoolId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: student });
    } catch (error) {
      next(error);
    }
  }

  static async details(req, res, next) {
    try {
      const studentId = parseStudentId(req.params);
      const student = await StudentService.details(
        req.selectedSchoolId,
        studentId,
        req.user,
      );
      return res.json({ success: true, data: student });
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      const studentId = parseStudentId(req.params);
      const validation = updateStudentSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const student = await StudentService.update(
        req.selectedSchoolId,
        studentId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.json({ success: true, data: student });
    } catch (error) {
      next(error);
    }
  }

  static async setPlacement(req, res, next) {
    try {
      const studentId = parseStudentId(req.params);
      const validation = setPlacementSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const enrollment = await StudentService.setPlacement(
        req.selectedSchoolId,
        studentId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.json({ success: true, data: enrollment });
    } catch (error) {
      next(error);
    }
  }

  static async bulkPromote(req, res, next) {
    try {
      const validation = bulkPromotionSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await StudentService.bulkPromote(
        req.selectedSchoolId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async setLifecycle(req, res, next) {
    try {
      const studentId = parseStudentId(req.params);
      const validation = setStudentLifecycleSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const student = await StudentService.setLifecycle(
        req.selectedSchoolId,
        studentId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.json({ success: true, data: student });
    } catch (error) {
      next(error);
    }
  }

  static async setStatus(req, res, next) {
    try {
      const studentId = parseStudentId(req.params);
      const validation = setStudentStatusSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const student = await StudentService.setActive(
        req.selectedSchoolId,
        studentId,
        req.user,
        validation.data.isActive,
        auditContext(req),
      );
      return res.json({ success: true, data: student });
    } catch (error) {
      next(error);
    }
  }

  static async setSuspension(req, res, next) {
    try {
      const studentId = parseStudentId(req.params);
      const validation = setStudentSuspensionSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const student = await StudentService.setSuspension(
        req.selectedSchoolId,
        studentId,
        req.user,
        validation.data,
        auditContext(req),
      );
      return res.json({ success: true, data: student });
    } catch (error) {
      next(error);
    }
  }
}
