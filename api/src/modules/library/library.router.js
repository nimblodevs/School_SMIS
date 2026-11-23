import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeModule,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { LibraryController } from "./library.controller.js";

const router = Router();

router.use(authenticate, resolveSchoolContext, authorizeModule("LIBRARY"));

router.get(
  "/summary",
  requirePermission("library:read"),
  LibraryController.summary,
);

router.get(
  "/categories",
  requirePermission("library:read"),
  LibraryController.listCategories,
);
router.post(
  "/categories",
  requirePermission("library:create"),
  LibraryController.createCategory,
);
router.patch(
  "/categories/:categoryId",
  requirePermission("library:update"),
  LibraryController.updateCategory,
);

router.get(
  "/books",
  requirePermission("library:read"),
  LibraryController.listBooks,
);
router.post(
  "/books",
  requirePermission("library:create"),
  LibraryController.createBook,
);
router.get(
  "/books/:bookId",
  requirePermission("library:read"),
  LibraryController.getBookDetails,
);
router.patch(
  "/books/:bookId",
  requirePermission("library:update"),
  LibraryController.updateBook,
);
router.post(
  "/books/:bookId/copies",
  requirePermission("library:update"),
  LibraryController.addBookCopies,
);
router.patch(
  "/copies/:copyId",
  requirePermission("library:update"),
  LibraryController.updateCopyStatus,
);

router.get(
  "/borrowers",
  requirePermission("library:update"),
  LibraryController.listBorrowers,
);

router.get(
  "/loans",
  requirePermission("library:read"),
  LibraryController.listLoans,
);
router.post(
  "/loans",
  requirePermission("library:update"),
  LibraryController.issueLoan,
);
router.post(
  "/loans/:loanId/return",
  requirePermission("library:update"),
  LibraryController.returnLoan,
);
router.post(
  "/loans/:loanId/renew",
  requirePermission("library:update"),
  LibraryController.renewLoan,
);
router.patch(
  "/loans/:loanId/fine",
  requirePermission("library:update"),
  LibraryController.markFinePaid,
);

export default router;
