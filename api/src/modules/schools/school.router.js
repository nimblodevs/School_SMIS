import { Router } from "express";
import multer from "multer";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { authorizeRoles } from "../../middlewares/roleMiddleware.js";
import { BadRequestError } from "../../shared/errors/AppError.js";
import { SchoolController } from "./school.controller.js";

const router = Router();

const logoUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 2 * 1024 * 1024, files: 1 },
  fileFilter(_request, file, callback) {
    if (!["image/png", "image/jpeg", "image/webp"].includes(file.mimetype)) {
      callback(new BadRequestError("Choose a PNG, JPEG, or WebP school logo."));
      return;
    }
    callback(null, true);
  },
}).single("logo");

function parseLogoUpload(request, response, next) {
  logoUpload(request, response, (error) => {
    if (!error) {
      next();
      return;
    }
    if (error instanceof multer.MulterError) {
      next(
        new BadRequestError(
          error.code === "LIMIT_FILE_SIZE"
            ? "School logo must be 2 MB or smaller."
            : "Upload one school logo file.",
        ),
      );
      return;
    }
    next(error);
  });
}

router.use(authenticate);
router.get("/current", SchoolController.current);
router.post(
  "/:schoolId/logo",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  parseLogoUpload,
  SchoolController.uploadLogo,
);
router.delete(
  "/:schoolId/logo",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.removeLogo,
);
router.get(
  "/:schoolId/branches",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.listBranches,
);
router.post(
  "/:schoolId/branches",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.addBranch,
);
router.get(
  "/:schoolId/settings",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.getSettings,
);
router.patch(
  "/:schoolId/settings",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.updateSettings,
);
router.get("/", authorizeRoles("ADMIN", "SUPER_ADMIN"), SchoolController.list);
router.post("/", authorizeRoles("SUPER_ADMIN"), SchoolController.create);
router.get(
  "/:schoolId",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.getById,
);
router.patch(
  "/:schoolId",
  authorizeRoles("ADMIN", "SUPER_ADMIN"),
  SchoolController.update,
);

export default router;
