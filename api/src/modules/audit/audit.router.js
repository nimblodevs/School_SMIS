import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { authorizeRoles } from "../../middlewares/roleMiddleware.js";
import { AuditController } from "./audit.controller.js";

const router = Router();

router.get(
  "/",
  authenticate,
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  resolveSchoolContext,
  AuditController.list,
);

export default router;
