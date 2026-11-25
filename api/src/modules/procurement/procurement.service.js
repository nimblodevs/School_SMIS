import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, inArray, sql } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  costCentres,
  financeSettings,
  goodsReceiptLines,
  goodsReceipts,
  items,
  purchaseOrderLines,
  purchaseOrders,
  requisitionLines,
  requisitions,
  staffProfiles,
  stockBalances,
  stockMovements,
  stores,
  supplierInvoices,
  supplierPayments,
  suppliers,
  users,
} from "../../db/schema.js";
import { recordAudit } from "../../shared/audit.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
  NotFoundError,
} from "../../shared/errors/AppError.js";
import {
  assertTwoPersonSoD,
  decryptSecretValue,
  determineApprovalTier,
  encryptSecretValue,
  fromCents,
  maskAccountNumber,
  toCents,
} from "../finance/finance.logic.js";
import {
  FinanceService,
  ensureFinanceBaselineInTx,
  getSystemAccount,
  nextFinanceSequence,
  postJournalEntryInTx,
} from "../finance/finance.service.js";
import {
  assertSupplierActive,
  computeWeightedAverageCost,
  evaluateThreeWayMatch,
} from "./procurement.logic.js";

function sanitizeSupplier(row, revealBank = false) {
  const { bankAccountEncrypted, ...rest } = row;
  return {
    ...rest,
    bankAccountMasked: maskAccountNumber(row.bankAccountLast4),
    ...(revealBank && bankAccountEncrypted
      ? { bankAccountNumber: decryptSecretValue(bankAccountEncrypted) }
      : {}),
  };
}

export class ProcurementService {
  // --- Suppliers ---

  static async listSuppliers(schoolId, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(suppliers.schoolId, schoolId)];
    if (filters.status) conditions.push(eq(suppliers.status, filters.status));

