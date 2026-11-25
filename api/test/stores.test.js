import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  assertSufficientStock,
  computeStocktakeVariance,
  detectLowStockItems,
} from "../src/modules/stores/stores.logic.js";
import {
  adjustStockSchema,
  createAssetSchema,
  createItemSchema,
  createStockIssueSchema,
  createStockSaleSchema,
  transferStockSchema,
} from "../src/modules/stores/stores.validation.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";

describe("stores & inventory module (stock, issues, uniform sales, stocktakes & assets)", () => {
  it("requires authentication on all stores, movements, sales, stocktakes, assets, and reports endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/stores"),
      request(app).post("/api/v1/stores").send({}),
      request(app).get("/api/v1/stores/categories"),
      request(app).post("/api/v1/stores/categories").send({}),
      request(app).get("/api/v1/stores/items"),
      request(app).post("/api/v1/stores/items").send({}),
      request(app).patch(`/api/v1/stores/items/${sampleId}`).send({}),
      request(app).get("/api/v1/stores/movements"),
      request(app).get("/api/v1/stores/issues"),
      request(app).post("/api/v1/stores/issues").send({}),
      request(app).get("/api/v1/stores/sales"),
      request(app).post("/api/v1/stores/sales").send({}),
      request(app).post("/api/v1/stores/transfers").send({}),
      request(app).post("/api/v1/stores/adjustments").send({}),
      request(app).get("/api/v1/stores/stocktakes"),
      request(app).post("/api/v1/stores/stocktakes").send({}),
      request(app).put(`/api/v1/stores/stocktakes/${sampleId}/counts`).send({}),
      request(app).post(`/api/v1/stores/stocktakes/${sampleId}/post`).send({}),
      request(app).get("/api/v1/stores/reorder-alerts"),
      request(app).post("/api/v1/stores/reorder-alerts/requisition").send({}),
      request(app).get("/api/v1/stores/assets"),
      request(app).post("/api/v1/stores/assets").send({}),
      request(app).patch(`/api/v1/stores/assets/${sampleId}`).send({}),
      request(app).get("/api/v1/reports/stores/valuation"),
      request(app).get("/api/v1/reports/stores/usage-by-department"),
      request(app).get("/api/v1/reports/stores/slow-movers"),
    ];

    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("enforces STORES module access and write-off / stocktake permissions", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "STORES")).toBe(true);
    expect(userHasModuleAccess({ role: "BURSAR" }, "STORES")).toBe(true);
    expect(
      userHasModuleAccess({ role: "STAFF", modulePermissions: ["STORES"] }, "STORES"),
    ).toBe(true);
    expect(userHasModuleAccess({ role: "TEACHER" }, "STORES")).toBe(false);
    expect(userHasModuleAccess({ role: "STUDENT" }, "STORES")).toBe(false);

    expect(userHasPermission({ role: "STAFF", modulePermissions: ["STORES"] }, "stores:issue")).toBe(true);
    expect(userHasPermission({ role: "STAFF", modulePermissions: ["STORES"] }, "stores:sell")).toBe(true);
    expect(userHasPermission({ role: "BURSAR" }, "stores:stocktake_post")).toBe(true);
    expect(userHasPermission({ role: "BURSAR" }, "stores:writeoff")).toBe(true);
  });

  it("prevents negative stock unless explicitly allowed, detects reorder alerts, and computes stocktake variance", () => {
    expect(() =>
      assertSufficientStock({
        itemName: "School Blazer Size 34",
        availableQty: 4,
        requestedQty: 6,
        allowNegativeStock: false,
      }),
    ).toThrow(/Insufficient stock/i);

    expect(() =>
      assertSufficientStock({
        itemName: "School Blazer Size 34",
        availableQty: 4,
        requestedQty: 6,
        allowNegativeStock: true,
      }),
    ).not.toThrow();

    const low = detectLowStockItems([
      { id: "it-1", name: "A4 Ream", totalOnHand: 8, reorderLevel: 20 },
      { id: "it-2", name: "Chalk Box", totalOnHand: 60, reorderLevel: 15 },
    ]);
    expect(low).toHaveLength(1);
    expect(low[0].suggestedReorderQty).toBe("12.00");

    const variance = computeStocktakeVariance({
      systemQty: 50,
      countedQty: 46,
      unitCost: "650.00",
    });
    expect(variance.varianceQty).toBe("-4.00");
    expect(variance.varianceValue).toBe("-2600.00");
  });

  it("validates item, issue, uniform sale, transfer, adjustment, and asset schemas", () => {
    expect(
      createItemSchema.safeParse({
        sku: "UNI-BLZ-34",
        name: "School Blazer Size 34",
        categoryId: sampleId,
        type: "SALEABLE",
        unit: "PCS",
        reorderLevel: 15,
        standardCost: 1400,
        sellingPrice: 2200,
      }).success,
    ).toBe(true);

    expect(
      createStockIssueSchema.safeParse({
        storeId: sampleId,
        issuedToType: "DEPARTMENT",
        costCentreId: sampleId2,
        date: "2026-11-25",
        lines: [{ itemId: sampleId, quantity: 5 }],
      }).success,
    ).toBe(true);

    expect(
      createStockSaleSchema.safeParse({
        storeId: sampleId,
        studentId: sampleId2,
        date: "2026-11-25",
        dueDate: "2026-12-05",
        lines: [{ itemId: sampleId, quantity: 2 }],
      }).success,
    ).toBe(true);

    expect(
      transferStockSchema.safeParse({
        fromStoreId: sampleId,
        toStoreId: sampleId2,
        itemId: sampleId,
        quantity: 10,
      }).success,
    ).toBe(true);

    expect(
      adjustStockSchema.safeParse({
        storeId: sampleId,
        itemId: sampleId2,
        type: "WRITE_OFF",
        quantityDelta: -3,
        reason: "Water damage in store room",
      }).success,
    ).toBe(true);

    expect(
      createAssetSchema.safeParse({
        name: "Epson EB-X51 Projector",
        categoryId: sampleId,
        serialNo: "EPS-88912",
        purchaseDate: "2026-02-10",
        purchaseCost: 68500,
        location: "Form 3 North",
        assignedToStaffId: sampleId2,
      }).success,
    ).toBe(true);
  });
});
