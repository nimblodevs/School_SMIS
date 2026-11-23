import { BadRequestError } from "../../shared/errors/AppError.js";
import { LibraryService } from "./library.service.js";
import {
  addCopiesSchema,
  bookIdParamSchema,
  categoryIdParamSchema,
  copyIdParamSchema,
  createBookSchema,
  createCategorySchema,
  issueLoanSchema,
  listBooksSchema,
  listBorrowersSchema,
  listLoansSchema,
  loanIdParamSchema,
  markFinePaidSchema,
  renewLoanSchema,
  returnLoanSchema,
  updateBookSchema,
  updateCategorySchema,
  updateCopySchema,
} from "./library.validation.js";

function auditContext(req) {
  return {
    ipAddress: req.ip,
    userAgent: req.headers["user-agent"],
  };
}

function validate(schema, input) {
  const result = schema.safeParse(input);
  if (!result.success) {
    throw new BadRequestError("Validation error", result.error.format());
  }
  return result.data;
}

export class LibraryController {
  static async summary(req, res, next) {
    try {
      const data = await LibraryService.summary(
        req.selectedSchoolId,
        req.user,
        req.selectedBranchId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listCategories(req, res, next) {
    try {
      const includeInactive = req.query.includeInactive === "true";
      const data = await LibraryService.listCategories(req.selectedSchoolId, {
        includeInactive,
      });
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createCategory(req, res, next) {
    try {
      const data = validate(createCategorySchema, req.body);
      const created = await LibraryService.createCategory(
        req.selectedSchoolId,
        req.user,
        data,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: created });
    } catch (error) {
      return next(error);
    }
  }

  static async updateCategory(req, res, next) {
    try {
      const { categoryId } = validate(categoryIdParamSchema, req.params);
      const data = validate(updateCategorySchema, req.body);
      const updated = await LibraryService.updateCategory(
        req.selectedSchoolId,
        categoryId,
        req.user,
        data,
        auditContext(req),
      );
      return res.json({ success: true, data: updated });
    } catch (error) {
      return next(error);
    }
  }

  static async listBooks(req, res, next) {
    try {
      const query = validate(listBooksSchema, req.query);
      const data = await LibraryService.listBooks(
        req.selectedSchoolId,
        req.user,
        query,
        req.selectedBranchId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getBookDetails(req, res, next) {
    try {
      const { bookId } = validate(bookIdParamSchema, req.params);
      const data = await LibraryService.getBookDetails(
        req.selectedSchoolId,
        bookId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createBook(req, res, next) {
    try {
      const data = validate(createBookSchema, req.body);
      const created = await LibraryService.createBook(
        req.selectedSchoolId,
        req.user,
        data,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: created });
    } catch (error) {
      return next(error);
    }
  }

  static async updateBook(req, res, next) {
    try {
      const { bookId } = validate(bookIdParamSchema, req.params);
      const data = validate(updateBookSchema, req.body);
      const updated = await LibraryService.updateBook(
        req.selectedSchoolId,
        bookId,
        req.user,
        data,
        auditContext(req),
      );
      return res.json({ success: true, data: updated });
    } catch (error) {
      return next(error);
    }
  }

  static async addBookCopies(req, res, next) {
    try {
      const { bookId } = validate(bookIdParamSchema, req.params);
      const data = validate(addCopiesSchema, req.body);
      const result = await LibraryService.addBookCopies(
        req.selectedSchoolId,
        bookId,
        req.user,
        data,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  static async updateCopyStatus(req, res, next) {
    try {
      const { copyId } = validate(copyIdParamSchema, req.params);
      const data = validate(updateCopySchema, req.body);
      const result = await LibraryService.updateCopyStatus(
        req.selectedSchoolId,
        copyId,
        req.user,
        data,
        auditContext(req),
      );
      return res.json({ success: true, data: result });
    } catch (error) {
      return next(error);
    }
  }

  static async listBorrowers(req, res, next) {
    try {
      const query = validate(listBorrowersSchema, req.query);
      const data = await LibraryService.listBorrowers(
        req.selectedSchoolId,
        req.user,
        query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listLoans(req, res, next) {
    try {
      const query = validate(listLoansSchema, req.query);
      const data = await LibraryService.listLoans(
        req.selectedSchoolId,
        req.user,
        query,
        req.selectedBranchId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async issueLoan(req, res, next) {
    try {
      const data = validate(issueLoanSchema, req.body);
      const loan = await LibraryService.issueLoan(
        req.selectedSchoolId,
        req.user,
        data,
        auditContext(req),
      );
      return res.status(201).json({ success: true, data: loan });
    } catch (error) {
      return next(error);
    }
  }

  static async returnLoan(req, res, next) {
    try {
      const { loanId } = validate(loanIdParamSchema, req.params);
      const data = validate(returnLoanSchema, req.body ?? {});
      const loan = await LibraryService.returnLoan(
        req.selectedSchoolId,
        loanId,
        req.user,
        data,
        auditContext(req),
      );
      return res.json({ success: true, data: loan });
    } catch (error) {
      return next(error);
    }
  }

  static async renewLoan(req, res, next) {
    try {
      const { loanId } = validate(loanIdParamSchema, req.params);
      const data = validate(renewLoanSchema, req.body);
      const loan = await LibraryService.renewLoan(
        req.selectedSchoolId,
        loanId,
        req.user,
        data,
        auditContext(req),
      );
      return res.json({ success: true, data: loan });
    } catch (error) {
      return next(error);
    }
  }

  static async markFinePaid(req, res, next) {
    try {
      const { loanId } = validate(loanIdParamSchema, req.params);
      const data = validate(markFinePaidSchema, req.body ?? {});
      const loan = await LibraryService.markFinePaid(
        req.selectedSchoolId,
        loanId,
        req.user,
        data.finePaid,
        auditContext(req),
      );
      return res.json({ success: true, data: loan });
    } catch (error) {
      return next(error);
    }
  }
}
