import multer from "multer";
import { BadRequestError } from "../../shared/errors/AppError.js";
import { AdmissionService } from "./admission.service.js";
import {
  academicYearIdSchema,
  academicYearSchema,
  academicYearUpdateSchema,
  admissionDocumentIdSchema,
  admissionIdSchema,
  classLevelIdSchema,
  classLevelSchema,
  createAdmissionSchema,
  listAdmissionsSchema,
  resubmitAdmissionSchema,
  reviewAdmissionSchema,
  streamIdSchema,
  streamSchema,
} from "./admission.validation.js";

const documentUpload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 10 * 1024 * 1024,
    files: 10,
    fields: 1,
    fieldSize: 16 * 1024,
  },
  fileFilter(_request, file, callback) {
    if (
      !["application/pdf", "image/jpeg", "image/png", "image/webp"].includes(
        file.mimetype,
      )
    ) {
      callback(
        new BadRequestError("Use PDF, JPG, PNG, or WebP application documents."),
      );
      return;
    }
    callback(null, true);
  },
}).array("files", 10);

function parseDocumentUpload(request, response, next) {
  documentUpload(request, response, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      next(
        new BadRequestError(
          error.code === "LIMIT_FILE_SIZE"
            ? "Each application document must be 10 MB or smaller."
            : "Upload up to 10 application documents.",
        ),
      );
      return;
    }
    next(error);
  });
}

function validateParams(params) {
  const validation = admissionIdSchema.safeParse(params);
  if (!validation.success)
    throw new BadRequestError("Validation error", validation.error.format());
  return validation.data;
}

function validateId(schema, params, message) {
  const validation = schema.safeParse(params);
  if (!validation.success)
    throw new BadRequestError(message, validation.error.format());
  return validation.data;
}

function auditContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.headers["user-agent"],
  };
}

export class AdmissionController {
  static async summary(req, res, next) {
    try {
      const result = await AdmissionService.summary(req.selectedSchoolId);
      return res.json({ success: true, data: result });
    } catch (error) {
      next(error);
    }
  }

  static async list(req, res, next) {
    try {
      const validation = listAdmissionsSchema.safeParse(req.query);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const result = await AdmissionService.list(
        req.selectedSchoolId,
        validation.data,
      );
      return res.json({
        success: true,
        data: result.applications,
        pagination: result.pagination,
      });
    } catch (error) {
      next(error);
    }
  }

