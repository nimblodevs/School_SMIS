import { BadRequestError } from "../../shared/errors/AppError.js";
import { StudentService } from "./students.service.js";
import {
  createStudentSchema,
  listStudentsSchema,
  setPlacementSchema,
  setStudentSuspensionSchema,
  setStudentStatusSchema,
  studentIdSchema,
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
