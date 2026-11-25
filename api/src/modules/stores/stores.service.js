import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, lte } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  accounts,
  assets,
  costCentres,
  financeSettings,
  invoices,
  itemCategories,
  items,
  requisitionLines,
  requisitions,
  staffProfiles,
  stockBalances,
  stockIssueLines,
  stockIssues,
  stockMovements,
  stockSaleLines,
  stockSales,
  stocktakeLines,
  stocktakes,
  stores,
  students,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import {
  BadRequestError,
  ConflictError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  formatCode,
  fromCents,
  toCents,
} from "../finance/finance.logic.js";
import {
  ensureFinanceBaselineInTx,
  getSystemAccount,
  nextFinanceSequence,
  postJournalEntryInTx,
} from "../finance/finance.service.js";
import { computeWeightedAverageCost } from "../procurement/procurement.logic.js";
import {
  assertSufficientStock,
  computeStocktakeVariance,
  detectLowStockItems,
} from "./stores.logic.js";

function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

export async function ensureStoresBaselineInTx(tx, schoolId) {
  await ensureFinanceBaselineInTx(tx, schoolId);
  const accRows = await tx
    .select()
    .from(accounts)
    .where(eq(accounts.schoolId, schoolId));
  const byKey = new Map(accRows.filter((a) => a.systemKey).map((a) => [a.systemKey, a.id]));

  const existingStores = await tx
    .select()
    .from(stores)
    .where(eq(stores.schoolId, schoolId));
  let storeRows = existingStores;
  if (existingStores.length === 0) {
    storeRows = await tx
      .insert(stores)
      .values([
        {
          id: randomUUID(),
          schoolId,
          code: "MAIN",
          name: "Main School Store",
          location: "Administration Block",
        },
        {
          id: randomUUID(),
          schoolId,
          code: "UNIF",
          name: "Uniform & Bookshop Store",
          location: "Accounts Wing",
        },
      ])
      .returning();
  }

  const existingCats = await tx
    .select()
    .from(itemCategories)
    .where(eq(itemCategories.schoolId, schoolId));
  let categoryRows = existingCats;
  if (existingCats.length === 0) {
    categoryRows = await tx
      .insert(itemCategories)
      .values([
        {
          id: randomUUID(),
          schoolId,
          code: "STAT",
          name: "Stationery & Learning Supplies",
          defaultExpenseAccountId: byKey.get("TEACHING_MATERIALS") || null,
          defaultInventoryAccountId: byKey.get("INVENTORY_ASSET") || null,
        },
        {
          id: randomUUID(),
          schoolId,
          code: "UNIF",
          name: "School Uniforms & Student Kit",
          defaultExpenseAccountId: byKey.get("COGS") || null,
          defaultInventoryAccountId: byKey.get("UNIFORM_STOCK") || byKey.get("INVENTORY_ASSET") || null,
        },
        {
          id: randomUUID(),
          schoolId,
          code: "FOOD",
          name: "Kitchen & Catering Supplies",
          defaultExpenseAccountId: byKey.get("CATERING_EXPENSE") || null,
          defaultInventoryAccountId: byKey.get("INVENTORY_ASSET") || null,
        },
        {
          id: randomUUID(),
          schoolId,
          code: "MAINT",
          name: "Cleaning, Lab & Maintenance",
          defaultExpenseAccountId: byKey.get("REPAIRS_EXPENSE") || null,
          defaultInventoryAccountId: byKey.get("INVENTORY_ASSET") || null,
        },
        {
          id: randomUUID(),
          schoolId,
          code: "EQUIP",
          name: "Equipment & Fixed Assets",
          defaultExpenseAccountId: byKey.get("ADMIN_EXPENSE") || null,
          defaultInventoryAccountId: byKey.get("FIXED_ASSETS") || null,
        },
      ])
      .returning();
  }

  return { stores: storeRows, categories: categoryRows };
}

export class StoresService {
  // --- Stores, Categories, Items ---

  static async listStores(schoolId) {
    const db = getDatabase();
    await db.transaction((tx) => ensureStoresBaselineInTx(tx, schoolId));
    return db
      .select({
        id: stores.id,
        code: stores.code,
        name: stores.name,
        location: stores.location,
        custodianStaffId: stores.custodianStaffId,
        custodianFirstName: staffProfiles.firstName,
        custodianLastName: staffProfiles.lastName,
        isActive: stores.isActive,
      })
      .from(stores)
      .leftJoin(staffProfiles, eq(staffProfiles.id, stores.custodianStaffId))
      .where(eq(stores.schoolId, schoolId))
      .orderBy(asc(stores.name));
  }

  static async createStore(schoolId, actor, body) {
    const db = getDatabase();
    const [created] = await db
      .insert(stores)
      .values({
        id: randomUUID(),
        schoolId,
        code: body.code.trim().toUpperCase(),
        name: body.name.trim(),
        location: body.location || null,
        custodianStaffId: body.custodianStaffId || null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Store",
      entityId: created.id,
      metadata: { code: created.code, name: created.name },
    });
    return created;
  }

  static async listCategories(schoolId) {
    const db = getDatabase();
    await db.transaction((tx) => ensureStoresBaselineInTx(tx, schoolId));
    return db
      .select()
      .from(itemCategories)
      .where(eq(itemCategories.schoolId, schoolId))
      .orderBy(asc(itemCategories.name));
  }

  static async createCategory(schoolId, actor, body) {
    const db = getDatabase();
    const [created] = await db
      .insert(itemCategories)
      .values({
        id: randomUUID(),
        schoolId,
        code: body.code.trim().toUpperCase(),
        name: body.name.trim(),
        defaultExpenseAccountId: body.defaultExpenseAccountId || null,
        defaultInventoryAccountId: body.defaultInventoryAccountId || null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "ItemCategory",
      entityId: created.id,
      metadata: { code: created.code, name: created.name },
    });
    return created;
  }

