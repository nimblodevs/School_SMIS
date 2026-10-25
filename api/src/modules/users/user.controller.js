import { BadRequestError } from "../../shared/errors/AppError.js";
import { UserService } from "./user.service.js";
import {
  createBranchAdminSchema,
  createParentSchema,
  createStudentSchema,
  createStaffSchema,
  createTeacherSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from "./user.validation.js";

export class UserController {
  static async getUser(req, res, next) {
    try {
      const data = await UserService.getAccountDetails(
        req.params.userId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async createBranchAdmin(req, res, next) {
    try {
      const validation = createBranchAdminSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.provisionBranchAdmin(
        validation.data,
        req.user,
        {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        },
      );
      return res.status(201).json({
        success: true,
        message: "Branch administrator account created and credentials sent",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createTeacher(req, res, next) {
    try {
      const validation = createTeacherSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.provisionEmployee(
        "TEACHER",
        validation.data,
        req.user,
        {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        },
      );
      return res.status(201).json({
        success: true,
        message: "Teacher account created and credentials sent",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createStaff(req, res, next) {
    try {
      const validation = createStaffSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.provisionEmployee(
        "STAFF",
        validation.data,
        req.user,
        {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        },
      );
      return res.status(201).json({
        success: true,
        message: "Staff account created and credentials sent",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createStudent(req, res, next) {
    try {
      const validation = createStudentSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.provisionStudent(
        validation.data,
        req.user,
        {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        },
      );
      return res.status(201).json({
        success: true,
        message: "Student account created and credentials sent",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async createParent(req, res, next) {
    try {
      const validation = createParentSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.provisionParent(
        validation.data,
        req.user,
        {
          ipAddress: req.ip,
          userAgent: req.headers["user-agent"],
        },
      );
      return res.status(201).json({
        success: true,
        message: "Parent account created and credentials sent",
        data,
      });
    } catch (error) {
      next(error);
    }
  }

  static async updateUser(req, res, next) {
    try {
      const validation = updateUserSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.updateAccount(
        req.params.userId,
        validation.data,
        req.user,
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async updateUserStatus(req, res, next) {
    try {
      const validation = updateUserStatusSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await UserService.setAccountStatus(
        req.params.userId,
        validation.data.isActive,
        req.user,
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}
