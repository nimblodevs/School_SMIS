import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import {
  authorizeModule,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { StudentController } from "./students.controller.js";

const router = Router();

router.use(authenticate, resolveSchoolContext, authorizeModule("STUDENTS"));

router.get(
  "/",
  requirePermission("students:read"),
  StudentController.list,
);
router.get(
  "/transport",
  requirePermission("students:read"),
  StudentController.listTransport,
);
router.post(
  "/transport",
  requirePermission("students:update"),
  StudentController.assignTransport,
);
router.get(
  "/transport/manage",
  requirePermission("students:read"),
  StudentController.listTransportResources,
);
router.post(
  "/transport/manage/:resource",
  requirePermission("students:update"),
  StudentController.createTransportResource,
);
router.patch(
  "/transport/manage/:resource/:resourceId",
  requirePermission("students:update"),
  StudentController.updateTransportResource,
);
router.post(
  "/promotions",
  requirePermission("students:update"),
  StudentController.bulkPromote,
);
router.post(
  "/",
  requirePermission("students:create"),
  StudentController.create,
);
router.get(
  "/:studentId",
  requirePermission("students:read"),
  StudentController.details,
);
router.patch(
  "/:studentId",
  requirePermission("students:update"),
  StudentController.update,
);
router.post(
  "/:studentId/placement",
  requirePermission("students:update"),
  StudentController.setPlacement,
);
router.patch(
  "/:studentId/lifecycle",
  requirePermission("students:update"),
  StudentController.setLifecycle,
);
router.patch(
  "/:studentId/status",
  requirePermission("students:update"),
  StudentController.setStatus,
);
router.patch(
  "/:studentId/suspension",
  requirePermission("students:update"),
  StudentController.setSuspension,
);

export default router;