  static async listItems(schoolId, filters = {}) {
    const db = getDatabase();
    await db.transaction((tx) => ensureStoresBaselineInTx(tx, schoolId));

    const itemRows = await db
      .select({
        id: items.id,
        sku: items.sku,
        name: items.name,
        categoryId: items.categoryId,
        categoryName: itemCategories.name,
        type: items.type,
        unit: items.unit,
        reorderLevel: items.reorderLevel,
        standardCost: items.standardCost,
        sellingPrice: items.sellingPrice,
        isActive: items.isActive,
      })
      .from(items)
      .leftJoin(itemCategories, eq(itemCategories.id, items.categoryId))
      .where(eq(items.schoolId, schoolId))
      .orderBy(asc(items.name));

    const balanceRows = await db
      .select({
        itemId: stockBalances.itemId,
        storeId: stockBalances.storeId,
        storeName: stores.name,
        quantityOnHand: stockBalances.quantityOnHand,
        averageCost: stockBalances.averageCost,
      })
      .from(stockBalances)
      .leftJoin(stores, eq(stores.id, stockBalances.storeId))
      .where(eq(stockBalances.schoolId, schoolId));

    const balancesByItem = new Map();
    for (const b of balanceRows) {
      if (!balancesByItem.has(b.itemId)) balancesByItem.set(b.itemId, []);
      balancesByItem.get(b.itemId).push(b);
    }

    const enriched = itemRows
      .filter((i) => !filters.type || i.type === filters.type)
      .filter((i) => !filters.categoryId || i.categoryId === filters.categoryId)
      .map((item) => {
        const balances = balancesByItem.get(item.id) || [];
        const totalOnHand = balances.reduce(
          (acc, b) => acc + Number(b.quantityOnHand || 0),
          0,
        );
        const totalValueCents = balances.reduce(
          (acc, b) =>
            acc + Math.round(Number(b.quantityOnHand || 0) * toCents(b.averageCost)),
          0,
        );
        return {
          ...item,
          totalOnHand: totalOnHand.toFixed(2),
          stockValue: fromCents(totalValueCents),
          isLowStock:
            Number(item.reorderLevel || 0) > 0 &&
            totalOnHand <= Number(item.reorderLevel || 0),
          balances,
        };
      });

    return filters.lowStock === "true"
      ? enriched.filter((i) => i.isLowStock)
      : enriched;
  }

  static async createItem(schoolId, actor, body) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureStoresBaselineInTx(tx, schoolId);
      const [cat] = await tx
        .select()
        .from(itemCategories)
        .where(
          and(
            eq(itemCategories.id, body.categoryId),
            eq(itemCategories.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!cat) throw new NotFoundError("Item category not found.");

      const [created] = await tx
        .insert(items)
        .values({
          id: randomUUID(),
          schoolId,
          sku: body.sku.trim().toUpperCase(),
          name: body.name.trim(),
          categoryId: cat.id,
          type: body.type,
          unit: body.unit,
          reorderLevel: Number(body.reorderLevel ?? 0).toFixed(2),
          standardCost: fromCents(toCents(body.standardCost ?? 0)),
          sellingPrice: fromCents(toCents(body.sellingPrice ?? 0)),
        })
        .returning();

      if (body.initialStoreId && Number(body.initialQuantity) > 0) {
        const [store] = await tx
          .select()
          .from(stores)
          .where(
            and(eq(stores.id, body.initialStoreId), eq(stores.schoolId, schoolId)),
          )
          .limit(1);
        if (!store) throw new NotFoundError("Initial store not found.");

        const qty = Number(body.initialQuantity);
        const unitCostCents = toCents(body.standardCost ?? 0);
        await tx.insert(stockBalances).values({
          id: randomUUID(),
          schoolId,
          storeId: store.id,
          itemId: created.id,
          quantityOnHand: qty.toFixed(2),
          averageCost: fromCents(unitCostCents),
        });

        await tx.insert(stockMovements).values({
          id: randomUUID(),
          schoolId,
          storeId: store.id,
          itemId: created.id,
          type: "ADJUSTMENT",
          quantity: qty.toFixed(2),
          unitCost: fromCents(unitCostCents),
          totalCost: fromCents(Math.round(qty * unitCostCents)),
          referenceType: "OPENING_BALANCE",
          referenceId: created.id,
          performedById: actor.id,
          notes: "Initial opening stock",
        });
      }

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "InventoryItem",
        entityId: created.id,
        metadata: { sku: created.sku, name: created.name },
      });

