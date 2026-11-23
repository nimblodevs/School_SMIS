import { z } from "zod";

const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const optionalTrimmedString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((val) => (val === "" ? undefined : val));

const nullableTrimmedString = (max) =>
  z
    .string()
    .trim()
    .max(max)
    .nullable()
    .optional()
    .transform((val) => (val === "" ? null : val));

const dateStringSchema = z
  .string()
  .trim()
  .regex(DATE_PATTERN, "Date must be in YYYY-MM-DD format")
  .refine((val) => {
    const parsed = new Date(`${val}T00:00:00.000Z`);
    return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === val;
  }, "Date must be a valid calendar date");

export const categoryIdParamSchema = z.object({
  categoryId: z.string().uuid(),
});

export const bookIdParamSchema = z.object({
  bookId: z.string().uuid(),
});

export const copyIdParamSchema = z.object({
  copyId: z.string().uuid(),
});

export const loanIdParamSchema = z.object({
  loanId: z.string().uuid(),
});

export const createCategorySchema = z.object({
  name: z.string().trim().min(2).max(80),
  code: optionalTrimmedString(20),
  description: optionalTrimmedString(300),
});

export const updateCategorySchema = z
  .object({
    name: z.string().trim().min(2).max(80).optional(),
    code: nullableTrimmedString(20),
    description: nullableTrimmedString(300),
    isActive: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one category field to update",
  });

export const listBooksSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(12),
  search: z.string().trim().max(120).optional(),
  searchBy: z.enum(["all", "title", "author", "isbn"]).default("all"),
  categoryId: z.string().uuid().optional(),
  subjectArea: optionalTrimmedString(100),
  availability: z.enum(["all", "available", "out"]).default("all"),
  sort: z
    .enum(["title_asc", "title_desc", "author_asc", "available_desc", "newest"])
    .default("title_asc"),
  includeInactive: z
    .enum(["true", "false"])
    .optional()
    .transform((v) => v === "true"),
});

export const createBookSchema = z.object({
  title: z.string().trim().min(1).max(200),
  subtitle: optionalTrimmedString(200),
  author: z.string().trim().min(1).max(160),
  isbn: optionalTrimmedString(40),
  categoryId: z.string().uuid().nullable().optional(),
  branchId: z.string().uuid().nullable().optional(),
  publisher: optionalTrimmedString(140),
  publicationYear: z.coerce
    .number()
    .int()
    .min(1450)
    .max(2100)
    .nullable()
    .optional(),
  edition: optionalTrimmedString(60),
  subjectArea: optionalTrimmedString(100),
  gradeLevel: optionalTrimmedString(80),
  shelfLocation: optionalTrimmedString(80),
  dailyFineAmount: z.coerce.number().min(0).max(10000).default(20),
  description: optionalTrimmedString(1000),
  initialCopies: z.coerce.number().int().min(1).max(100).default(1),
  accessionPrefix: optionalTrimmedString(30),
});

export const updateBookSchema = z
  .object({
    title: z.string().trim().min(1).max(200).optional(),
    subtitle: nullableTrimmedString(200),
    author: z.string().trim().min(1).max(160).optional(),
    isbn: nullableTrimmedString(40),
    categoryId: z.string().uuid().nullable().optional(),
    branchId: z.string().uuid().nullable().optional(),
    publisher: nullableTrimmedString(140),
    publicationYear: z.coerce
      .number()
      .int()
      .min(1450)
      .max(2100)
      .nullable()
      .optional(),
    edition: nullableTrimmedString(60),
    subjectArea: nullableTrimmedString(100),
    gradeLevel: nullableTrimmedString(80),
    shelfLocation: nullableTrimmedString(80),
    dailyFineAmount: z.coerce.number().min(0).max(10000).optional(),
    description: nullableTrimmedString(1000),
    isActive: z.boolean().optional(),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one book field to update",
  });

export const addCopiesSchema = z.object({
  count: z.coerce.number().int().min(1).max(50).default(1),
  accessionPrefix: optionalTrimmedString(30),
  conditionNote: optionalTrimmedString(250),
  acquiredDate: dateStringSchema.optional(),
});

export const updateCopySchema = z
  .object({
    status: z
      .enum(["AVAILABLE", "RESERVED", "LOST", "DAMAGED", "MAINTENANCE"])
      .optional(),
    conditionNote: nullableTrimmedString(250),
    barcode: nullableTrimmedString(60),
  })
  .refine((val) => Object.keys(val).length > 0, {
    message: "Provide at least one copy field to update",
  });

export const listBorrowersSchema = z.object({
  type: z.enum(["STUDENT", "TEACHER", "STAFF"]).default("STUDENT"),
  search: z.string().trim().max(100).optional(),
  limit: z.coerce.number().int().min(1).max(100).default(40),
});

export const listLoansSchema = z.object({
  page: z.coerce.number().int().min(1).default(1),
  pageSize: z.coerce.number().int().min(1).max(100).default(15),
  search: z.string().trim().max(120).optional(),
  status: z
    .enum(["all", "ACTIVE", "ISSUED", "OVERDUE", "RETURNED", "LOST"])
    .default("ACTIVE"),
  borrowerType: z.enum(["all", "STUDENT", "TEACHER", "STAFF"]).default("all"),
});

export const issueLoanSchema = z.object({
  bookId: z.string().uuid(),
  copyId: z.string().uuid().optional(),
  borrowerType: z.enum(["STUDENT", "TEACHER", "STAFF"]),
  borrowerId: z.string().uuid(),
  dueDate: dateStringSchema,
  notes: optionalTrimmedString(300),
});

export const returnLoanSchema = z.object({
  condition: z.enum(["GOOD", "DAMAGED", "LOST"]).default("GOOD"),
  fineAmountOverride: z.coerce.number().min(0).max(100000).optional(),
  finePaid: z.boolean().default(false),
  notes: optionalTrimmedString(300),
});

export const renewLoanSchema = z.object({
  dueDate: dateStringSchema,
  notes: optionalTrimmedString(300),
});

export const markFinePaidSchema = z.object({
  finePaid: z.boolean().default(true),
});
