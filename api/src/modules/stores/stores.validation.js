import { z } from "zod";
import {
  ASSET_STATUSES,
  ITEM_TYPES,
  STOCK_ISSUE_RECIPIENTS,
} from "./stores.logic.js";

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
    message: "Quantity must be greater than zero",
  });

const dateStrSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Use YYYY-MM-DD date format");

export const createStoreSchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(120),
  location: z.string().trim().max(150).optional().nullable(),
  custodianStaffId: z.string().uuid().optional().nullable(),
});

export const createCategorySchema = z.object({
  code: z.string().trim().min(2).max(20),
  name: z.string().trim().min(2).max(100),
  defaultExpenseAccountId: z.string().uuid().optional().nullable(),
  defaultInventoryAccountId: z.string().uuid().optional().nullable(),
});

export const createItemSchema = z.object({
  sku: z.string().trim().min(2).max(40),
  name: z.string().trim().min(2).max(160),
  categoryId: z.string().uuid(),
  type: z.enum(ITEM_TYPES).default("CONSUMABLE"),
  unit: z.string().trim().min(1).max(30).default("PCS"),
  reorderLevel: moneySchema.optional().default(0),
  standardCost: moneySchema.optional().default(0),
  sellingPrice: moneySchema.optional().default(0),
  initialStoreId: z.string().uuid().optional(),
  initialQuantity: moneySchema.optional().default(0),
});

export const updateItemSchema = createItemSchema.partial().omit({
  initialStoreId: true,
  initialQuantity: true,
});

export const createStockIssueSchema = z.object({
  storeId: z.string().uuid(),
  issuedToType: z.enum(STOCK_ISSUE_RECIPIENTS),
  costCentreId: z.string().uuid().optional().nullable(),
  staffId: z.string().uuid().optional().nullable(),
  studentId: z.string().uuid().optional().nullable(),
  date: dateStrSchema,
  notes: z.string().trim().max(400).optional().nullable(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        quantity: positiveNumberSchema,
      }),
    )
    .min(1),
});

export const createStockSaleSchema = z.object({
  storeId: z.string().uuid(),
  studentId: z.string().uuid(),
  date: dateStrSchema,
  dueDate: dateStrSchema.optional().nullable(),
  notes: z.string().trim().max(400).optional().nullable(),
  lines: z
    .array(
      z.object({
        itemId: z.string().uuid(),
        quantity: positiveNumberSchema,
        unitPrice: moneySchema.optional(),
      }),
    )
    .min(1),
});

export const transferStockSchema = z.object({
  fromStoreId: z.string().uuid(),
  toStoreId: z.string().uuid(),
  itemId: z.string().uuid(),
  quantity: positiveNumberSchema,
  notes: z.string().trim().max(300).optional().nullable(),
});

export const adjustStockSchema = z.object({
  storeId: z.string().uuid(),
  itemId: z.string().uuid(),
  type: z.enum(["ADJUSTMENT", "WRITE_OFF", "RETURN"]),
  quantityDelta: z
    .union([z.number(), z.string()])
    .transform((v) => Number(v))
    .refine((v) => Number.isFinite(v) && v !== 0, {
      message: "Quantity adjustment cannot be zero",
    }),
  unitCost: moneySchema.optional(),
  reason: z.string().trim().min(3).max(300),
});

export const createStocktakeSchema = z.object({
  storeId: z.string().uuid(),
  date: dateStrSchema,
  notes: z.string().trim().max(400).optional().nullable(),
});

export const recordStocktakeCountsSchema = z.object({
  lines: z
    .array(
      z.object({
        lineId: z.string().uuid(),
        countedQty: moneySchema,
        notes: z.string().trim().max(250).optional().nullable(),
      }),
    )
    .min(1),
});

export const createReorderRequisitionSchema = z.object({
  costCentreId: z.string().uuid(),
  itemIds: z.array(z.string().uuid()).optional(),
});

export const createAssetSchema = z.object({
  assetTag: z.string().trim().min(2).max(40).optional(),
  name: z.string().trim().min(2).max(160),
  itemId: z.string().uuid().optional().nullable(),
  categoryId: z.string().uuid().optional().nullable(),
  serialNo: z.string().trim().max(100).optional().nullable(),
  purchaseDate: dateStrSchema.optional().nullable(),
  purchaseCost: moneySchema.optional().default(0),
  location: z.string().trim().max(120).optional().nullable(),
  assignedToStaffId: z.string().uuid().optional().nullable(),
  costCentreId: z.string().uuid().optional().nullable(),
  status: z.enum(ASSET_STATUSES).optional().default("IN_USE"),
  condition: z.string().trim().max(80).optional().default("Good"),
  notes: z.string().trim().max(400).optional().nullable(),
});

export const updateAssetSchema = createAssetSchema.partial();