    const rows = await db
      .select()
      .from(suppliers)
      .where(and(...conditions))
      .orderBy(asc(suppliers.name));
    return rows.map((r) => sanitizeSupplier(r, false));
  }

  static async getSupplier(schoolId, supplierId, actor, revealBank = false, auditCtx = {}) {
    const db = getDatabase();
    const [row] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.schoolId, schoolId)))
      .limit(1);
    if (!row) throw new NotFoundError("Supplier not found.");

    if (revealBank) {
      await recordAudit({
        action: "STATUTORY_VIEW",
        actorId: actor.id,
        schoolId,
        entityType: "SupplierBankAccount",
        entityId: row.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { supplierCode: row.code, supplierName: row.name },
      });
    }

    return sanitizeSupplier(row, revealBank);
  }

  static async createSupplier(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    const code =
      body.code?.trim().toUpperCase() ||
      `SUP-${String(Date.now()).slice(-5)}`;
    const rawAcc = body.bankAccountNumber?.trim() || null;

    const [created] = await db
      .insert(suppliers)
      .values({
        id: randomUUID(),
        schoolId,
        code,
        name: body.name,
        contactPerson: body.contactPerson || null,
        phone: body.phone || null,
        email: body.email || null,
        kraPin: body.kraPin || null,
        category: body.category || null,
        paymentTerms: body.paymentTerms || "Net 30",
        bankName: body.bankName || null,
        bankBranch: body.bankBranch || null,
        bankAccountName: body.bankAccountName || null,
        bankAccountEncrypted: rawAcc ? encryptSecretValue(rawAcc) : null,
        bankAccountLast4: rawAcc ? rawAcc.slice(-4) : null,
        mpesaPaybill: body.mpesaPaybill || null,
        notes: body.notes || null,
      })
      .returning();

    await recordAudit({
      action: rawAcc ? "SUPPLIER_BANK_CHANGE" : "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "Supplier",
      entityId: created.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { code: created.code, name: created.name },
    });

    return sanitizeSupplier(created, false);
  }

  static async updateSupplier(schoolId, supplierId, actor, body, auditCtx) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Supplier not found.");

    const rawAcc = body.bankAccountNumber?.trim();
    const updates = {
      name: body.name ?? existing.name,
      contactPerson: body.contactPerson !== undefined ? body.contactPerson : existing.contactPerson,
      phone: body.phone !== undefined ? body.phone : existing.phone,
      email: body.email !== undefined ? body.email : existing.email,
      kraPin: body.kraPin !== undefined ? body.kraPin : existing.kraPin,
      category: body.category !== undefined ? body.category : existing.category,
      paymentTerms: body.paymentTerms !== undefined ? body.paymentTerms : existing.paymentTerms,
      bankName: body.bankName !== undefined ? body.bankName : existing.bankName,
      bankBranch: body.bankBranch !== undefined ? body.bankBranch : existing.bankBranch,
      bankAccountName:
        body.bankAccountName !== undefined ? body.bankAccountName : existing.bankAccountName,
      mpesaPaybill: body.mpesaPaybill !== undefined ? body.mpesaPaybill : existing.mpesaPaybill,
      notes: body.notes !== undefined ? body.notes : existing.notes,
      updatedAt: new Date(),
    };

    const bankChanged =
      Boolean(rawAcc) ||
      (body.bankName !== undefined && body.bankName !== existing.bankName) ||
      (body.mpesaPaybill !== undefined && body.mpesaPaybill !== existing.mpesaPaybill);

    if (rawAcc) {
      updates.bankAccountEncrypted = encryptSecretValue(rawAcc);
      updates.bankAccountLast4 = rawAcc.slice(-4);
    }

    const [updated] = await db
      .update(suppliers)
      .set(updates)
      .where(eq(suppliers.id, existing.id))
      .returning();

    await recordAudit({
      action: bankChanged ? "SUPPLIER_BANK_CHANGE" : "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Supplier",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { bankChanged, code: updated.code },
    });

    return sanitizeSupplier(updated, false);
  }

  static async setSupplierBlockStatus(schoolId, supplierId, actor, blocked, reason, auditCtx) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(suppliers)
      .where(and(eq(suppliers.id, supplierId), eq(suppliers.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Supplier not found.");

    const [updated] = await db
      .update(suppliers)
      .set({
        status: blocked ? "BLOCKED" : "ACTIVE",
        blockReason: blocked ? reason : null,
        updatedAt: new Date(),
      })
      .where(eq(suppliers.id, existing.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "Supplier",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { status: updated.status, reason: reason || null },
    });

    return sanitizeSupplier(updated, false);
  }

  // --- Requisitions ---

  static async listRequisitions(schoolId, actor, filters = {}) {
    const db = getDatabase();
    const canSeeAll =
      ["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR", "BRANCH_ADMIN"].includes(actor.role) ||
      (actor.role === "STAFF" && actor.modulePermissions?.includes("PROCUREMENT"));

    const conditions = [eq(requisitions.schoolId, schoolId)];
    if (filters.status) conditions.push(eq(requisitions.status, filters.status));
    if (!canSeeAll && filters.scope !== "hod") {
      conditions.push(eq(requisitions.requestedById, actor.id));
    }

    const rows = await db
      .select({
        id: requisitions.id,
        reqNo: requisitions.reqNo,
        costCentreId: requisitions.costCentreId,
        costCentreName: costCentres.name,
        requestedById: requisitions.requestedById,
        requestedByName: users.fullName,
        requiredDate: requisitions.requiredDate,
        justification: requisitions.justification,
        totalEstimate: requisitions.totalEstimate,
        status: requisitions.status,
        hodApprovedAt: requisitions.hodApprovedAt,
        financeApprovedAt: requisitions.financeApprovedAt,
        rejectionReason: requisitions.rejectionReason,
        budgetWarning: requisitions.budgetWarning,
        createdAt: requisitions.createdAt,
      })
      .from(requisitions)
      .leftJoin(costCentres, eq(costCentres.id, requisitions.costCentreId))
      .leftJoin(users, eq(users.id, requisitions.requestedById))
      .where(and(...conditions))
      .orderBy(desc(requisitions.createdAt));

    if (rows.length === 0) return [];
    const lines = await db
      .select({
        id: requisitionLines.id,
        requisitionId: requisitionLines.requisitionId,
        itemId: requisitionLines.itemId,
        itemSku: items.sku,
        description: requisitionLines.description,
        quantity: requisitionLines.quantity,
        unit: requisitionLines.unit,
        estimatedUnitCost: requisitionLines.estimatedUnitCost,
        accountId: requisitionLines.accountId,
        notes: requisitionLines.notes,
      })
      .from(requisitionLines)
      .leftJoin(items, eq(items.id, requisitionLines.itemId))
      .where(inArray(requisitionLines.requisitionId, rows.map((r) => r.id)));

    const byReq = new Map();
    for (const l of lines) {
      if (!byReq.has(l.requisitionId)) byReq.set(l.requisitionId, []);
      byReq.get(l.requisitionId).push(l);
    }

    return rows.map((r) => ({ ...r, lines: byReq.get(r.id) || [] }));
  }

  static async createRequisition(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const [cc] = await tx
        .select()
        .from(costCentres)
        .where(and(eq(costCentres.id, body.costCentreId), eq(costCentres.schoolId, schoolId)))
        .limit(1);
      if (!cc) throw new NotFoundError("Cost centre not found.");

      const [staffProfile] = await tx
        .select({ id: staffProfiles.id })
        .from(staffProfiles)
        .where(
          and(eq(staffProfiles.schoolId, schoolId), eq(staffProfiles.userId, actor.id)),
        )
        .limit(1);

      let totalEstimateCents = 0;
      for (const l of body.lines) {
        totalEstimateCents += Math.round(Number(l.quantity) * toCents(l.estimatedUnitCost));
      }

      const defaultAcc = await getSystemAccount(tx, schoolId, "ADMIN_EXPENSE");
      const firstAccountId = body.lines[0]?.accountId || defaultAcc.id;
      const budgetCheck = await FinanceService.checkBudgetImpact(tx, schoolId, {
        accountId: firstAccountId,
        costCentreId: body.costCentreId,
        date: body.requiredDate || new Date().toISOString().slice(0, 10),
        amount: fromCents(totalEstimateCents),
      });
      if (budgetCheck.blocked) {
        throw new ConflictError(budgetCheck.warning || "Blocked by strict budget control.");
      }

      const reqNo = await nextFinanceSequence(tx, schoolId, "nextReqSeq", "REQ");
      const [reqRow] = await tx
        .insert(requisitions)
        .values({
          id: randomUUID(),
          schoolId,
          reqNo,
          costCentreId: cc.id,
          requestedByStaffId: staffProfile?.id || null,
          requestedById: actor.id,
          requiredDate: body.requiredDate || null,
          justification: body.justification,
          totalEstimate: fromCents(totalEstimateCents),
          status: body.submitImmediately ? "SUBMITTED" : "DRAFT",
          budgetWarning: budgetCheck.warning,
        })
        .returning();

      const insertedLines = await tx
        .insert(requisitionLines)
        .values(
          body.lines.map((l) => ({
            id: randomUUID(),
            schoolId,
            requisitionId: reqRow.id,
            itemId: l.itemId || null,
            description: l.description,
            quantity: Number(l.quantity).toFixed(2),
            unit: l.unit || "PCS",
            estimatedUnitCost: fromCents(toCents(l.estimatedUnitCost)),
            accountId: l.accountId || firstAccountId,
            notes: l.notes || null,
          })),
        )
        .returning();

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "Requisition",
        entityId: reqRow.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { reqNo, totalEstimate: reqRow.totalEstimate, status: reqRow.status },
      });

      return { ...reqRow, lines: insertedLines, budgetCheck };
    });
  }

  static async submitRequisition(schoolId, reqId, actor) {
    const db = getDatabase();
    const [reqRow] = await db
      .select()
      .from(requisitions)
      .where(and(eq(requisitions.id, reqId), eq(requisitions.schoolId, schoolId)))
      .limit(1);
    if (!reqRow) throw new NotFoundError("Requisition not found.");
    if (!["DRAFT", "REJECTED"].includes(reqRow.status)) {
      throw new ConflictError(`Cannot submit requisition in status ${reqRow.status}.`);
    }
    const [updated] = await db
      .update(requisitions)
      .set({ status: "SUBMITTED", rejectionReason: null, updatedAt: new Date() })
      .where(eq(requisitions.id, reqRow.id))
      .returning();
    return updated;
  }

  static async approveRequisitionStage(schoolId, reqId, actor, stage, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [reqRow] = await tx
        .select()
        .from(requisitions)
        .where(and(eq(requisitions.id, reqId), eq(requisitions.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!reqRow) throw new NotFoundError("Requisition not found.");

      assertTwoPersonSoD(reqRow.requestedById, actor.id, "approve");

      if (stage === "HOD") {
        if (reqRow.status !== "SUBMITTED") {
          throw new ConflictError("Requisition must be SUBMITTED before HOD approval.");
        }
        const [updated] = await tx
          .update(requisitions)
          .set({
            status: "HOD_APPROVED",
            hodApprovedById: actor.id,
            hodApprovedAt: new Date(),
            updatedAt: new Date(),
          })
          .where(eq(requisitions.id, reqRow.id))
          .returning();

        await recordAudit({
          action: "REQUISITION_DECISION",
          actorId: actor.id,
          schoolId,
          entityType: "Requisition",
          entityId: updated.id,
          ipAddress: auditCtx.ipAddress,
          userAgent: auditCtx.userAgent,
          metadata: { stage: "HOD_APPROVED" },
        });
        return updated;
      }

      // Finance approval can follow HOD_APPROVED or SUBMITTED (fast-track by Bursar/Admin)
      if (!["SUBMITTED", "HOD_APPROVED"].includes(reqRow.status)) {
        throw new ConflictError(
          `Requisition in status ${reqRow.status} cannot be Finance-approved.`,
        );
      }

      const [updated] = await tx
        .update(requisitions)
        .set({
          status: "APPROVED",
          financeApprovedById: actor.id,
          financeApprovedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(requisitions.id, reqRow.id))
        .returning();

      await recordAudit({
        action: "REQUISITION_DECISION",
        actorId: actor.id,
        schoolId,
        entityType: "Requisition",
        entityId: updated.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { stage: "APPROVED" },
      });
      return updated;
    });
  }

  static async rejectRequisition(schoolId, reqId, actor, reason, auditCtx) {
    const db = getDatabase();
    const [reqRow] = await db
      .select()
      .from(requisitions)
      .where(and(eq(requisitions.id, reqId), eq(requisitions.schoolId, schoolId)))
      .limit(1);
    if (!reqRow) throw new NotFoundError("Requisition not found.");
    if (!["SUBMITTED", "HOD_APPROVED"].includes(reqRow.status)) {
      throw new ConflictError("Only submitted requisitions can be rejected.");
    }

    const [updated] = await db
      .update(requisitions)
      .set({
        status: "REJECTED",
        rejectionReason: reason,
        updatedAt: new Date(),
      })
      .where(eq(requisitions.id, reqRow.id))
      .returning();

    await recordAudit({
      action: "REQUISITION_DECISION",
      actorId: actor.id,
      schoolId,
      entityType: "Requisition",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { stage: "REJECTED", reason },
    });
    return updated;
  }

  // --- Purchase Orders ---

  static async listPurchaseOrders(schoolId, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(purchaseOrders.schoolId, schoolId)];
    if (filters.status) conditions.push(eq(purchaseOrders.status, filters.status));

    const pos = await db
      .select({
        id: purchaseOrders.id,
        poNo: purchaseOrders.poNo,
        supplierId: purchaseOrders.supplierId,
        supplierName: suppliers.name,
        supplierCode: suppliers.code,
        requisitionId: purchaseOrders.requisitionId,
        costCentreId: purchaseOrders.costCentreId,
        costCentreName: costCentres.name,
        orderDate: purchaseOrders.orderDate,
        expectedDate: purchaseOrders.expectedDate,
        status: purchaseOrders.status,
        totalAmount: purchaseOrders.totalAmount,
        quotationRef: purchaseOrders.quotationRef,
        quotationNotes: purchaseOrders.quotationNotes,
        quotationUrl: purchaseOrders.quotationUrl,
        terms: purchaseOrders.terms,
        createdById: purchaseOrders.createdById,
        approvedById: purchaseOrders.approvedById,
        approvedAt: purchaseOrders.approvedAt,
        sentAt: purchaseOrders.sentAt,
        createdAt: purchaseOrders.createdAt,
      })
      .from(purchaseOrders)
      .leftJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
      .leftJoin(costCentres, eq(costCentres.id, purchaseOrders.costCentreId))
      .where(and(...conditions))
      .orderBy(desc(purchaseOrders.orderDate), desc(purchaseOrders.createdAt));

    if (pos.length === 0) return [];
    const lines = await db
      .select({
        id: purchaseOrderLines.id,
        poId: purchaseOrderLines.poId,
        itemId: purchaseOrderLines.itemId,
        itemSku: items.sku,
        description: purchaseOrderLines.description,
        quantity: purchaseOrderLines.quantity,
        receivedQty: purchaseOrderLines.receivedQty,
        unitCost: purchaseOrderLines.unitCost,
        accountId: purchaseOrderLines.accountId,
      })
      .from(purchaseOrderLines)
      .leftJoin(items, eq(items.id, purchaseOrderLines.itemId))
      .where(inArray(purchaseOrderLines.poId, pos.map((p) => p.id)));

    const byPo = new Map();
    for (const l of lines) {
      if (!byPo.has(l.poId)) byPo.set(l.poId, []);
      byPo.get(l.poId).push(l);
    }

    return pos.map((p) => ({ ...p, lines: byPo.get(p.id) || [] }));
  }

  static async createPurchaseOrder(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const [sup] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.id, body.supplierId), eq(suppliers.schoolId, schoolId)))
        .limit(1);
      if (!sup) throw new NotFoundError("Supplier not found.");
      assertSupplierActive(sup);

      if (body.requisitionId) {
        const [reqRow] = await tx
          .select()
          .from(requisitions)
          .where(
            and(
              eq(requisitions.id, body.requisitionId),
              eq(requisitions.schoolId, schoolId),
            ),
          )
          .limit(1);
        if (!reqRow) throw new NotFoundError("Linked requisition not found.");
        if (!["APPROVED", "ORDERED"].includes(reqRow.status)) {
          throw new ConflictError("Requisition must be APPROVED before generating a PO.");
        }
        await tx
          .update(requisitions)
          .set({ status: "ORDERED", updatedAt: new Date() })
          .where(eq(requisitions.id, reqRow.id));
      }

      let totalCents = 0;
      for (const l of body.lines) {
        totalCents += Math.round(Number(l.quantity) * toCents(l.unitCost));
      }

      const poNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextPoSeq",
        "PO",
        body.orderDate,
      );

      const [po] = await tx
        .insert(purchaseOrders)
        .values({
          id: randomUUID(),
          schoolId,
          poNo,
          supplierId: sup.id,
          requisitionId: body.requisitionId || null,
          costCentreId: body.costCentreId || null,
          orderDate: body.orderDate,
          expectedDate: body.expectedDate || null,
          status: "DRAFT",
          totalAmount: fromCents(totalCents),
          quotationRef: body.quotationRef || null,
          quotationNotes: body.quotationNotes || null,
          quotationUrl: body.quotationUrl || null,
          terms: body.terms || sup.paymentTerms || null,
          createdById: actor.id,
        })
        .returning();

      const insertedLines = await tx
        .insert(purchaseOrderLines)
        .values(
          body.lines.map((l) => ({
            id: randomUUID(),
            schoolId,
            poId: po.id,
            itemId: l.itemId || null,
            description: l.description,
            quantity: Number(l.quantity).toFixed(2),
            receivedQty: "0.00",
            unitCost: fromCents(toCents(l.unitCost)),
            accountId: l.accountId || null,
          })),
        )
        .returning();

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "PurchaseOrder",
        entityId: po.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { poNo, supplierId: sup.id, totalAmount: po.totalAmount },
      });

      return { ...po, lines: insertedLines };
    });
  }

  static async approvePurchaseOrder(schoolId, poId, actor, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const { settings } = await ensureFinanceBaselineInTx(tx, schoolId);
      const [po] = await tx
        .select()
        .from(purchaseOrders)
        .where(and(eq(purchaseOrders.id, poId), eq(purchaseOrders.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!po) throw new NotFoundError("Purchase order not found.");
      if (po.status !== "DRAFT") {
        throw new ConflictError("Only DRAFT purchase orders can be approved.");
      }

      assertTwoPersonSoD(po.createdById, actor.id, "approve");

      const tier = determineApprovalTier(po.totalAmount, settings);
      if (
        tier === "PRINCIPAL" &&
        !["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(actor.role)
      ) {
        throw new ForbiddenError(
          `Purchase orders above ${settings.bursarApprovalLimit} require Principal/Manager/Admin approval.`,
        );
      }
      if (tier === "BOARD" && !["ADMIN", "SUPER_ADMIN"].includes(actor.role)) {
        throw new ForbiddenError(
          `Purchase orders above ${settings.principalApprovalLimit} require Admin/Board-level approval.`,
        );
      }

      const [updated] = await tx
        .update(purchaseOrders)
        .set({
          status: "APPROVED",
          approvedById: actor.id,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(purchaseOrders.id, po.id))
        .returning();

      await recordAudit({
        action: "PO_APPROVED",
        actorId: actor.id,
        schoolId,
        entityType: "PurchaseOrder",
        entityId: updated.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { poNo: updated.poNo, totalAmount: updated.totalAmount, tier },
      });

      return updated;
    });
  }

  static async sendPurchaseOrder(schoolId, poId, actor) {
    const db = getDatabase();
    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.id, poId), eq(purchaseOrders.schoolId, schoolId)))
      .limit(1);
    if (!po) throw new NotFoundError("Purchase order not found.");
    if (po.status !== "APPROVED") {
      throw new ConflictError("Purchase order must be APPROVED before sending.");
    }
    const [updated] = await db
      .update(purchaseOrders)
      .set({ status: "SENT", sentAt: new Date(), updatedAt: new Date() })
      .where(eq(purchaseOrders.id, po.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PurchaseOrder",
      entityId: updated.id,
      metadata: { action: "SENT", poNo: updated.poNo },
    });
    return updated;
  }

  static async cancelPurchaseOrder(schoolId, poId, actor) {
    const db = getDatabase();
    const [po] = await db
      .select()
      .from(purchaseOrders)
      .where(and(eq(purchaseOrders.id, poId), eq(purchaseOrders.schoolId, schoolId)))
      .limit(1);
    if (!po) throw new NotFoundError("Purchase order not found.");
    if (["PARTIALLY_RECEIVED", "RECEIVED"].includes(po.status)) {
      throw new ConflictError("Cannot cancel a purchase order that has received goods.");
    }
    const [updated] = await db
      .update(purchaseOrders)
      .set({ status: "CANCELLED", updatedAt: new Date() })
      .where(eq(purchaseOrders.id, po.id))
      .returning();
    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "PurchaseOrder",
      entityId: updated.id,
      metadata: { action: "CANCELLED", poNo: updated.poNo },
    });
    return updated;
  }

  // --- Goods Receipts ---

  static async listGoodsReceipts(schoolId) {
    const db = getDatabase();
    const grns = await db
      .select({
        id: goodsReceipts.id,
        grnNo: goodsReceipts.grnNo,
        poId: goodsReceipts.poId,
        poNo: purchaseOrders.poNo,
        supplierName: suppliers.name,
        storeId: goodsReceipts.storeId,
        storeName: stores.name,
        receivedDate: goodsReceipts.receivedDate,
        deliveryNoteNo: goodsReceipts.deliveryNoteNo,
        notes: goodsReceipts.notes,
        journalEntryId: goodsReceipts.journalEntryId,
        createdAt: goodsReceipts.createdAt,
      })
      .from(goodsReceipts)
      .leftJoin(purchaseOrders, eq(purchaseOrders.id, goodsReceipts.poId))
      .leftJoin(suppliers, eq(suppliers.id, purchaseOrders.supplierId))
      .leftJoin(stores, eq(stores.id, goodsReceipts.storeId))
      .where(eq(goodsReceipts.schoolId, schoolId))
      .orderBy(desc(goodsReceipts.receivedDate), desc(goodsReceipts.createdAt));

    if (grns.length === 0) return [];
    const lines = await db
      .select()
      .from(goodsReceiptLines)
      .where(inArray(goodsReceiptLines.grnId, grns.map((g) => g.id)));

    const byGrn = new Map();
    for (const l of lines) {
      if (!byGrn.has(l.grnId)) byGrn.set(l.grnId, []);
      byGrn.get(l.grnId).push(l);
    }

    return grns.map((g) => {
      const gLines = byGrn.get(g.id) || [];
      const totalCents = gLines.reduce(
        (acc, l) => acc + Math.round(Number(l.qtyReceived) * toCents(l.unitCost)),
        0,
      );
      return { ...g, totalValue: fromCents(totalCents), lines: gLines };
    });
  }

  static async receiveGoods(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const [po] = await tx
        .select()
        .from(purchaseOrders)
        .where(and(eq(purchaseOrders.id, body.poId), eq(purchaseOrders.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!po) throw new NotFoundError("Purchase order not found.");
      if (!["APPROVED", "SENT", "PARTIALLY_RECEIVED"].includes(po.status)) {
        throw new ConflictError(
          `Cannot receive goods for purchase order in status ${po.status}.`,
        );
      }

      const [store] = await tx
        .select()
        .from(stores)
        .where(and(eq(stores.id, body.storeId), eq(stores.schoolId, schoolId)))
        .limit(1);
      if (!store) throw new NotFoundError("Destination store not found.");

      const poLines = await tx
        .select()
        .from(purchaseOrderLines)
        .where(eq(purchaseOrderLines.poId, po.id));
      const poLineMap = new Map(poLines.map((l) => [l.id, l]));

      let totalReceiptCents = 0;
      const receiptLineValues = [];

      for (const lineInput of body.lines) {
        const poLine = poLineMap.get(lineInput.poLineId);
        if (!poLine) throw new NotFoundError("PO line not found on this order.");
        const qtyRecv = Number(lineInput.qtyReceived) || 0;
        const qtyRej = Number(lineInput.qtyRejected) || 0;
        if (qtyRecv <= 0 && qtyRej <= 0) continue;

        const ordered = Number(poLine.quantity);
        const alreadyReceived = Number(poLine.receivedQty);
        if (alreadyReceived + qtyRecv > ordered + 0.001) {
          throw new ConflictError(
            `Received quantity for "${poLine.description}" exceeds remaining PO balance.`,
          );
        }

        const unitCostCents = toCents(poLine.unitCost);
        totalReceiptCents += Math.round(qtyRecv * unitCostCents);

        receiptLineValues.push({
          poLine,
          qtyRecv,
          qtyRej,
          rejectionReason: lineInput.rejectionReason || null,
          unitCostCents,
        });
      }

      if (receiptLineValues.length === 0) {
        throw new BadRequestError("At least one received or rejected quantity must be greater than zero.");
      }

      const grnNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextGrnSeq",
        "GRN",
        body.receivedDate,
      );

      let journal = null;
      if (totalReceiptCents > 0) {
        const inventoryAcc = await getSystemAccount(tx, schoolId, "INVENTORY_ASSET");
        const grniAcc = await getSystemAccount(tx, schoolId, "GRNI");
        journal = await postJournalEntryInTx(
          tx,
          schoolId,
          actor,
          {
            date: body.receivedDate,
            sourceType: "GOODS_RECEIPT",
            sourceId: grnNo,
            description: `Goods receipt ${grnNo} against ${po.poNo}`,
            lines: [
              {
                accountId: inventoryAcc.id,
                debit: fromCents(totalReceiptCents),
                credit: "0.00",
                costCentreId: po.costCentreId,
                memo: `Stock received (${grnNo})`,
              },
              {
                accountId: grniAcc.id,
                debit: "0.00",
                credit: fromCents(totalReceiptCents),
                memo: `GRNI accrual (${po.poNo})`,
              },
            ],
          },
          auditCtx,
        );
      }

      const [grn] = await tx
        .insert(goodsReceipts)
        .values({
          id: randomUUID(),
          schoolId,
          grnNo,
          poId: po.id,
          storeId: store.id,
          receivedDate: body.receivedDate,
          deliveryNoteNo: body.deliveryNoteNo || null,
          notes: body.notes || null,
          receivedById: actor.id,
          journalEntryId: journal?.id || null,
        })
        .returning();

      for (const row of receiptLineValues) {
        await tx.insert(goodsReceiptLines).values({
          id: randomUUID(),
          schoolId,
          grnId: grn.id,
          poLineId: row.poLine.id,
          itemId: row.poLine.itemId,
          description: row.poLine.description,
          qtyReceived: row.qtyRecv.toFixed(2),
          qtyRejected: row.qtyRej.toFixed(2),
          unitCost: fromCents(row.unitCostCents),
          rejectionReason: row.rejectionReason,
        });

        await tx
          .update(purchaseOrderLines)
          .set({
            receivedQty: (Number(row.poLine.receivedQty) + row.qtyRecv).toFixed(2),
          })
          .where(eq(purchaseOrderLines.id, row.poLine.id));

        if (row.poLine.itemId && row.qtyRecv > 0) {
          const [balance] = await tx
            .select()
            .from(stockBalances)
            .where(
              and(
                eq(stockBalances.schoolId, schoolId),
                eq(stockBalances.storeId, store.id),
                eq(stockBalances.itemId, row.poLine.itemId),
              ),
            )
            .limit(1)
            .for("update");

          const wac = computeWeightedAverageCost({
            currentQty: balance?.quantityOnHand ?? 0,
            currentAvgCost: balance?.averageCost ?? 0,
            receivedQty: row.qtyRecv,
            receivedUnitCost: fromCents(row.unitCostCents),
          });

          if (balance) {
            await tx
              .update(stockBalances)
              .set({
                quantityOnHand: wac.quantityOnHand,
                averageCost: wac.averageCost,
                updatedAt: new Date(),
              })
              .where(eq(stockBalances.id, balance.id));
          } else {
            await tx.insert(stockBalances).values({
              id: randomUUID(),
              schoolId,
              storeId: store.id,
              itemId: row.poLine.itemId,
              quantityOnHand: wac.quantityOnHand,
              averageCost: wac.averageCost,
            });
          }

          await tx.insert(stockMovements).values({
            id: randomUUID(),
            schoolId,
            storeId: store.id,
            itemId: row.poLine.itemId,
            type: "RECEIPT",
            quantity: row.qtyRecv.toFixed(2),
            unitCost: fromCents(row.unitCostCents),
            totalCost: fromCents(Math.round(row.qtyRecv * row.unitCostCents)),
            referenceType: "GOODS_RECEIPT",
            referenceId: grn.id,
            costCentreId: po.costCentreId,
            performedById: actor.id,
            notes: `GRN ${grnNo} (${po.poNo})`,
            journalEntryId: journal?.id || null,
          });
        }
      }

      const refreshedLines = await tx
        .select()
        .from(purchaseOrderLines)
        .where(eq(purchaseOrderLines.poId, po.id));
      const allReceived = refreshedLines.every(
        (l) => Number(l.receivedQty) >= Number(l.quantity) - 0.001,
      );

      await tx
        .update(purchaseOrders)
        .set({
          status: allReceived ? "RECEIVED" : "PARTIALLY_RECEIVED",
          updatedAt: new Date(),
        })
        .where(eq(purchaseOrders.id, po.id));

      await recordAudit({
        action: "GOODS_RECEIVED",
        actorId: actor.id,
        schoolId,
        entityType: "GoodsReceipt",
        entityId: grn.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { grnNo, poNo: po.poNo, totalValue: fromCents(totalReceiptCents) },
      });

      return { ...grn, journalEntry: journal };
    });
  }

  // --- Supplier Invoices & Payments ---

  static async listSupplierInvoices(schoolId, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(supplierInvoices.schoolId, schoolId)];
    if (filters.status) conditions.push(eq(supplierInvoices.status, filters.status));

    return db
      .select({
        id: supplierInvoices.id,
        invoiceNo: supplierInvoices.invoiceNo,
        supplierInvoiceNo: supplierInvoices.supplierInvoiceNo,
        supplierId: supplierInvoices.supplierId,
        supplierName: suppliers.name,
        poId: supplierInvoices.poId,
        poNo: purchaseOrders.poNo,
        grnId: supplierInvoices.grnId,
        grnNo: goodsReceipts.grnNo,
        invoiceDate: supplierInvoices.invoiceDate,
        dueDate: supplierInvoices.dueDate,
        subtotalAmount: supplierInvoices.subtotalAmount,
        vatAmount: supplierInvoices.vatAmount,
        withholdingTaxAmount: supplierInvoices.withholdingTaxAmount,
        totalAmount: supplierInvoices.totalAmount,
        amountPaid: supplierInvoices.amountPaid,
        status: supplierInvoices.status,
        matchStatus: supplierInvoices.matchStatus,
        matchNotes: supplierInvoices.matchNotes,
        journalEntryId: supplierInvoices.journalEntryId,
        createdAt: supplierInvoices.createdAt,
      })
      .from(supplierInvoices)
      .leftJoin(suppliers, eq(suppliers.id, supplierInvoices.supplierId))
      .leftJoin(purchaseOrders, eq(purchaseOrders.id, supplierInvoices.poId))
      .leftJoin(goodsReceipts, eq(goodsReceipts.id, supplierInvoices.grnId))
      .where(and(...conditions))
      .orderBy(desc(supplierInvoices.invoiceDate), desc(supplierInvoices.createdAt));
  }

  static async createSupplierInvoice(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const [sup] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.id, body.supplierId), eq(suppliers.schoolId, schoolId)))
        .limit(1);
      if (!sup) throw new NotFoundError("Supplier not found.");

      let poTotal = null;
      let grnTotal = null;

      if (body.poId) {
        const [po] = await tx
          .select()
          .from(purchaseOrders)
          .where(and(eq(purchaseOrders.id, body.poId), eq(purchaseOrders.schoolId, schoolId)))
          .limit(1);
        if (!po) throw new NotFoundError("Purchase order not found.");
        poTotal = po.totalAmount;
      }

      if (body.grnId) {
        const [grn] = await tx
          .select()
          .from(goodsReceipts)
          .where(and(eq(goodsReceipts.id, body.grnId), eq(goodsReceipts.schoolId, schoolId)))
          .limit(1);
        if (!grn) throw new NotFoundError("Goods receipt not found.");
        const grnLines = await tx
          .select()
          .from(goodsReceiptLines)
          .where(eq(goodsReceiptLines.grnId, grn.id));
        const grnCents = grnLines.reduce(
          (acc, l) => acc + Math.round(Number(l.qtyReceived) * toCents(l.unitCost)),
          0,
        );
        grnTotal = fromCents(grnCents);
      }

      const subtotalCents = toCents(body.subtotalAmount);
      const vatCents = toCents(body.vatAmount ?? 0);
      const whtCents = toCents(body.withholdingTaxAmount ?? 0);
      const grossCents = subtotalCents + vatCents;
      const netPayableCents = grossCents - whtCents;
      if (netPayableCents <= 0) {
        throw new BadRequestError("Net payable amount after withholding tax must be positive.");
      }

      const matchResult = evaluateThreeWayMatch({
        poTotal,
        grnTotal,
        invoiceSubtotal: fromCents(subtotalCents),
      });

      const invoiceNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextSupplierInvSeq",
        "SINV",
        body.invoiceDate,
      );

      const grniAcc = await getSystemAccount(tx, schoolId, "GRNI");
      const apAcc = await getSystemAccount(tx, schoolId, "ACCOUNTS_PAYABLE");
      const debitAccId = body.grnId
        ? grniAcc.id
        : body.expenseAccountId || (await getSystemAccount(tx, schoolId, "ADMIN_EXPENSE")).id;

      const journalLinesInput = [
        {
          accountId: debitAccId,
          debit: fromCents(subtotalCents),
          credit: "0.00",
          memo: `${sup.name} Inv ${body.supplierInvoiceNo}`,
        },
      ];
      if (vatCents > 0) {
        const vatAcc = await getSystemAccount(tx, schoolId, "VAT_INPUT");
        journalLinesInput.push({
          accountId: vatAcc.id,
          debit: fromCents(vatCents),
          credit: "0.00",
          memo: `VAT Input ${body.supplierInvoiceNo}`,
        });
      }
      journalLinesInput.push({
        accountId: apAcc.id,
        debit: "0.00",
        credit: fromCents(netPayableCents),
        memo: `Payable to ${sup.name}`,
      });
      if (whtCents > 0) {
        const whtAcc = await getSystemAccount(tx, schoolId, "WHT_PAYABLE");
        journalLinesInput.push({
          accountId: whtAcc.id,
          debit: "0.00",
          credit: fromCents(whtCents),
          memo: `Withholding tax ${body.supplierInvoiceNo}`,
        });
      }

      const journal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: body.invoiceDate,
          sourceType: "SUPPLIER_INVOICE",
          sourceId: invoiceNo,
          description: `Supplier invoice ${invoiceNo} (${sup.name} #${body.supplierInvoiceNo})`,
          lines: journalLinesInput,
        },
        auditCtx,
      );

      const [created] = await tx
        .insert(supplierInvoices)
        .values({
          id: randomUUID(),
          schoolId,
          invoiceNo,
          supplierInvoiceNo: body.supplierInvoiceNo,
          supplierId: sup.id,
          poId: body.poId || null,
          grnId: body.grnId || null,
          invoiceDate: body.invoiceDate,
          dueDate: body.dueDate,
          subtotalAmount: fromCents(subtotalCents),
          vatAmount: fromCents(vatCents),
          withholdingTaxAmount: fromCents(whtCents),
          totalAmount: fromCents(netPayableCents),
          amountPaid: "0.00",
          status: "UNPAID",
          matchStatus: matchResult.matchStatus,
          matchNotes: matchResult.notes,
          createdById: actor.id,
          approvedById: actor.id,
          approvedAt: new Date(),
          journalEntryId: journal.id,
        })
        .returning();

      await recordAudit({
        action: "SUPPLIER_INVOICE_POSTED",
        actorId: actor.id,
        schoolId,
        entityType: "SupplierInvoice",
        entityId: created.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: {
          invoiceNo,
          supplierId: sup.id,
          totalAmount: created.totalAmount,
          matchStatus: created.matchStatus,
        },
      });

      return { ...created, journalEntry: journal };
    });
  }

  static async listSupplierPayments(schoolId) {
    const db = getDatabase();
    return db
      .select({
        id: supplierPayments.id,
        paymentNo: supplierPayments.paymentNo,
        supplierId: supplierPayments.supplierId,
        supplierName: suppliers.name,
        supplierInvoiceId: supplierPayments.supplierInvoiceId,
        invoiceNo: supplierInvoices.invoiceNo,
        bankAccountId: supplierPayments.bankAccountId,
        paymentDate: supplierPayments.paymentDate,
        amount: supplierPayments.amount,
        method: supplierPayments.method,
        reference: supplierPayments.reference,
        status: supplierPayments.status,
        createdById: supplierPayments.createdById,
        releasedById: supplierPayments.releasedById,
        releasedAt: supplierPayments.releasedAt,
        journalEntryId: supplierPayments.journalEntryId,
        notes: supplierPayments.notes,
        createdAt: supplierPayments.createdAt,
      })
      .from(supplierPayments)
      .leftJoin(suppliers, eq(suppliers.id, supplierPayments.supplierId))
      .leftJoin(
        supplierInvoices,
        eq(supplierInvoices.id, supplierPayments.supplierInvoiceId),
      )
      .where(eq(supplierPayments.schoolId, schoolId))
      .orderBy(desc(supplierPayments.paymentDate), desc(supplierPayments.createdAt));
  }

  static async createSupplierPayment(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const [sup] = await tx
        .select()
        .from(suppliers)
        .where(and(eq(suppliers.id, body.supplierId), eq(suppliers.schoolId, schoolId)))
        .limit(1);
      if (!sup) throw new NotFoundError("Supplier not found.");

      if (body.supplierInvoiceId) {
        const [inv] = await tx
          .select()
          .from(supplierInvoices)
          .where(
            and(
              eq(supplierInvoices.id, body.supplierInvoiceId),
              eq(supplierInvoices.schoolId, schoolId),
            ),
          )
          .limit(1);
        if (!inv) throw new NotFoundError("Supplier invoice not found.");
        const dueCents = toCents(inv.totalAmount) - toCents(inv.amountPaid);
        if (toCents(body.amount) > dueCents) {
          throw new ConflictError(
            `Payment amount exceeds remaining invoice balance (${fromCents(dueCents)}).`,
          );
        }
      }

      const paymentNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextSupplierPaySeq",
        "SPAY",
        body.paymentDate,
      );

      const [created] = await tx
        .insert(supplierPayments)
        .values({
          id: randomUUID(),
          schoolId,
          paymentNo,
          supplierId: sup.id,
          supplierInvoiceId: body.supplierInvoiceId || null,
          bankAccountId: body.bankAccountId,
          paymentDate: body.paymentDate,
          amount: fromCents(toCents(body.amount)),
          method: body.method,
          reference: body.reference || null,
          status: "PENDING_RELEASE",
          createdById: actor.id,
          notes: body.notes || null,
        })
        .returning();

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "SupplierPayment",
        entityId: created.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { paymentNo, amount: created.amount, status: created.status },
      });

      return created;
    });
  }

  static async releaseSupplierPayment(schoolId, paymentId, actor, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const { settings } = await ensureFinanceBaselineInTx(tx, schoolId);
      const [pay] = await tx
        .select()
        .from(supplierPayments)
        .where(
          and(
            eq(supplierPayments.id, paymentId),
            eq(supplierPayments.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!pay) throw new NotFoundError("Supplier payment not found.");
      if (pay.status !== "PENDING_RELEASE") {
        throw new ConflictError(`Payment in status ${pay.status} cannot be released.`);
      }

      if (settings.requireTwoPersonPaymentRelease) {
        assertTwoPersonSoD(pay.createdById, actor.id, "release");
      }

      const [sup] = await tx
        .select()
        .from(suppliers)
        .where(eq(suppliers.id, pay.supplierId))
        .limit(1);

      const apAcc = await getSystemAccount(tx, schoolId, "ACCOUNTS_PAYABLE");
      const [bank] = await tx
        .select()
        .from(sql`bank_accounts`)
        .where(
          and(
            sql`id = ${pay.bankAccountId}`,
            sql`school_id = ${schoolId}`,
          ),
        )
        .limit(1);
      const cashLedgerId =
        bank?.ledger_account_id ||
        bank?.ledgerAccountId ||
        (await getSystemAccount(tx, schoolId, "BANK_MAIN")).id;

      const payCents = toCents(pay.amount);

      if (pay.supplierInvoiceId) {
        const [inv] = await tx
          .select()
          .from(supplierInvoices)
          .where(eq(supplierInvoices.id, pay.supplierInvoiceId))
          .limit(1)
          .for("update");
        if (inv) {
          const nextPaidCents = toCents(inv.amountPaid) + payCents;
          const totalCents = toCents(inv.totalAmount);
          if (nextPaidCents > totalCents) {
            throw new ConflictError("Releasing this payment would overpay the supplier invoice.");
          }
          await tx
            .update(supplierInvoices)
            .set({
              amountPaid: fromCents(nextPaidCents),
              status: nextPaidCents >= totalCents ? "PAID" : "PARTIALLY_PAID",
              updatedAt: new Date(),
            })
            .where(eq(supplierInvoices.id, inv.id));
        }
      }

      const journal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: pay.paymentDate,
          sourceType: "SUPPLIER_PAYMENT",
          sourceId: pay.id,
          description: `Supplier payment ${pay.paymentNo} to ${sup?.name || "Supplier"}`,
          approvedById: actor.id,
          lines: [
            {
              accountId: apAcc.id,
              debit: fromCents(payCents),
              credit: "0.00",
              memo: `Settle payable (${pay.paymentNo})`,
            },
            {
              accountId: cashLedgerId,
              debit: "0.00",
              credit: fromCents(payCents),
              memo: pay.reference || pay.method,
            },
          ],
        },
        auditCtx,
      );

      const [updated] = await tx
        .update(supplierPayments)
        .set({
          status: "RELEASED",
          releasedById: actor.id,
          releasedAt: new Date(),
          journalEntryId: journal.id,
        })
        .where(eq(supplierPayments.id, pay.id))
        .returning();

      await recordAudit({
        action: "SUPPLIER_PAYMENT_RELEASED",
        actorId: actor.id,
        schoolId,
        entityType: "SupplierPayment",
        entityId: updated.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { paymentNo: updated.paymentNo, amount: updated.amount },
      });

      return { ...updated, journalEntry: journal };
    });
  }
}
