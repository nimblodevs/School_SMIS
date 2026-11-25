import { z } from "zod";
import { EXPENSE_PAYMENT_METHODS, isSafeUrl } from "../finance/finance.logic.js";

const moneySchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => Number.isFinite(val) && val >= 0, {
    message: "Amount must be a non-negative number",
  });

const positiveNumberSchema = z
  .union([z.number(), z.string()])
  .transform((val) => Number(val))
  .refine((val) => Number.isFinite(val) && val > 0, {
    message: "Value must be greater than zero",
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

export const createSupplierSchema = z.object({
  code: z.string().trim().min(2).max(30).optional(),
  name: z.string().trim().min(2).max(160),
  contactPerson: z.string().trim().max(120).optional().nullable(),
  phone: z.string().trim().max(40).optional().nullable(),
  email: z.string().trim().email().optional().nullable().or(z.literal("")),
  kraPin: z.string().trim().max(30).optional().nullable(),
  category: z.string().trim().max(80).optional().nullable(),
  paymentTerms: z.string().trim().max(80).optional().nullable(),
  bankName: z.string().trim().max(120).optional().nullable(),
  bankBranch: z.string().trim().max(120).optional().nullable(),
  bankAccountName: z.string().trim().max(160).optional().nullable(),
  bankAccountNumber: z.string().trim().max(60).optional().nullable(),
  mpesaPaybill: z.string().trim().max(40).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
});

export const updateSupplierSchema = createSupplierSchema.partial();

export const blockSupplierSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const createRequisitionSchema = z.object({
  costCentreId: z.string().uuid(),
  requiredDate: dateStrSchema.optional().nullable(),
  justification: z.string().trim().min(3).max(500),
  submitImmediately: z.boolean().optional().default(false),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid().optional().nullable(),
        description: z.string().trim().min(2).max(200),
        quantity: positiveNumberSchema,
        unit: z.string().trim().min(1).max(30).optional().default("PCS"),
        estimatedUnitCost: moneySchema,
        accountId: z.string().uuid().optional().nullable(),
        notes: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(1),
});

export const rejectRequisitionSchema = z.object({
  reason: z.string().trim().min(3).max(300),
});

export const createPurchaseOrderSchema = z.object({
  supplierId: z.string().uuid(),
  requisitionId: z.string().uuid().optional().nullable(),
  costCentreId: z.string().uuid().optional().nullable(),
  orderDate: dateStrSchema,
  expectedDate: dateStrSchema.optional().nullable(),
  quotationRef: z.string().trim().max(100).optional().nullable(),
  quotationNotes: z.string().trim().max(500).optional().nullable(),
  quotationUrl: optionalSafeUrl,
  terms: z.string().trim().max(500).optional().nullable(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid().optional().nullable(),
        description: z.string().trim().min(2).max(200),
        quantity: positiveNumberSchema,
        unitCost: moneySchema,
        accountId: z.string().uuid().optional().nullable(),
      }),
    )
    .min(1),
});

export const createGoodsReceiptSchema = z.object({
  poId: z.string().uuid(),
  storeId: z.string().uuid(),
  receivedDate: dateStrSchema,
  deliveryNoteNo: z.string().trim().max(80).optional().nullable(),
  notes: z.string().trim().max(500).optional().nullable(),
  lines: z
    .array(
      z.object({
        poLineId: z.string().uuid(),
        qtyReceived: z
          .union([z.number(), z.string()])
          .transform((v) => Number(v))
          .refine((v) => Number.isFinite(v) && v >= 0),
        qtyRejected: z
          .union([z.number(), z.string()])
          .transform((v) => Number(v))
          .refine((v) => Number.isFinite(v) && v >= 0)
          .optional()
          .default(0),
        rejectionReason: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(1),
});

export const createSupplierInvoiceSchema = z.object({
  supplierId: z.string().uuid(),
  supplierInvoiceNo: z.string().trim().min(2).max(80),
  poId: z.string().uuid().optional().nullable(),
  grnId: z.string().uuid().optional().nullable(),
  invoiceDate: dateStrSchema,
  dueDate: dateStrSchema,
  subtotalAmount: positiveNumberSchema,
  vatAmount: moneySchema.optional().default(0),
  withholdingTaxAmount: moneySchema.optional().default(0),
  expenseAccountId: z.string().uuid().optional().nullable(),
});

export const createSupplierPaymentSchema = z.object({
  supplierId: z.string().uuid(),
  supplierInvoiceId: z.string().uuid().optional().nullable(),
  bankAccountId: z.string().uuid(),
  paymentDate: dateStrSchema,
  amount: positiveNumberSchema,
  method: z.enum(EXPENSE_PAYMENT_METHODS),
  reference: z.string().trim().max(100).optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
});