  static async create(req, res, next) {
    try {
      const validation = createAdmissionSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const application = await AdmissionService.create(
        req.selectedSchoolId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: application });
    } catch (error) {
      next(error);
    }
  }

  static async review(req, res, next) {
    try {
      const { applicationId } = validateParams(req.params);
      const validation = reviewAdmissionSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const application = await AdmissionService.review(
        req.selectedSchoolId,
        applicationId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: application });
    } catch (error) {
      next(error);
    }
  }

  static async resubmit(req, res, next) {
    try {
      const { applicationId } = validateParams(req.params);
      const validation = resubmitAdmissionSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      const application = await AdmissionService.resubmit(
        req.selectedSchoolId,
        applicationId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: application });
    } catch (error) {
      next(error);
    }
  }

  static async enroll(req, res, next) {
    try {
      const { applicationId } = validateParams(req.params);
      const student = await AdmissionService.enroll(
        req.selectedSchoolId,
        applicationId,
        req.user,
        auditContext(req),
      );
      return res.status(201).json({
        success: true,
        data: { student },
      });
    } catch (error) {
      next(error);
    }
  }

  static async listYears(req, res, next) {
    try {
      const items = await AdmissionService.listYears(req.selectedSchoolId);
      return res.json({ success: true, data: { items } });
    } catch (error) {
      next(error);
    }
  }

  static async createYear(req, res, next) {
    try {
      const validation = academicYearSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError("Validation error", validation.error.format());
      const item = await AdmissionService.createYear(
        req.selectedSchoolId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async updateYear(req, res, next) {
    try {
      const { academicYearId } = validateId(
        academicYearIdSchema,
        req.params,
        "Invalid academic year identifier.",
      );
      const validation = academicYearUpdateSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError("Validation error", validation.error.format());
      const item = await AdmissionService.updateYear(
        req.selectedSchoolId,
        academicYearId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async deleteYear(req, res, next) {
    try {
      const { academicYearId } = validateId(
        academicYearIdSchema,
        req.params,
        "Invalid academic year identifier.",
      );
      const item = await AdmissionService.deleteYear(
        req.selectedSchoolId,
        academicYearId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async listClasses(req, res, next) {
    try {
      const items = await AdmissionService.listClasses(req.selectedSchoolId);
      return res.json({ success: true, data: { items } });
    } catch (error) {
      next(error);
    }
  }

  static async createClassLevel(req, res, next) {
    try {
      const validation = classLevelSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError("Validation error", validation.error.format());
      const item = await AdmissionService.createClassLevel(
        req.selectedSchoolId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async updateClassLevel(req, res, next) {
    try {
      const { classLevelId } = validateId(
        classLevelIdSchema,
        req.params,
        "Invalid class identifier.",
      );
      const validation = classLevelSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError("Validation error", validation.error.format());
      const item = await AdmissionService.updateClassLevel(
        req.selectedSchoolId,
        classLevelId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async deleteClassLevel(req, res, next) {
    try {
      const { classLevelId } = validateId(
        classLevelIdSchema,
        req.params,
        "Invalid class identifier.",
      );
      const item = await AdmissionService.deleteClassLevel(
        req.selectedSchoolId,
        classLevelId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async createStream(req, res, next) {
    try {
      const validation = streamSchema.safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError("Validation error", validation.error.format());
      const item = await AdmissionService.createStream(
        req.selectedSchoolId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async updateStream(req, res, next) {
    try {
      const { streamId } = validateId(
        streamIdSchema,
        req.params,
        "Invalid stream identifier.",
      );
      const validation = streamSchema.omit({ classLevelId: true }).safeParse(req.body);
      if (!validation.success)
        throw new BadRequestError("Validation error", validation.error.format());
      const item = await AdmissionService.updateStream(
        req.selectedSchoolId,
        streamId,
        validation.data,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async deleteStream(req, res, next) {
    try {
      const { streamId } = validateId(
        streamIdSchema,
        req.params,
        "Invalid stream identifier.",
      );
      const item = await AdmissionService.deleteStream(
        req.selectedSchoolId,
        streamId,
        req.user,
        auditContext(req),
      );
      return res.json({ success: true, data: item });
    } catch (error) {
      next(error);
    }
  }

  static async listDocuments(req, res, next) {
    try {
      const { applicationId } = validateParams(req.params);
      const items = await AdmissionService.listDocuments(
        req.selectedSchoolId,
        applicationId,
      );
      return res.json({ success: true, data: { items } });
    } catch (error) {
      next(error);
    }
  }

  static async uploadDocuments(req, res, next) {
    try {
      const { applicationId } = validateParams(req.params);
      let names = [];
      if (req.body.documentNames) {
        try {
          names = JSON.parse(req.body.documentNames);
        } catch {
          throw new BadRequestError("Document names must be valid JSON.");
        }
      }
      if (
        !Array.isArray(names) ||
        names.some((name) => typeof name !== "string")
      ) {
        throw new BadRequestError("Document names must be a list of text values.");
      }
      const documents = await AdmissionService.uploadDocuments(
        req.selectedSchoolId,
        applicationId,
        req.files || [],
        names,
        req.user,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: { items: documents } });
    } catch (error) {
      next(error);
    }
  }

  static async downloadDocument(req, res, next) {
    try {
      const { applicationId } = validateParams(req.params);
      const documentParams = admissionDocumentIdSchema.safeParse(req.params);
      if (!documentParams.success)
        throw new BadRequestError(
          "Validation error",
          documentParams.error.format(),
        );
      const url = await AdmissionService.getDocumentUrl(
        req.selectedSchoolId,
        applicationId,
        documentParams.data.documentId,
      );
      return res.json({ success: true, data: { url } });
    } catch (error) {
      next(error);
    }
  }
}

export { parseDocumentUpload };
