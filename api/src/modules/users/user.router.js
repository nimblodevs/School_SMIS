import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import {
  authorizeRoles,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { UserController } from "./user.controller.js";

const router = Router();

router.use(authenticate);
router.get(
  "/parents",
  resolveSchoolContext,
  authorizeRoles("ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"),
  requirePermission("users:read"),
  UserController.listParents,
);
router.get(
  "/parents/:parentId",
  resolveSchoolContext,
  authorizeRoles("ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"),
  requirePermission("users:read"),
  UserController.getParent,
);
router.patch(
  "/parents/:parentId",
  resolveSchoolContext,
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  requirePermission("users:update"),
  UserController.updateParent,
);
router.get(
  "/:userId",
  resolveSchoolContext,
  authorizeRoles("ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"),
  requirePermission("users:read"),
  UserController.getUser,
);
router.patch(
  "/:userId/status",
  resolveSchoolContext,
  authorizeRoles("ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"),
  requirePermission("users:update"),
  UserController.updateUserStatus,
);
router.patch(
  "/:userId",
  resolveSchoolContext,
  authorizeRoles("ADMIN", "BRANCH_ADMIN", "SUPER_ADMIN"),
  requirePermission("users:update"),
  UserController.updateUser,
);
router.post(
  "/branch-admins",
  requirePermission("users:create"),
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  UserController.createBranchAdmin,
);
router.post(
  "/teachers",
  requirePermission("users:create"),
  UserController.createTeacher,
);
router.post(
  "/staff",
  requirePermission("users:create"),
  UserController.createStaff,
);
router.post(
  "/students",
  authorizeRoles("ADMIN", "BRANCH_ADMIN"),
  requirePermission("students:create"),
  UserController.createStudent,
);
router.post(
  "/parents",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  requirePermission("users:create"),
  UserController.createParent,
);

export default router;
