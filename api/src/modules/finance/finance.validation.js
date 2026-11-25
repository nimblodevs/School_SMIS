import { z } from "zod";
import {
  ACCOUNT_TYPES,
  BANK_ACCOUNT_TYPES,
  EXPENSE_PAYMENT_METHODS,
  isSafeUrl,
} from "./finance.logic.js";

const moneySchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => Number.isFinite(val) && val >= 0, {
    message: "Amount must be a valid non-negative number",
  });

const positiveMoneySchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => Number.isFinite(val) && val > 0, {
    message: "Amount must be greater than zero",
  });

const signedMoneySchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => Number.isFinite(val) && val !== 0, {
    message: "Amount must be a non-zero number",
  });

const dateStrSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format");

const optionalSafeUrl = z
  .string()
  .trim()
  .max(1000)
  .optional()
  .nullable()
  .refine((val) => isSafeUrl(val), {
    message: "Attachment URL must be https://, http://, or /uploads/...",
  });

export const updateFinanceSettingsSchema = z.object({
  bursarApprovalLimit: positiveMoneySchema.optional(),
  principalApprovalLimit: positiveMoneySchema.optional(),
  strictBudgetEnforcement: z.boolean().optional(),
  allowNegativeStock: z.boolean().optional(),
  requireTwoPersonPaymentRelease: z.boolean().optional(),
  autoPostFeesToLedger: z.boolean().optional(),
});

export const createFiscalYearSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    startDate: dateStrSchema,
    endDate: dateStrSchema,
    periods: z
      .array(
        z.object({
          name: z.string().trim().min(2).max(80),
          startDate: dateStrSchema,
          endDate: dateStrSchema,
          termId: z.string().uuid().optional().nullable(),
        }),
      )
      .optional(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
  });

export const createFiscalPeriodSchema = z
  .object({
    name: z.string().trim().min(2).max(80),
    startDate: dateStrSchema,
    endDate: dateStrSchema,
    termId: z.string().uuid().optional().nullable(),
  })
  .refine((d) => d.endDate >= d.startDate, {
    message: "End date must be on or after start date",
  });

export const periodChecklistSchema = z.object({
  checklist: z.record(z.string(), z.boolean()).optional(),
  notes: z.string().trim().max(500).optional(),
});

export const createAccountSchema = z.object({
  code: z.string().trim().min(2).max(30),
  name: z.string().trim().min(2).max(120),
  type: z.enum(ACCOUNT_TYPES),
  parentId: z.string().uuid().optional().nullable(),
  isPostable: z.boolean().optional().default(true),
  normalBalance: z.enum(["DEBIT", "CREDIT"]).optional(),
  description: z.string().trim().max(300).optional().nullable(),
});

export const updateAccountSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  isPostable: z.boolean().optional(),
  description: z.string().trim().max(300).optional().nullable(),
  isActive: z.boolean().optional(),
});

export const createCostCentreSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(100),
  departmentId: z.string().uuid().optional().nullable(),
  headStaffId: z.string().uuid().optional().nullable(),
});

export const updateCostCentreSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  departmentId: z.string().uuid().optional().nullable(),
  headStaffId: z.string().uuid().optional().nullable(),
  isActive: z.boolean().optional(),
});

export const createJournalSchema = z.object({
  date: dateStrSchema,
  periodId: z.string().uuid().optional(),
  description: z.string().trim().min(3).max(400),
  lines: z
    .array(
      z.object({
        accountId: z.string().uuid(),
        debit: moneySchema.optional().default(0),
        credit: moneySchema.optional().default(0),
        costCentreId: z.string().uuid().optional().nullable(),
        memo: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(2),
});

export const reverseJournalSchema = z.object({
  reason: z.string().trim().min(3).max(300),
  date: dateStrSchema.optional(),
});

export const createBudgetSchema = z.object({
  fiscalYearId: z.string().uuid(),
  name: z.string().trim().min(3).max(120),
  notes: z.string().trim().max(500).optional().nullable(),
  lines: z
    .array(
      z.object({
        accountId: z.string().uuid(),
        costCentreId: z.string().uuid(),
        periodId: z.string().uuid().optional().nullable(),
        amount: moneySchema,
        notes: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .optional()
    .default([]),
});

export const upsertBudgetLinesSchema = z.object({
  lines: z
    .array(
      z.object({
        accountId: z.string().uuid(),
        costCentreId: z.string().uuid(),
        periodId: z.string().uuid().optional().nullable(),
        amount: moneySchema,
        notes: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(1),
});

export const createExpenseSchema = z.object({
  date: dateStrSchema,
  payeeName: z.string().trim().min(2).max(150),
  supplierId: z.string().uuid().optional().nullable(),
  accountId: z.string().uuid(),
  costCentreId: z.string().uuid(),
  amount: positiveMoneySchema,
  taxAmount: moneySchema.optional().default(0),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS),
  bankAccountId: z.string().uuid().optional().nullable(),
  reference: z.string().trim().max(100).optional().nullable(),
  receiptUrl: optionalSafeUrl,
  description: z.string().trim().min(3).max(400),
  submitImmediately: z.boolean().optional().default(false),
});

export const rejectExpenseSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const payExpenseSchema = z.object({
  bankAccountId: z.string().uuid().optional(),
  paymentMethod: z.enum(EXPENSE_PAYMENT_METHODS).optional(),
  reference: z.string().trim().max(100).optional(),
  date: dateStrSchema.optional(),
});

export const createPettyCashFloatSchema = z.object({
  name: z.string().trim().min(2).max(120),
  custodianStaffId: z.string().uuid(),
  ledgerAccountId: z.string().uuid().optional(),
  bankAccountId: z.string().uuid().optional().nullable(),
  imprestAmount: positiveMoneySchema,
});

export const createPettyCashVoucherSchema = z.object({
  date: dateStrSchema,
  payeeName: z.string().trim().min(2).max(150),
  accountId: z.string().uuid(),
  costCentreId: z.string().uuid().optional().nullable(),
  amount: positiveMoneySchema,
  purpose: z.string().trim().min(3).max(300),
  receiptUrl: optionalSafeUrl,
});

export const replenishPettyCashSchema = z.object({
  date: dateStrSchema.optional(),
  amount: positiveMoneySchema.optional(),
  bankAccountId: z.string().uuid().optional(),
  reference: z.string().trim().max(100).optional(),
});

export const createBankAccountSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: z.enum(BANK_ACCOUNT_TYPES),
  accountNumber: z.string().trim().max(60).optional().nullable(),
  bankName: z.string().trim().max(120).optional().nullable(),
  paybillOrTill: z.string().trim().max(40).optional().nullable(),
  ledgerAccountId: z.string().uuid(),
  openingBalance: moneySchema.optional().default(0),
});

export const importStatementLinesSchema = z.object({
  lines: z
    .array(
      z.object({
        date: dateStrSchema,
        description: z.string().trim().min(2).max(300),
        amount: signedMoneySchema,
        reference: z.string().trim().max(100).optional().nullable(),
      }),
    )
    .min(1),
});

export const matchStatementLineSchema = z.object({
  journalLineId: z.string().uuid(),
});
