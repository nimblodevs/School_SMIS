import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  assertSupplierActive,
  computeWeightedAverageCost,
  evaluateThreeWayMatch,
} from "../src/modules/procurement/procurement.logic.js";
import {
  createGoodsReceiptSchema,
  createPurchaseOrderSchema,
  createRequisitionSchema,
  createSupplierInvoiceSchema,
  createSupplierPaymentSchema,
  createSupplierSchema,
} from "../src/modules/procurement/procurement.validation.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";

describe("procurement module (suppliers, requisitions, POs, GRNs & 3-way match)", () => {
  it("requires authentication on all procurement endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/procurement/suppliers"),
      request(app).post("/api/v1/procurement/suppliers").send({}),
      request(app).get(`/api/v1/procurement/suppliers/${sampleId}`),
      request(app).patch(`/api/v1/procurement/suppliers/${sampleId}`).send({}),
      request(app).post(`/api/v1/procurement/suppliers/${sampleId}/block`).send({}),
      request(app).post(`/api/v1/procurement/suppliers/${sampleId}/unblock`).send({}),
      request(app).get("/api/v1/procurement/requisitions"),
      request(app).post("/api/v1/procurement/requisitions").send({}),
      request(app).post(`/api/v1/procurement/requisitions/${sampleId}/submit`).send({}),
      request(app).post(`/api/v1/procurement/requisitions/${sampleId}/hod-approve`).send({}),
      request(app).post(`/api/v1/procurement/requisitions/${sampleId}/finance-approve`).send({}),
      request(app).post(`/api/v1/procurement/requisitions/${sampleId}/reject`).send({}),
      request(app).get("/api/v1/procurement/purchase-orders"),
      request(app).post("/api/v1/procurement/purchase-orders").send({}),
      request(app).post(`/api/v1/procurement/purchase-orders/${sampleId}/approve`).send({}),
      request(app).post(`/api/v1/procurement/purchase-orders/${sampleId}/send`).send({}),
      request(app).post(`/api/v1/procurement/purchase-orders/${sampleId}/cancel`).send({}),
      request(app).get("/api/v1/procurement/goods-receipts"),
      request(app).post("/api/v1/procurement/goods-receipts").send({}),
      request(app).get("/api/v1/procurement/supplier-invoices"),
      request(app).post("/api/v1/procurement/supplier-invoices").send({}),
      request(app).get("/api/v1/procurement/supplier-payments"),
      request(app).post("/api/v1/procurement/supplier-payments").send({}),
      request(app).post(`/api/v1/procurement/supplier-payments/${sampleId}/release`).send({}),
    ];

    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("enforces PROCUREMENT module access, HOD vs Finance approvals, and supplier bank reveal guard", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "PROCUREMENT")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "PROCUREMENT")).toBe(true);
    expect(userHasModuleAccess({ role: "BURSAR" }, "PROCUREMENT")).toBe(true);
    expect(
      userHasModuleAccess({ role: "STAFF", modulePermissions: ["PROCUREMENT"] }, "PROCUREMENT"),
    ).toBe(true);
    expect(userHasModuleAccess({ role: "STUDENT" }, "PROCUREMENT")).toBe(false);
    expect(userHasModuleAccess({ role: "PARENT" }, "PROCUREMENT")).toBe(false);

    expect(userHasPermission({ role: "TEACHER" }, "procurement:requisition_create")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "procurement:requisition_hod_approve")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "procurement:po_approve")).toBe(false);
    expect(userHasPermission({ role: "BURSAR" }, "procurement:supplier_bank_reveal")).toBe(true);
    expect(userHasPermission({ role: "STAFF", modulePermissions: ["PROCUREMENT"] }, "procurement:supplier_bank_reveal")).toBe(false);
    expect(userHasPermission({ role: "ADMIN" }, "procurement:payment_release")).toBe(true);
  });

  it("blocks blocked suppliers from receiving new POs and computes weighted average cost accurately", () => {
    expect(() =>
      assertSupplierActive({ name: "Suspended Co", status: "BLOCKED", blockReason: "Disputed tax" }),
    ).toThrow(/BLOCKED/);
    expect(() => assertSupplierActive({ name: "TextBook Centre", status: "ACTIVE" })).not.toThrow();

    // 10 units @ KES 100.00 + 10 units @ KES 150.00 = 20 units @ KES 125.00
    const avg = computeWeightedAverageCost({
      currentQty: 10,
      currentAvgCost: "100.00",
      receivedQty: 10,
      receivedUnitCost: "150.00",
    });
    expect(avg.quantityOnHand).toBe("20.00");
    expect(avg.averageCost).toBe("125.00");
  });

  it("performs 3-way invoice matching against PO and Goods Receipt within tolerance", () => {
    const matched = evaluateThreeWayMatch({
      poTotal: "50000.00",
      grnTotal: "50000.00",
      invoiceSubtotal: "50000.50",
    });
    expect(matched.matchStatus).toBe("MATCHED");

    const mismatch = evaluateThreeWayMatch({
      poTotal: "50000.00",
      grnTotal: "45000.00",
      invoiceSubtotal: "50000.00",
    });
    expect(mismatch.matchStatus).toBe("MISMATCH");
    expect(mismatch.notes).toMatch(/Mismatch detected/i);

    const pending = evaluateThreeWayMatch({
      poTotal: null,
      grnTotal: null,
      invoiceSubtotal: "20000.00",
    });
    expect(pending.matchStatus).toBe("PENDING");
  });

  it("validates supplier, requisition, PO, GRN, invoice, and payment schemas including safe URLs", () => {
    expect(
      createSupplierSchema.safeParse({
        name: "Nairobi Stationers Ltd",
        kraPin: "P051234567X",
        bankAccountNumber: "0110099887766",
      }).success,
    ).toBe(true);

    expect(
      createRequisitionSchema.safeParse({
        costCentreId: sampleId,
        justification: "Term 1 science lab glassware replenishment",
        lines: [{ description: "Beakers 250ml", quantity: 30, unit: "PCS", estimatedUnitCost: 350 }],
      }).success,
    ).toBe(true);

    expect(
      createPurchaseOrderSchema.safeParse({
        supplierId: sampleId,
        orderDate: "2026-11-25",
        quotationUrl: "javascript:alert(1)",
        lines: [{ description: "Beakers 250ml", quantity: 30, unitCost: 340 }],
      }).success,
    ).toBe(false);

    expect(
      createGoodsReceiptSchema.safeParse({
        poId: sampleId,
        storeId: sampleId2,
        receivedDate: "2026-11-25",
        lines: [{ poLineId: sampleId, qtyReceived: 28, qtyRejected: 2, rejectionReason: "Chipped" }],
      }).success,
    ).toBe(true);

    expect(
      createSupplierInvoiceSchema.safeParse({
        supplierId: sampleId,
        supplierInvoiceNo: "NSL-2026-881",
        invoiceDate: "2026-11-25",
        dueDate: "2026-12-25",
        subtotalAmount: 9520,
        vatAmount: 1523.2,
        withholdingTaxAmount: 190.4,
      }).success,
    ).toBe(true);

    expect(
      createSupplierPaymentSchema.safeParse({
        supplierId: sampleId,
        supplierInvoiceId: sampleId2,
        bankAccountId: sampleId,
        paymentDate: "2026-11-25",
        amount: 10852.8,
        method: "BANK",
        reference: "EFT-77120",
      }).success,
    ).toBe(true);
  });
});
