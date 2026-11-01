import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import {
  authorizeModule,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import {
  AdmissionController,
  parseDocumentUpload,
} from "./admission.controller.js";

const router = Router();

router.use(authenticate, resolveSchoolContext, authorizeModule("STUDENTS"));

router.get(
  "/applications/summary",
  requirePermission("students:read"),
  AdmissionController.summary,
);
router.get(
  "/applications",
  requirePermission("students:read"),
  AdmissionController.list,
);
router.post(
  "/applications",
  requirePermission("students:create"),
  AdmissionController.create,
);
router.patch(
  "/applications/:applicationId/review",
  requirePermission("students:update"),
  AdmissionController.review,
);
router.post(
  "/applications/:applicationId/resubmit",
  requirePermission("students:update"),
  AdmissionController.resubmit,
);
router.post(
  "/applications/:applicationId/enroll",
  requirePermission("students:create"),
  AdmissionController.enroll,
);
router.get(
  "/applications/:applicationId/documents",
  requirePermission("students:read"),
  AdmissionController.listDocuments,
);
router.post(
  "/applications/:applicationId/documents",
  requirePermission("students:create"),
  parseDocumentUpload,
  AdmissionController.uploadDocuments,
);
router.get(
  "/applications/:applicationId/documents/:documentId/download",
  requirePermission("students:read"),
  AdmissionController.downloadDocument,
);
router.get(
  "/academic-years",
  requirePermission("students:read"),
  AdmissionController.listYears,
);
router.post(
  "/academic-years",
  requirePermission("students:create"),
  AdmissionController.createYear,
);
router.patch(
  "/academic-years/:academicYearId",
  requirePermission("students:update"),
  AdmissionController.updateYear,
);
router.delete(
  "/academic-years/:academicYearId",
  requirePermission("students:update"),
  AdmissionController.deleteYear,
);
router.get(
  "/classes",
  requirePermission("students:read"),
  AdmissionController.listClasses,
);
router.post(
  "/classes",
  requirePermission("students:create"),
  AdmissionController.createClassLevel,
);
router.patch(
  "/classes/:classLevelId",
  requirePermission("students:update"),
  AdmissionController.updateClassLevel,
);
router.delete(
  "/classes/:classLevelId",
  requirePermission("students:update"),
  AdmissionController.deleteClassLevel,
);
router.post(
  "/streams",
  requirePermission("students:create"),
  AdmissionController.createStream,
);
router.patch(
  "/streams/:streamId",
  requirePermission("students:update"),
  AdmissionController.updateStream,
);
router.delete(
  "/streams/:streamId",
  requirePermission("students:update"),
  AdmissionController.deleteStream,
);

export default router;
