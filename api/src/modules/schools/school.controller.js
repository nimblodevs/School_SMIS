import { BadRequestError } from "../../shared/errors/AppError.js";
import { SchoolService } from "./school.service.js";
import {
  createSchoolSchema,
  schoolIdSchema,
  updateSchoolSchema,
  schoolBranchSchema,
  updateSchoolSettingsSchema,
} from "./school.validation.js";

function pagination(query) {
  const page = Math.max(1, Number.parseInt(query.page ?? "1", 10));
  const pageSize = Math.min(
    100,
    Math.max(1, Number.parseInt(query.pageSize ?? "50", 10)),
  );
  if (!Number.isFinite(page) || !Number.isFinite(pageSize))
    throw new BadRequestError("Invalid pagination parameters");
  return { page, pageSize };
}

export class SchoolController {
  static async listBranches(req, res, next) {
    try {
      const validation = schoolIdSchema.safeParse(req.params);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const branches = await SchoolService.listBranches(
        validation.data.schoolId,
        req.user,
      );
      return res.json({ success: true, data: { branches } });
    } catch (error) {
      next(error);
    }
  }

  static async addBranch(req, res, next) {
    try {
      const params = schoolIdSchema.safeParse(req.params);
      if (!params.success)
        throw new BadRequestError("Validation error", params.error.format());
      let branchInput = req.body;
      if (typeof req.body.branch === "string") {
        try {
          branchInput = JSON.parse(req.body.branch);
        } catch {
          throw new BadRequestError("Branch details must be valid JSON.");
        }
      }
      const validation = schoolBranchSchema.safeParse(branchInput);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const school = await SchoolService.addBranch(
        params.data.schoolId,
        validation.data,
        req.user,
        Object.fromEntries(
          Object.entries(req.files ?? {}).map(([field, files]) => [
            field,
            files[0],
          ]),
        ),
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.status(201).json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const validation = createSchoolSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const school = await SchoolService.create(validation.data, req.user, {
        ipAddress: req.ip,
        userAgent: req.headers["user-agent"],
      });
      return res.status(201).json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async list(req, res, next) {
    try {
      const { page, pageSize } = pagination(req.query);
      const isActive =
        req.query.isActive === undefined
          ? undefined
          : req.query.isActive === "true"
            ? true
            : req.query.isActive === "false"
              ? false
              : null;
      if (isActive === null)
        throw new BadRequestError("isActive must be true or false");
      const result = await SchoolService.list({
        page,
        pageSize,
        search: req.query.search?.trim(),
        isActive,
        actor: req.user,
      });
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async current(req, res, next) {
    try {
      if (!req.user.schoolId)
        throw new BadRequestError(
          "The current user is not assigned to a school",
        );
      const school = await SchoolService.getById(req.user.schoolId, req.user);
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async currentOverview(req, res, next) {
    try {
      if (!req.user.schoolId)
        throw new BadRequestError(
          "The current user is not assigned to a school",
        );
      const branchId =
        typeof req.query.branchId === "string" ? req.query.branchId : undefined;
      const school = await SchoolService.getOverview(
        req.user.schoolId,
        req.user,
        { branchId },
      );
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async getOverview(req, res, next) {
    try {
      const validation = schoolIdSchema.safeParse(req.params);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const branchId =
        typeof req.query.branchId === "string" ? req.query.branchId : undefined;
      const school = await SchoolService.getOverview(
        validation.data.schoolId,
        req.user,
        { branchId },
      );
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async currentEvents(req, res, next) {
    try {
      if (!req.user.schoolId) {
        throw new BadRequestError(
          "The current user is not assigned to a school",
        );
      }
      const events = await SchoolService.getUpcomingEvents(
        req.user.schoolId,
        req.user,
        {
          date: typeof req.query.date === "string" ? req.query.date : undefined,
          fromDate:
            typeof req.query.fromDate === "string"
              ? req.query.fromDate
              : undefined,
          toDate:
            typeof req.query.toDate === "string" ? req.query.toDate : undefined,
          limit: req.query.limit,
        },
      );
      return res.json({ success: true, data: events });
    } catch (error) {
      next(error);
    }
  }

  static async getEvents(req, res, next) {
    try {
      const validation = schoolIdSchema.safeParse(req.params);
      if (!validation.success) {
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      }
      const events = await SchoolService.getUpcomingEvents(
        validation.data.schoolId,
        req.user,
        {
          date: typeof req.query.date === "string" ? req.query.date : undefined,
          fromDate:
            typeof req.query.fromDate === "string"
              ? req.query.fromDate
              : undefined,
          toDate:
            typeof req.query.toDate === "string" ? req.query.toDate : undefined,
          limit: req.query.limit,
        },
      );
      return res.json({ success: true, data: events });
    } catch (error) {
      next(error);
    }
  }

  static async getById(req, res, next) {
    try {
      const validation = schoolIdSchema.safeParse(req.params);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const school = await SchoolService.getById(
        validation.data.schoolId,
        req.user,
      );
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async update(req, res, next) {
    try {
      const params = schoolIdSchema.safeParse(req.params);
      if (!params.success)
        throw new BadRequestError("Validation error", params.error.format());
      const validation = updateSchoolSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const school = await SchoolService.update(
        params.data.schoolId,
        validation.data,
        req.user,
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async uploadLogo(req, res, next) {
    try {
      const params = schoolIdSchema.safeParse(req.params);
      if (!params.success) {
        throw new BadRequestError("Validation error", params.error.format());
      }
      const school = await SchoolService.updateLogo(
        params.data.schoolId,
        req.file,
        req.user,
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async removeLogo(req, res, next) {
    try {
      const params = schoolIdSchema.safeParse(req.params);
      if (!params.success) {
        throw new BadRequestError("Validation error", params.error.format());
      }
      const school = await SchoolService.removeLogo(
        params.data.schoolId,
        req.user,
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.json({ success: true, data: school });
    } catch (error) {
      next(error);
    }
  }

  static async getSettings(req, res, next) {
    try {
      const validation = schoolIdSchema.safeParse(req.params);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const settings = await SchoolService.getSettings(
        validation.data.schoolId,
        req.user,
      );
      return res.json({ success: true, data: settings });
    } catch (error) {
      next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const params = schoolIdSchema.safeParse(req.params);
      if (!params.success)
        throw new BadRequestError("Validation error", params.error.format());
      const validation = updateSchoolSettingsSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const settings = await SchoolService.updateSettings(
        params.data.schoolId,
        validation.data,
        req.user,
        { ipAddress: req.ip, userAgent: req.headers["user-agent"] },
      );
      return res.json({ success: true, data: settings });
    } catch (error) {
      next(error);
    }
  }
}