      return created;
    });
  }

  static async updateItem(schoolId, itemId, actor, body) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(items)
      .where(and(eq(items.id, itemId), eq(items.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Inventory item not found.");

    const [updated] = await db
      .update(items)
      .set({
        name: body.name ?? existing.name,
        categoryId: body.categoryId ?? existing.categoryId,
        type: body.type ?? existing.type,
        unit: body.unit ?? existing.unit,
        reorderLevel:
          body.reorderLevel !== undefined
            ? Number(body.reorderLevel).toFixed(2)
            : existing.reorderLevel,
        standardCost:
          body.standardCost !== undefined
            ? fromCents(toCents(body.standardCost))
            : existing.standardCost,
        sellingPrice:
          body.sellingPrice !== undefined
            ? fromCents(toCents(body.sellingPrice))
            : existing.sellingPrice,
        isActive: body.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(items.id, existing.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "InventoryItem",
      entityId: updated.id,
      metadata: body,
    });
    return updated;
  }

  static async listMovements(schoolId, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(stockMovements.schoolId, schoolId)];
    if (filters.storeId) conditions.push(eq(stockMovements.storeId, filters.storeId));
    if (filters.itemId) conditions.push(eq(stockMovements.itemId, filters.itemId));
    if (filters.type) conditions.push(eq(stockMovements.type, filters.type));

    return db
      .select({
        id: stockMovements.id,
        storeId: stockMovements.storeId,
        storeName: stores.name,
        itemId: stockMovements.itemId,
        itemSku: items.sku,
        itemName: items.name,
        type: stockMovements.type,
        quantity: stockMovements.quantity,
        unitCost: stockMovements.unitCost,
        totalCost: stockMovements.totalCost,
        referenceType: stockMovements.referenceType,
        referenceId: stockMovements.referenceId,
        costCentreId: stockMovements.costCentreId,
        costCentreName: costCentres.name,
        notes: stockMovements.notes,
        journalEntryId: stockMovements.journalEntryId,
        createdAt: stockMovements.createdAt,
      })
      .from(stockMovements)
      .leftJoin(stores, eq(stores.id, stockMovements.storeId))
      .leftJoin(items, eq(items.id, stockMovements.itemId))
      .leftJoin(costCentres, eq(costCentres.id, stockMovements.costCentreId))
      .where(and(...conditions))
      .orderBy(desc(stockMovements.createdAt))
      .limit(Number(filters.limit) || 150);
  }

  // --- Stock Issues (Departments / Staff / Students) ---

  static async listIssues(schoolId) {
    const db = getDatabase();
    const issueRows = await db
      .select({
        id: stockIssues.id,
        issueNo: stockIssues.issueNo,
        storeId: stockIssues.storeId,
        storeName: stores.name,
        issuedToType: stockIssues.issuedToType,
        costCentreId: stockIssues.costCentreId,
        costCentreName: costCentres.name,
        staffId: stockIssues.staffId,
        staffFirstName: staffProfiles.firstName,
        staffLastName: staffProfiles.lastName,
        studentId: stockIssues.studentId,
        studentFirstName: students.firstName,
        studentLastName: students.lastName,
        date: stockIssues.date,
        notes: stockIssues.notes,
        journalEntryId: stockIssues.journalEntryId,
        createdAt: stockIssues.createdAt,
      })
      .from(stockIssues)
      .leftJoin(stores, eq(stores.id, stockIssues.storeId))
      .leftJoin(costCentres, eq(costCentres.id, stockIssues.costCentreId))
      .leftJoin(staffProfiles, eq(staffProfiles.id, stockIssues.staffId))
      .leftJoin(students, eq(students.id, stockIssues.studentId))
      .where(eq(stockIssues.schoolId, schoolId))
      .orderBy(desc(stockIssues.date), desc(stockIssues.createdAt));

    if (issueRows.length === 0) return [];
    const lineRows = await db
      .select({
        id: stockIssueLines.id,
        issueId: stockIssueLines.issueId,
        itemId: stockIssueLines.itemId,
        itemName: items.name,
        itemSku: items.sku,
        quantity: stockIssueLines.quantity,
        unitCost: stockIssueLines.unitCost,
        totalCost: stockIssueLines.totalCost,
      })
      .from(stockIssueLines)
      .leftJoin(items, eq(items.id, stockIssueLines.itemId))
      .where(inArray(stockIssueLines.issueId, issueRows.map((i) => i.id)));

    const byIssue = new Map();
    for (const l of lineRows) {
      if (!byIssue.has(l.issueId)) byIssue.set(l.issueId, []);
      byIssue.get(l.issueId).push(l);
    }

    return issueRows.map((r) => ({
      ...r,
      recipientName:
        r.issuedToType === "DEPARTMENT"
          ? r.costCentreName || "Department"
          : r.issuedToType === "STAFF"
            ? `${r.staffFirstName || ""} ${r.staffLastName || ""}`.trim()
            : `${r.studentFirstName || ""} ${r.studentLastName || ""}`.trim(),
      lines: byIssue.get(r.id) || [],
    }));
  }

  static async issueStock(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureStoresBaselineInTx(tx, schoolId);
      const [settings] = await tx
        .select()
        .from(financeSettings)
        .where(eq(financeSettings.schoolId, schoolId))
        .limit(1);

      const [store] = await tx
        .select()
        .from(stores)
        .where(and(eq(stores.id, body.storeId), eq(stores.schoolId, schoolId)))
        .limit(1);
      if (!store) throw new NotFoundError("Store not found.");

      const inventoryAcc = await getSystemAccount(tx, schoolId, "INVENTORY_ASSET");
      const defaultExpenseAcc = await getSystemAccount(tx, schoolId, "ADMIN_EXPENSE");

      const preparedLines = [];
      let totalIssueCents = 0;
      const expenseLinesByAccount = new Map();

      for (const l of body.lines) {
        const [item] = await tx
          .select()
          .from(items)
          .where(and(eq(items.id, l.itemId), eq(items.schoolId, schoolId)))
          .limit(1);
        if (!item) throw new NotFoundError("Inventory item not found.");

        const [cat] = await tx
          .select()
          .from(itemCategories)
          .where(eq(itemCategories.id, item.categoryId))
          .limit(1);

        const [balance] = await tx
          .select()
          .from(stockBalances)
          .where(
            and(
              eq(stockBalances.schoolId, schoolId),
              eq(stockBalances.storeId, store.id),
              eq(stockBalances.itemId, item.id),
            ),
          )
          .limit(1)
          .for("update");

        const avail = Number(balance?.quantityOnHand ?? 0);
        assertSufficientStock({
          itemName: item.name,
          availableQty: avail,
          requestedQty: l.quantity,
          allowNegativeStock: Boolean(settings?.allowNegativeStock),
        });

        const unitCostCents =
          toCents(balance?.averageCost) > 0
            ? toCents(balance.averageCost)
            : toCents(item.standardCost);
        const lineTotalCents = Math.round(Number(l.quantity) * unitCostCents);
        totalIssueCents += lineTotalCents;

        const expAccId = cat?.defaultExpenseAccountId || defaultExpenseAcc.id;
        expenseLinesByAccount.set(
          expAccId,
          (expenseLinesByAccount.get(expAccId) || 0) + lineTotalCents,
        );

        preparedLines.push({
          item,
          balance,
          avail,
          qty: Number(l.quantity),
          unitCostCents,
          lineTotalCents,
        });
      }

      const issueNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextIssueSeq",
        "ISS",
        body.date,
      );

      let journal = null;
      if (totalIssueCents > 0) {
        const jLines = [];
        for (const [accountId, cents] of expenseLinesByAccount.entries()) {
          if (cents <= 0) continue;
          jLines.push({
            accountId,
            debit: fromCents(cents),
            credit: "0.00",
            costCentreId: body.costCentreId || null,
            memo: `Stock issue ${issueNo}`,
          });
        }
        jLines.push({
          accountId: inventoryAcc.id,
          debit: "0.00",
          credit: fromCents(totalIssueCents),
          memo: `Issued from ${store.name} (${issueNo})`,
        });

        journal = await postJournalEntryInTx(
          tx,
          schoolId,
          actor,
          {
            date: body.date,
            sourceType: "STOCK_ISSUE",
            sourceId: issueNo,
            description: `Stock issue ${issueNo} (${body.issuedToType})`,
            lines: jLines,
          },
          auditCtx,
        );
      }

      const [issue] = await tx
        .insert(stockIssues)
        .values({
          id: randomUUID(),
          schoolId,
          issueNo,
          storeId: store.id,
          issuedToType: body.issuedToType,
          costCentreId: body.costCentreId || null,
          staffId: body.staffId || null,
          studentId: body.studentId || null,
          date: body.date,
          notes: body.notes || null,
          issuedById: actor.id,
          journalEntryId: journal?.id || null,
        })
        .returning();

      for (const pl of preparedLines) {
        await tx.insert(stockIssueLines).values({
          id: randomUUID(),
          schoolId,
          issueId: issue.id,
          itemId: pl.item.id,
          quantity: pl.qty.toFixed(2),
          unitCost: fromCents(pl.unitCostCents),
          totalCost: fromCents(pl.lineTotalCents),
        });

        if (pl.balance) {
          await tx
            .update(stockBalances)
            .set({
              quantityOnHand: (pl.avail - pl.qty).toFixed(2),
              updatedAt: new Date(),
            })
            .where(eq(stockBalances.id, pl.balance.id));
        } else {
          await tx.insert(stockBalances).values({
            id: randomUUID(),
            schoolId,
            storeId: store.id,
            itemId: pl.item.id,
            quantityOnHand: (-pl.qty).toFixed(2),
            averageCost: fromCents(pl.unitCostCents),
          });
        }

        await tx.insert(stockMovements).values({
          id: randomUUID(),
          schoolId,
          storeId: store.id,
          itemId: pl.item.id,
          type: "ISSUE",
          quantity: (-pl.qty).toFixed(2),
          unitCost: fromCents(pl.unitCostCents),
          totalCost: fromCents(pl.lineTotalCents),
          referenceType: "STOCK_ISSUE",
          referenceId: issue.id,
          costCentreId: body.costCentreId || null,
          performedById: actor.id,
          notes: body.notes || `Issued via ${issueNo}`,
          journalEntryId: journal?.id || null,
        });
      }

      await recordAudit({
        action: "STOCK_MOVEMENT",
        actorId: actor.id,
        schoolId,
        entityType: "StockIssue",
        entityId: issue.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { issueNo, totalCost: fromCents(totalIssueCents) },
      });

      return { ...issue, journalEntry: journal };
    });
  }

  // --- Student Uniform / Item Sales (creates Fees Invoice + deducts stock + GL) ---

  static async listSales(schoolId) {
    const db = getDatabase();
    const saleRows = await db
      .select({
        id: stockSales.id,
        saleNo: stockSales.saleNo,
        storeId: stockSales.storeId,
        storeName: stores.name,
        studentId: stockSales.studentId,
        studentFirstName: students.firstName,
        studentLastName: students.lastName,
        admissionNumber: students.admissionNumber,
        invoiceId: stockSales.invoiceId,
        invoiceNumber: invoices.invoiceNumber,
        invoiceStatus: invoices.status,
        date: stockSales.date,
        totalAmount: stockSales.totalAmount,
        totalCost: stockSales.totalCost,
        notes: stockSales.notes,
        journalEntryId: stockSales.journalEntryId,
        createdAt: stockSales.createdAt,
      })
      .from(stockSales)
      .leftJoin(stores, eq(stores.id, stockSales.storeId))
      .leftJoin(students, eq(students.id, stockSales.studentId))
      .leftJoin(invoices, eq(invoices.id, stockSales.invoiceId))
      .where(eq(stockSales.schoolId, schoolId))
      .orderBy(desc(stockSales.date), desc(stockSales.createdAt));

    if (saleRows.length === 0) return [];
    const lineRows = await db
      .select({
        id: stockSaleLines.id,
        saleId: stockSaleLines.saleId,
        itemId: stockSaleLines.itemId,
        itemName: items.name,
        quantity: stockSaleLines.quantity,
        unitPrice: stockSaleLines.unitPrice,
        unitCost: stockSaleLines.unitCost,
        lineTotal: stockSaleLines.lineTotal,
      })
      .from(stockSaleLines)
      .leftJoin(items, eq(items.id, stockSaleLines.itemId))
      .where(inArray(stockSaleLines.saleId, saleRows.map((s) => s.id)));

    const bySale = new Map();
    for (const l of lineRows) {
      if (!bySale.has(l.saleId)) bySale.set(l.saleId, []);
      bySale.get(l.saleId).push(l);
    }

    return saleRows.map((s) => ({
      ...s,
      studentName: `${s.studentFirstName || ""} ${s.studentLastName || ""}`.trim(),
      lines: bySale.get(s.id) || [],
    }));
  }

  static async sellItemsToStudent(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureStoresBaselineInTx(tx, schoolId);
      const [settings] = await tx
        .select()
        .from(financeSettings)
        .where(eq(financeSettings.schoolId, schoolId))
        .limit(1);

      const [store] = await tx
        .select()
        .from(stores)
        .where(and(eq(stores.id, body.storeId), eq(stores.schoolId, schoolId)))
        .limit(1);
      if (!store) throw new NotFoundError("Store not found.");

      const [student] = await tx
        .select()
        .from(students)
        .where(and(eq(students.id, body.studentId), eq(students.schoolId, schoolId)))
        .limit(1);
      if (!student) throw new NotFoundError("Student not found.");

      const prepared = [];
      let totalSaleCents = 0;
      let totalCostCents = 0;

      for (const l of body.lines) {
        const [item] = await tx
          .select()
          .from(items)
          .where(and(eq(items.id, l.itemId), eq(items.schoolId, schoolId)))
          .limit(1);
        if (!item) throw new NotFoundError("Item not found.");

        const [balance] = await tx
          .select()
          .from(stockBalances)
          .where(
            and(
              eq(stockBalances.schoolId, schoolId),
              eq(stockBalances.storeId, store.id),
              eq(stockBalances.itemId, item.id),
            ),
          )
          .limit(1)
          .for("update");

        const avail = Number(balance?.quantityOnHand ?? 0);
        assertSufficientStock({
          itemName: item.name,
          availableQty: avail,
          requestedQty: l.quantity,
          allowNegativeStock: Boolean(settings?.allowNegativeStock),
        });

        const unitPriceCents =
          l.unitPrice !== undefined ? toCents(l.unitPrice) : toCents(item.sellingPrice);
        if (unitPriceCents <= 0) {
          throw new BadRequestError(`Item "${item.name}" requires a positive selling price.`);
        }
        const unitCostCents =
          toCents(balance?.averageCost) > 0
            ? toCents(balance.averageCost)
            : toCents(item.standardCost);

        const qty = Number(l.quantity);
        const lineTotalCents = Math.round(qty * unitPriceCents);
        const lineCostCents = Math.round(qty * unitCostCents);

        totalSaleCents += lineTotalCents;
        totalCostCents += lineCostCents;

        prepared.push({
          item,
          balance,
          avail,
          qty,
          unitPriceCents,
          unitCostCents,
          lineTotalCents,
          lineCostCents,
        });
      }

      const saleNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextSaleSeq",
        "SAL",
        body.date,
      );
      const invoiceNumber = `INV-UNI-${saleNo.slice(4)}`;
      const invoiceId = randomUUID();

      const [createdInvoice] = await tx
        .insert(invoices)
        .values({
          id: invoiceId,
          schoolId,
          studentId: student.id,
          invoiceNumber,
          amount: fromCents(totalSaleCents),
          amountPaid: "0.00",
          balance: fromCents(totalSaleCents),
          dueDate: body.dueDate || body.date,
          status: "UNPAID",
          issuedAt: new Date(`${body.date}T12:00:00.000Z`),
        })
        .returning();

      const receivableAcc = await getSystemAccount(tx, schoolId, "FEES_RECEIVABLE");
      const uniformIncomeAcc = await getSystemAccount(tx, schoolId, "UNIFORM_SALES_INCOME");
      const journalLinesInput = [
        {
          accountId: receivableAcc.id,
          debit: fromCents(totalSaleCents),
          credit: "0.00",
          memo: `Uniform/shop invoice ${invoiceNumber} (${student.firstName} ${student.lastName})`,
        },
        {
          accountId: uniformIncomeAcc.id,
          debit: "0.00",
          credit: fromCents(totalSaleCents),
          memo: `Uniform & shop sale ${saleNo}`,
        },
      ];

      if (totalCostCents > 0) {
        const cogsAcc = await getSystemAccount(tx, schoolId, "COGS");
        const invAcc = await getSystemAccount(tx, schoolId, "INVENTORY_ASSET");
        journalLinesInput.push(
          {
            accountId: cogsAcc.id,
            debit: fromCents(totalCostCents),
            credit: "0.00",
            memo: `COGS ${saleNo}`,
          },
          {
            accountId: invAcc.id,
            debit: "0.00",
            credit: fromCents(totalCostCents),
            memo: `Stock issued for ${saleNo}`,
          },
        );
      }

      const journal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: body.date,
          sourceType: "STOCK_SALE",
          sourceId: saleNo,
          description: `Uniform/shop sale ${saleNo} -> Invoice ${invoiceNumber}`,
          lines: journalLinesInput,
        },
        auditCtx,
      );

      const [sale] = await tx
        .insert(stockSales)
        .values({
          id: randomUUID(),
          schoolId,
          saleNo,
          storeId: store.id,
          studentId: student.id,
          invoiceId: createdInvoice.id,
          date: body.date,
          totalAmount: fromCents(totalSaleCents),
          totalCost: fromCents(totalCostCents),
          notes: body.notes || null,
          soldById: actor.id,
          journalEntryId: journal.id,
        })
        .returning();

      for (const pl of prepared) {
        await tx.insert(stockSaleLines).values({
          id: randomUUID(),
          schoolId,
          saleId: sale.id,
          itemId: pl.item.id,
          quantity: pl.qty.toFixed(2),
          unitPrice: fromCents(pl.unitPriceCents),
          unitCost: fromCents(pl.unitCostCents),
          lineTotal: fromCents(pl.lineTotalCents),
        });

        if (pl.balance) {
          await tx
            .update(stockBalances)
            .set({
              quantityOnHand: (pl.avail - pl.qty).toFixed(2),
              updatedAt: new Date(),
            })
            .where(eq(stockBalances.id, pl.balance.id));
        } else {
          await tx.insert(stockBalances).values({
            id: randomUUID(),
            schoolId,
            storeId: store.id,
            itemId: pl.item.id,
            quantityOnHand: (-pl.qty).toFixed(2),
            averageCost: fromCents(pl.unitCostCents),
          });
        }

        await tx.insert(stockMovements).values({
          id: randomUUID(),
          schoolId,
          storeId: store.id,
          itemId: pl.item.id,
          type: "SALE",
          quantity: (-pl.qty).toFixed(2),
          unitCost: fromCents(pl.unitCostCents),
          totalCost: fromCents(pl.lineCostCents),
          referenceType: "STOCK_SALE",
          referenceId: sale.id,
          performedById: actor.id,
          notes: `Sold to ${student.firstName} ${student.lastName} (${invoiceNumber})`,
          journalEntryId: journal.id,
        });
      }

      await recordAudit({
        action: "INVOICE_ISSUED",
        actorId: actor.id,
        schoolId,
        entityType: "StockSale",
        entityId: sale.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: {
          saleNo,
          invoiceId: createdInvoice.id,
          invoiceNumber,
          totalAmount: sale.totalAmount,
        },
      });

      return { ...sale, invoice: createdInvoice, journalEntry: journal };
    });
  }

  // --- Transfers & Adjustments / Write-offs ---

  static async transferStock(schoolId, actor, body) {
    if (body.fromStoreId === body.toStoreId) {
      throw new BadRequestError("Source and destination stores must be different.");
    }
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [settings] = await tx
        .select()
        .from(financeSettings)
        .where(eq(financeSettings.schoolId, schoolId))
        .limit(1);

      const [item] = await tx
        .select()
        .from(items)
        .where(and(eq(items.id, body.itemId), eq(items.schoolId, schoolId)))
        .limit(1);
      if (!item) throw new NotFoundError("Item not found.");

      const [fromBal] = await tx
        .select()
        .from(stockBalances)
        .where(
          and(
            eq(stockBalances.schoolId, schoolId),
            eq(stockBalances.storeId, body.fromStoreId),
            eq(stockBalances.itemId, item.id),
          ),
        )
        .limit(1)
        .for("update");

      const fromAvail = Number(fromBal?.quantityOnHand ?? 0);
      assertSufficientStock({
        itemName: item.name,
        availableQty: fromAvail,
        requestedQty: body.quantity,
        allowNegativeStock: Boolean(settings?.allowNegativeStock),
      });

      const unitCost =
        toCents(fromBal?.averageCost) > 0 ? fromBal.averageCost : item.standardCost;
      const qty = Number(body.quantity);
      const totalCost = fromCents(Math.round(qty * toCents(unitCost)));

      if (fromBal) {
        await tx
          .update(stockBalances)
          .set({ quantityOnHand: (fromAvail - qty).toFixed(2), updatedAt: new Date() })
          .where(eq(stockBalances.id, fromBal.id));
      }

      const [toBal] = await tx
        .select()
        .from(stockBalances)
        .where(
          and(
            eq(stockBalances.schoolId, schoolId),
            eq(stockBalances.storeId, body.toStoreId),
            eq(stockBalances.itemId, item.id),
          ),
        )
        .limit(1)
        .for("update");

      const wac = computeWeightedAverageCost({
        currentQty: toBal?.quantityOnHand ?? 0,
        currentAvgCost: toBal?.averageCost ?? 0,
        receivedQty: qty,
        receivedUnitCost: unitCost,
      });

      if (toBal) {
        await tx
          .update(stockBalances)
          .set({
            quantityOnHand: wac.quantityOnHand,
            averageCost: wac.averageCost,
            updatedAt: new Date(),
          })
          .where(eq(stockBalances.id, toBal.id));
      } else {
        await tx.insert(stockBalances).values({
          id: randomUUID(),
          schoolId,
          storeId: body.toStoreId,
          itemId: item.id,
          quantityOnHand: wac.quantityOnHand,
          averageCost: wac.averageCost,
        });
      }

      const refId = randomUUID();
      await tx.insert(stockMovements).values([
        {
          id: randomUUID(),
          schoolId,
          storeId: body.fromStoreId,
          itemId: item.id,
          type: "TRANSFER_OUT",
          quantity: (-qty).toFixed(2),
          unitCost,
          totalCost,
          referenceType: "STORE_TRANSFER",
          referenceId: refId,
          performedById: actor.id,
          notes: body.notes || "Inter-store transfer out",
        },
        {
          id: randomUUID(),
          schoolId,
          storeId: body.toStoreId,
          itemId: item.id,
          type: "TRANSFER_IN",
          quantity: qty.toFixed(2),
          unitCost,
          totalCost,
          referenceType: "STORE_TRANSFER",
          referenceId: refId,
          performedById: actor.id,
          notes: body.notes || "Inter-store transfer in",
        },
      ]);

      return { transferId: refId, quantity: qty.toFixed(2), unitCost, totalCost };
    });
  }

  static async adjustStock(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureStoresBaselineInTx(tx, schoolId);
      const [settings] = await tx
        .select()
        .from(financeSettings)
        .where(eq(financeSettings.schoolId, schoolId))
        .limit(1);

      const [item] = await tx
        .select()
        .from(items)
        .where(and(eq(items.id, body.itemId), eq(items.schoolId, schoolId)))
        .limit(1);
      if (!item) throw new NotFoundError("Item not found.");

      const [balance] = await tx
        .select()
        .from(stockBalances)
        .where(
          and(
            eq(stockBalances.schoolId, schoolId),
            eq(stockBalances.storeId, body.storeId),
            eq(stockBalances.itemId, item.id),
          ),
        )
        .limit(1)
        .for("update");

      const avail = Number(balance?.quantityOnHand ?? 0);
      const rawDelta = Number(body.quantityDelta);
      const delta = body.type === "WRITE_OFF" ? -Math.abs(rawDelta) : rawDelta;

      if (delta < 0) {
        assertSufficientStock({
          itemName: item.name,
          availableQty: avail,
          requestedQty: Math.abs(delta),
          allowNegativeStock: Boolean(settings?.allowNegativeStock),
        });
      }

      const unitCostCents =
        body.unitCost !== undefined
          ? toCents(body.unitCost)
          : toCents(balance?.averageCost) > 0
            ? toCents(balance.averageCost)
            : toCents(item.standardCost);

      const valueCents = Math.round(Math.abs(delta) * unitCostCents);

      if (balance) {
        await tx
          .update(stockBalances)
          .set({
            quantityOnHand: (avail + delta).toFixed(2),
            updatedAt: new Date(),
          })
          .where(eq(stockBalances.id, balance.id));
      } else {
        await tx.insert(stockBalances).values({
          id: randomUUID(),
          schoolId,
          storeId: body.storeId,
          itemId: item.id,
          quantityOnHand: (avail + delta).toFixed(2),
          averageCost: fromCents(unitCostCents),
        });
      }

      let journal = null;
      if (valueCents > 0) {
        const invAcc = await getSystemAccount(tx, schoolId, "INVENTORY_ASSET");
        const shrinkAcc = await getSystemAccount(tx, schoolId, "STOCK_SHRINKAGE");
        const isReduction = delta < 0;
        journal = await postJournalEntryInTx(
          tx,
          schoolId,
          actor,
          {
            date: todayDateStr(),
            sourceType: body.type === "WRITE_OFF" ? "WRITE_OFF" : "ADJUSTMENT",
            sourceId: item.id,
            description: `Stock ${body.type.toLowerCase()} (${item.name}): ${body.reason}`,
            lines: [
              {
                accountId: isReduction ? shrinkAcc.id : invAcc.id,
                debit: fromCents(valueCents),
                credit: "0.00",
                memo: body.reason,
              },
              {
                accountId: isReduction ? invAcc.id : shrinkAcc.id,
                debit: "0.00",
                credit: fromCents(valueCents),
                memo: body.reason,
              },
            ],
          },
          auditCtx,
        );
      }

      const [movement] = await tx
        .insert(stockMovements)
        .values({
          id: randomUUID(),
          schoolId,
          storeId: body.storeId,
          itemId: item.id,
          type: body.type,
          quantity: delta.toFixed(2),
          unitCost: fromCents(unitCostCents),
          totalCost: fromCents(valueCents),
          referenceType: body.type,
          referenceId: item.id,
          performedById: actor.id,
          notes: body.reason,
          journalEntryId: journal?.id || null,
        })
        .returning();

      return { movement, journalEntry: journal };
    });
  }

  // --- Stocktakes ---

  static async listStocktakes(schoolId) {
    const db = getDatabase();
    const list = await db
      .select({
        id: stocktakes.id,
        stocktakeNo: stocktakes.stocktakeNo,
        storeId: stocktakes.storeId,
        storeName: stores.name,
        date: stocktakes.date,
        status: stocktakes.status,
        notes: stocktakes.notes,
        postedAt: stocktakes.postedAt,
        journalEntryId: stocktakes.journalEntryId,
      })
      .from(stocktakes)
      .leftJoin(stores, eq(stores.id, stocktakes.storeId))
      .where(eq(stocktakes.schoolId, schoolId))
      .orderBy(desc(stocktakes.date), desc(stocktakes.createdAt));

    if (list.length === 0) return [];
    const lines = await db
      .select({
        id: stocktakeLines.id,
        stocktakeId: stocktakeLines.stocktakeId,
        itemId: stocktakeLines.itemId,
        itemSku: items.sku,
        itemName: items.name,
        systemQty: stocktakeLines.systemQty,
        countedQty: stocktakeLines.countedQty,
        varianceQty: stocktakeLines.varianceQty,
        unitCost: stocktakeLines.unitCost,
        varianceValue: stocktakeLines.varianceValue,
        notes: stocktakeLines.notes,
      })
      .from(stocktakeLines)
      .leftJoin(items, eq(items.id, stocktakeLines.itemId))
      .where(inArray(stocktakeLines.stocktakeId, list.map((s) => s.id)));

    const bySt = new Map();
    for (const l of lines) {
      if (!bySt.has(l.stocktakeId)) bySt.set(l.stocktakeId, []);
      bySt.get(l.stocktakeId).push(l);
    }

    return list.map((s) => ({ ...s, lines: bySt.get(s.id) || [] }));
  }

  static async createStocktake(schoolId, actor, body) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureStoresBaselineInTx(tx, schoolId);
      const [store] = await tx
        .select()
        .from(stores)
        .where(and(eq(stores.id, body.storeId), eq(stores.schoolId, schoolId)))
        .limit(1);
      if (!store) throw new NotFoundError("Store not found.");

      const balances = await tx
        .select()
        .from(stockBalances)
        .where(and(eq(stockBalances.schoolId, schoolId), eq(stockBalances.storeId, store.id)));
      const allItems = await tx.select().from(items).where(eq(items.schoolId, schoolId));
      const balMap = new Map(balances.map((b) => [b.itemId, b]));

      const stocktakeNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextStocktakeSeq",
        "STK",
        body.date,
      );

      const [st] = await tx
        .insert(stocktakes)
        .values({
          id: randomUUID(),
          schoolId,
          stocktakeNo,
          storeId: store.id,
          date: body.date,
          status: "OPEN",
          notes: body.notes || null,
          createdById: actor.id,
        })
        .returning();

      let lines = [];
      if (allItems.length > 0) {
        lines = await tx
          .insert(stocktakeLines)
          .values(
            allItems.map((it) => {
              const bal = balMap.get(it.id);
              return {
                id: randomUUID(),
                schoolId,
                stocktakeId: st.id,
                itemId: it.id,
                systemQty: bal ? bal.quantityOnHand : "0.00",
                unitCost:
                  bal && toCents(bal.averageCost) > 0
                    ? bal.averageCost
                    : it.standardCost,
              };
            }),
          )
          .returning();
      }

      return { ...st, lines };
    });
  }

  static async recordStocktakeCounts(schoolId, stocktakeId, body) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [st] = await tx
        .select()
        .from(stocktakes)
        .where(and(eq(stocktakes.id, stocktakeId), eq(stocktakes.schoolId, schoolId)))
        .limit(1);
      if (!st) throw new NotFoundError("Stocktake not found.");
      if (st.status === "POSTED") {
        throw new ConflictError("Posted stocktakes cannot be modified.");
      }

      const existingLines = await tx
        .select()
        .from(stocktakeLines)
        .where(eq(stocktakeLines.stocktakeId, st.id));
      const lineMap = new Map(existingLines.map((l) => [l.id, l]));

      for (const input of body.lines) {
        const line = lineMap.get(input.lineId);
        if (!line) throw new NotFoundError("Stocktake line not found.");
        const variance = computeStocktakeVariance({
          systemQty: line.systemQty,
          countedQty: input.countedQty,
          unitCost: line.unitCost,
        });
        await tx
          .update(stocktakeLines)
          .set({
            countedQty: Number(input.countedQty).toFixed(2),
            varianceQty: variance.varianceQty,
            varianceValue: variance.varianceValue,
            notes: input.notes ?? line.notes,
          })
          .where(eq(stocktakeLines.id, line.id));
      }

      const [updated] = await tx
        .update(stocktakes)
        .set({ status: "COUNTED", updatedAt: new Date() })
        .where(eq(stocktakes.id, st.id))
        .returning();

      const updatedLines = await tx
        .select()
        .from(stocktakeLines)
        .where(eq(stocktakeLines.stocktakeId, st.id));

      return { ...updated, lines: updatedLines };
    });
  }

  static async postStocktake(schoolId, stocktakeId, actor, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureStoresBaselineInTx(tx, schoolId);
      const [st] = await tx
        .select()
        .from(stocktakes)
        .where(and(eq(stocktakes.id, stocktakeId), eq(stocktakes.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!st) throw new NotFoundError("Stocktake not found.");
      if (st.status === "POSTED") {
        throw new ConflictError("Stocktake has already been posted.");
      }

      const lines = await tx
        .select()
        .from(stocktakeLines)
        .where(eq(stocktakeLines.stocktakeId, st.id));

      let netVarianceCents = 0;
      const adjustedLines = [];

      for (const line of lines) {
        if (line.countedQty === null || line.countedQty === undefined) continue;
        const vQty = Number(line.varianceQty ?? 0);
        if (Math.abs(vQty) < 0.001) continue;
        netVarianceCents += toCents(line.varianceValue);
        adjustedLines.push(line);
      }

      let journal = null;
      if (netVarianceCents !== 0) {
        const invAcc = await getSystemAccount(tx, schoolId, "INVENTORY_ASSET");
        const shrinkAcc = await getSystemAccount(tx, schoolId, "STOCK_SHRINKAGE");
        const absAmount = fromCents(Math.abs(netVarianceCents));
        const isSurplus = netVarianceCents > 0;

        journal = await postJournalEntryInTx(
          tx,
          schoolId,
          actor,
          {
            date: st.date,
            sourceType: "STOCKTAKE",
            sourceId: st.stocktakeNo,
            description: `Stocktake variance adjustment ${st.stocktakeNo}`,
            lines: [
              {
                accountId: isSurplus ? invAcc.id : shrinkAcc.id,
                debit: absAmount,
                credit: "0.00",
                memo: `Stocktake ${st.stocktakeNo}`,
              },
              {
                accountId: isSurplus ? shrinkAcc.id : invAcc.id,
                debit: "0.00",
                credit: absAmount,
                memo: `Stocktake ${st.stocktakeNo}`,
              },
            ],
          },
          auditCtx,
        );
      }

      for (const line of adjustedLines) {
        const vQty = Number(line.varianceQty);
        const [bal] = await tx
          .select()
          .from(stockBalances)
          .where(
            and(
              eq(stockBalances.schoolId, schoolId),
              eq(stockBalances.storeId, st.storeId),
              eq(stockBalances.itemId, line.itemId),
            ),
          )
          .limit(1);

        if (bal) {
          await tx
            .update(stockBalances)
            .set({ quantityOnHand: line.countedQty, updatedAt: new Date() })
            .where(eq(stockBalances.id, bal.id));
        } else {
          await tx.insert(stockBalances).values({
            id: randomUUID(),
            schoolId,
            storeId: st.storeId,
            itemId: line.itemId,
            quantityOnHand: line.countedQty,
            averageCost: line.unitCost,
          });
        }

        await tx.insert(stockMovements).values({
          id: randomUUID(),
          schoolId,
          storeId: st.storeId,
          itemId: line.itemId,
          type: "ADJUSTMENT",
          quantity: vQty.toFixed(2),
          unitCost: line.unitCost,
          totalCost: fromCents(Math.abs(toCents(line.varianceValue))),
          referenceType: "STOCKTAKE",
          referenceId: st.id,
          performedById: actor.id,
          notes: `Stocktake ${st.stocktakeNo} count variance`,
          journalEntryId: journal?.id || null,
        });
      }

      const [updated] = await tx
        .update(stocktakes)
        .set({
          status: "POSTED",
          postedById: actor.id,
          postedAt: new Date(),
          journalEntryId: journal?.id || null,
          updatedAt: new Date(),
        })
        .where(eq(stocktakes.id, st.id))
        .returning();

      await recordAudit({
        action: "STOCKTAKE_POSTED",
        actorId: actor.id,
        schoolId,
        entityType: "Stocktake",
        entityId: updated.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: {
          stocktakeNo: updated.stocktakeNo,
          netVariance: fromCents(netVarianceCents),
        },
      });

      return { ...updated, journalEntry: journal };
    });
  }

  // --- Reorder Alerts & Draft Requisition ---

  static async getReorderAlerts(schoolId) {
    const allItems = await StoresService.listItems(schoolId);
    return detectLowStockItems(allItems);
  }

  static async createDraftRequisitionFromAlerts(schoolId, actor, body) {
    const alerts = await StoresService.getReorderAlerts(schoolId);
    const chosen = body.itemIds?.length
      ? alerts.filter((a) => body.itemIds.includes(a.id))
      : alerts;
    if (chosen.length === 0) {
      throw new ConflictError("No low-stock items available to reorder.");
    }

    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const reqNo = await nextFinanceSequence(tx, schoolId, "nextReqSeq", "REQ");
      let totalEstimateCents = 0;

      const linePayloads = chosen.map((item) => {
        const qty = Math.max(1, Math.ceil(Number(item.suggestedReorderQty || 1)));
        const costCents = toCents(item.standardCost);
        totalEstimateCents += qty * costCents;
        return {
          id: randomUUID(),
          schoolId,
          itemId: item.id,
          description: `Reorder: ${item.name} (${item.sku})`,
          quantity: qty.toFixed(2),
          unit: item.unit || "PCS",
          estimatedUnitCost: fromCents(costCents),
        };
      });

      const [reqRow] = await tx
        .insert(requisitions)
        .values({
          id: randomUUID(),
          schoolId,
          reqNo,
          costCentreId: body.costCentreId,
          requestedById: actor.id,
          justification: `Automated stock reorder replenishment (${chosen.length} low-stock items)`,
          totalEstimate: fromCents(totalEstimateCents),
          status: "DRAFT",
        })
        .returning();

      const lines = await tx
        .insert(requisitionLines)
        .values(linePayloads.map((l) => ({ ...l, requisitionId: reqRow.id })))
        .returning();

      return { ...reqRow, lines };
    });
  }

  // --- Asset Register ---

  static async listAssets(schoolId, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(assets.schoolId, schoolId)];
    if (filters.status) conditions.push(eq(assets.status, filters.status));
    if (filters.assignedToStaffId) {
      conditions.push(eq(assets.assignedToStaffId, filters.assignedToStaffId));
    }

    const rows = await db
      .select({
        id: assets.id,
        assetTag: assets.assetTag,
        name: assets.name,
        itemId: assets.itemId,
        categoryId: assets.categoryId,
        categoryName: itemCategories.name,
        serialNo: assets.serialNo,
        purchaseDate: assets.purchaseDate,
        purchaseCost: assets.purchaseCost,
        location: assets.location,
        assignedToStaffId: assets.assignedToStaffId,
        staffFirstName: staffProfiles.firstName,
        staffLastName: staffProfiles.lastName,
        costCentreId: assets.costCentreId,
        costCentreName: costCentres.name,
        status: assets.status,
        condition: assets.condition,
        notes: assets.notes,
        createdAt: assets.createdAt,
      })
      .from(assets)
      .leftJoin(itemCategories, eq(itemCategories.id, assets.categoryId))
      .leftJoin(staffProfiles, eq(staffProfiles.id, assets.assignedToStaffId))
      .leftJoin(costCentres, eq(costCentres.id, assets.costCentreId))
      .where(and(...conditions))
      .orderBy(asc(assets.assetTag));

    return rows.map((r) => ({
      ...r,
      assignedToStaffName:
        r.staffFirstName || r.staffLastName
          ? `${r.staffFirstName || ""} ${r.staffLastName || ""}`.trim()
          : null,
    }));
  }

  static async createAsset(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const assetTag =
        body.assetTag?.trim().toUpperCase() ||
        (await nextFinanceSequence(tx, schoolId, "nextAssetSeq", "AST", body.purchaseDate));

      const [created] = await tx
        .insert(assets)
        .values({
          id: randomUUID(),
          schoolId,
          assetTag,
          name: body.name,
          itemId: body.itemId || null,
          categoryId: body.categoryId || null,
          serialNo: body.serialNo || null,
          purchaseDate: body.purchaseDate || null,
          purchaseCost: fromCents(toCents(body.purchaseCost ?? 0)),
          location: body.location || null,
          assignedToStaffId: body.assignedToStaffId || null,
          costCentreId: body.costCentreId || null,
          status: body.status || "IN_USE",
          condition: body.condition || "Good",
          notes: body.notes || null,
        })
        .returning();

      await recordAudit({
        action: "ASSET_CHANGE",
        actorId: actor.id,
        schoolId,
        entityType: "Asset",
        entityId: created.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { assetTag, name: created.name, status: created.status },
      });

      return created;
    });
  }

  static async updateAsset(schoolId, assetId, actor, body, auditCtx) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(assets)
      .where(and(eq(assets.id, assetId), eq(assets.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Asset not found.");

    const [updated] = await db
      .update(assets)
      .set({
        name: body.name ?? existing.name,
        location: body.location !== undefined ? body.location : existing.location,
        assignedToStaffId:
          body.assignedToStaffId !== undefined
            ? body.assignedToStaffId
            : existing.assignedToStaffId,
        costCentreId:
          body.costCentreId !== undefined ? body.costCentreId : existing.costCentreId,
        status: body.status ?? existing.status,
        condition: body.condition ?? existing.condition,
        notes: body.notes !== undefined ? body.notes : existing.notes,
        updatedAt: new Date(),
      })
      .where(eq(assets.id, existing.id))
      .returning();

    await recordAudit({
      action: "ASSET_CHANGE",
      actorId: actor.id,
      schoolId,
      entityType: "Asset",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: body,
    });
    return updated;
  }

  // --- Stores Reports ---

  static async stockValuationReport(schoolId) {
    const allItems = await StoresService.listItems(schoolId);
    let totalValueCents = 0;
    const rows = allItems.map((i) => {
      const valCents = toCents(i.stockValue);
      totalValueCents += valCents;
      return i;
    });
    return {
      totalItems: rows.length,
      totalValuation: fromCents(totalValueCents),
      items: rows,
    };
  }

  static async usageByDepartmentReport(schoolId) {
    const db = getDatabase();
    const movements = await db
      .select({
        costCentreId: stockMovements.costCentreId,
        costCentreName: costCentres.name,
        quantity: stockMovements.quantity,
        totalCost: stockMovements.totalCost,
      })
      .from(stockMovements)
      .leftJoin(costCentres, eq(costCentres.id, stockMovements.costCentreId))
      .where(
        and(eq(stockMovements.schoolId, schoolId), eq(stockMovements.type, "ISSUE")),
      );

    const grouped = new Map();
    for (const m of movements) {
      const key = m.costCentreId || "UNASSIGNED";
      const cur = grouped.get(key) || {
        costCentreId: m.costCentreId,
        costCentreName: m.costCentreName || "Unassigned",
        issueCount: 0,
        totalQuantity: 0,
        totalCostCents: 0,
      };
      cur.issueCount += 1;
      cur.totalQuantity += Math.abs(Number(m.quantity || 0));
      cur.totalCostCents += toCents(m.totalCost);
      grouped.set(key, cur);
    }

    return Array.from(grouped.values()).map((g) => ({
      costCentreId: g.costCentreId,
      costCentreName: g.costCentreName,
      issueCount: g.issueCount,
      totalQuantity: g.totalQuantity.toFixed(2),
      totalCost: fromCents(g.totalCostCents),
    }));
  }

  static async slowMoversReport(schoolId, days = 90) {
    const db = getDatabase();
    const cutoff = new Date(Date.now() - Number(days) * 24 * 60 * 60 * 1000);
    const allItems = await StoresService.listItems(schoolId);
    const recentMovements = await db
      .select({ itemId: stockMovements.itemId })
      .from(stockMovements)
      .where(
        and(
          eq(stockMovements.schoolId, schoolId),
          inArray(stockMovements.type, ["ISSUE", "SALE"]),
          gte(stockMovements.createdAt, cutoff),
        ),
      );
    const activeSet = new Set(recentMovements.map((m) => m.itemId));
    return allItems.filter(
      (i) => Number(i.totalOnHand || 0) > 0 && !activeSet.has(i.id),
    );
  }
}
