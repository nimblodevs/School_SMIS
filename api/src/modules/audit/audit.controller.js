import { BadRequestError } from "../../shared/errors/AppError.js";
import { AuditService } from "./audit.service.js";
import { listAuditLogsSchema } from "./audit.validation.js";

export class AuditController {
  static async list(req, res, next) {
    try {
      const validation = listAuditLogsSchema.safeParse(req.query);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const data = await AuditService.list({
        ...validation.data,
        schoolId: req.selectedSchoolId,
      });
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }
}
