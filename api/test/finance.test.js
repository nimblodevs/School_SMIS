import { describe, expect, it } from "vitest";
import request from "supertest";
import { createApp } from "../src/app.js";
import {
  userHasModuleAccess,
  userHasPermission,
} from "../src/middlewares/roleMiddleware.js";
import {
  assertPeriodUnlocked,
  assertTwoPersonSoD,
  autoMatchBankStatementLines,
  buildBalanceSheet,
  buildBudgetVsActual,
  buildIncomeVsExpenditure,
  buildPayablesAging,
  buildTrialBalance,
  decryptSecretValue,
  determineApprovalTier,
  encryptSecretValue,
  evaluateBudgetCheck,
  isSafeUrl,
  maskAccountNumber,
  validateJournalBalance,
} from "../src/modules/finance/finance.logic.js";
import {
  createBudgetSchema,
  createExpenseSchema,
  createFiscalYearSchema,
  createJournalSchema,
  importStatementLinesSchema,
} from "../src/modules/finance/finance.validation.js";

const app = createApp();
const sampleId = "11111111-1111-4111-8111-111111111111";
const sampleId2 = "22222222-2222-4222-8222-222222222222";
const sampleId3 = "33333333-3333-4333-8333-333333333333";

describe("finance back-office module (expenses, budgeting & ledger)", () => {
  it("requires authentication across all finance ledger, expense, reconciliation, and report endpoints", async () => {
    const requests = [
      request(app).get("/api/v1/finance/meta"),
      request(app).patch("/api/v1/finance/settings").send({}),
      request(app).get("/api/v1/finance/fiscal-years"),
      request(app).post("/api/v1/finance/fiscal-years").send({}),
      request(app).post(`/api/v1/finance/fiscal-years/${sampleId}/periods`).send({}),
      request(app).get(`/api/v1/finance/fiscal-periods/${sampleId}/checklist`),
      request(app).post(`/api/v1/finance/fiscal-periods/${sampleId}/lock`).send({}),
      request(app).post(`/api/v1/finance/fiscal-periods/${sampleId}/reopen`).send({}),
      request(app).get("/api/v1/finance/accounts"),
      request(app).post("/api/v1/finance/accounts").send({}),
      request(app).patch(`/api/v1/finance/accounts/${sampleId}`).send({}),
      request(app).get("/api/v1/finance/cost-centres"),
      request(app).post("/api/v1/finance/cost-centres").send({}),
      request(app).get("/api/v1/finance/journals"),
      request(app).post("/api/v1/finance/journals").send({}),
      request(app).post(`/api/v1/finance/journals/${sampleId}/reverse`).send({}),
      request(app).post("/api/v1/finance/sync-fees").send({}),
      request(app).get("/api/v1/finance/budgets"),
      request(app).post("/api/v1/finance/budgets").send({}),
      request(app).put(`/api/v1/finance/budgets/${sampleId}/lines`).send({}),
      request(app).post(`/api/v1/finance/budgets/${sampleId}/approve`).send({}),
      request(app).post(`/api/v1/finance/budgets/${sampleId}/lock`).send({}),
      request(app).get("/api/v1/finance/expenses"),
      request(app).post("/api/v1/finance/expenses").send({}),
      request(app).post(`/api/v1/finance/expenses/${sampleId}/submit`).send({}),
      request(app).post(`/api/v1/finance/expenses/${sampleId}/approve`).send({}),
      request(app).post(`/api/v1/finance/expenses/${sampleId}/reject`).send({}),
      request(app).post(`/api/v1/finance/expenses/${sampleId}/pay`).send({}),
      request(app).get("/api/v1/finance/petty-cash"),
      request(app).post("/api/v1/finance/petty-cash").send({}),
      request(app).post(`/api/v1/finance/petty-cash/${sampleId}/vouchers`).send({}),
      request(app).post(`/api/v1/finance/petty-cash/${sampleId}/replenish`).send({}),
      request(app).get("/api/v1/finance/bank-accounts"),
      request(app).post("/api/v1/finance/bank-accounts").send({}),
      request(app).get(`/api/v1/finance/bank-accounts/${sampleId}/reconciliation`),
      request(app).post(`/api/v1/finance/bank-accounts/${sampleId}/statement-lines`).send({}),
      request(app).post(`/api/v1/finance/bank-accounts/${sampleId}/auto-match`).send({}),
      request(app).post(`/api/v1/finance/statement-lines/${sampleId}/match`).send({}),
      request(app).get("/api/v1/reports/finance/trial-balance"),
      request(app).get("/api/v1/reports/finance/income-vs-expenditure"),
      request(app).get("/api/v1/reports/finance/balance-sheet"),
      request(app).get("/api/v1/reports/finance/budget-vs-actual"),
      request(app).get("/api/v1/reports/finance/cash-book"),
      request(app).get("/api/v1/reports/finance/general-ledger"),
      request(app).get("/api/v1/reports/finance/payables-aging"),
    ];

    const responses = await Promise.all(requests);
    for (const res of responses) {
      expect(res.status).toBe(401);
    }
  });

  it("enforces FINANCE RBAC, bursar accounting permissions, and teacher/student isolation", () => {
    expect(userHasModuleAccess({ role: "ADMIN" }, "FINANCE")).toBe(true);
    expect(userHasModuleAccess({ role: "MANAGER" }, "FINANCE")).toBe(true);
    expect(userHasModuleAccess({ role: "BURSAR" }, "FINANCE")).toBe(true);
    expect(userHasModuleAccess({ role: "STUDENT" }, "FINANCE")).toBe(false);
    expect(userHasModuleAccess({ role: "PARENT" }, "FINANCE")).toBe(false);
    expect(
      userHasModuleAccess({ role: "STAFF", modulePermissions: ["FINANCE"] }, "FINANCE"),
    ).toBe(true);

    expect(userHasPermission({ role: "BURSAR" }, "finance:journal_post")).toBe(true);
    expect(userHasPermission({ role: "BURSAR" }, "finance:reconcile")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "finance:expense_submit")).toBe(true);
    expect(userHasPermission({ role: "TEACHER" }, "finance:journal_post")).toBe(false);
    expect(userHasPermission({ role: "TEACHER" }, "finance:expense_approve")).toBe(false);
    expect(userHasPermission({ role: "STUDENT" }, "finance:read")).toBe(false);
  });

  it("validates double-entry journal balance, period locks, and two-person segregation of duties", () => {
    expect(() =>
      validateJournalBalance([
        { accountId: sampleId, debit: 5000, credit: 0 },
        { accountId: sampleId2, debit: 0, credit: 4500 },
      ]),
    ).toThrow(/out of balance/i);

    expect(() =>
      validateJournalBalance([
        { accountId: sampleId, debit: 5000, credit: 100 },
        { accountId: sampleId2, debit: 0, credit: 4900 },
      ]),
    ).toThrow(/cannot carry both debit and credit/i);

    const balanced = validateJournalBalance([
      { accountId: sampleId, debit: 12500, credit: 0 },
      { accountId: sampleId2, debit: 0, credit: 12500 },
    ]);
    expect(balanced.totalDebitCents).toBe(1250000);
    expect(balanced.totalCreditCents).toBe(1250000);

    expect(() =>
      assertPeriodUnlocked(
        { name: "FY 2026", status: "OPEN" },
        { name: "Term 1", status: "LOCKED" },
      ),
    ).toThrow(/locked/i);

    expect(() =>
      assertPeriodUnlocked(
        { name: "FY 2025", status: "CLOSED" },
        { name: "Term 3", status: "OPEN" },
      ),
    ).toThrow(/closed/i);

    expect(() => assertTwoPersonSoD("user-1", "user-1", "approve")).toThrow(/Segregation of duties/i);
    expect(() => assertTwoPersonSoD("user-1", "user-2", "approve")).not.toThrow();
  });

  it("evaluates approval tiers, strict budget enforcement, AES encryption, and safe URLs", () => {
    const settings = { bursarApprovalLimit: "50000.00", principalApprovalLimit: "250000.00" };
    expect(determineApprovalTier(25000, settings)).toBe("BURSAR");
    expect(determineApprovalTier(150000, settings)).toBe("PRINCIPAL");
    expect(determineApprovalTier(500000, settings)).toBe("BOARD");

    const soft = evaluateBudgetCheck({
      budgetedCents: 1000000,
      spentCents: 800000,
      committedCents: 100000,
      requestedCents: 200000,
      strictBudgetEnforcement: false,
    });
    expect(soft.overBudget).toBe(true);
    expect(soft.blocked).toBe(false);
    expect(soft.warning).toMatch(/exceeds budget/i);

    const strict = evaluateBudgetCheck({
      budgetedCents: 1000000,
      spentCents: 900000,
      committedCents: 0,
      requestedCents: 200000,
      strictBudgetEnforcement: true,
    });
    expect(strict.blocked).toBe(true);

    const cipher = encryptSecretValue("110022993344");
    expect(cipher).not.toContain("110022993344");
    expect(decryptSecretValue(cipher)).toBe("110022993344");
    expect(maskAccountNumber("3344")).toBe("••••3344");

    expect(isSafeUrl("https://files.school.ac.ke/receipt.pdf")).toBe(true);
    expect(isSafeUrl("/uploads/receipts/mpesa.png")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
  });

  it("validates finance Zod schemas and rejects malformed payloads", () => {
    expect(
      createFiscalYearSchema.safeParse({
        name: "FY 2026",
        startDate: "2026-01-01",
        endDate: "2026-12-31",
      }).success,
    ).toBe(true);

    expect(
      createFiscalYearSchema.safeParse({
        name: "Invalid",
        startDate: "2026-12-31",
        endDate: "2026-01-01",
      }).success,
    ).toBe(false);

    expect(
      createJournalSchema.safeParse({
        date: "2026-11-25",
        description: "Opening bank deposit",
        lines: [
          { accountId: sampleId, debit: 50000 },
          { accountId: sampleId2, credit: 50000 },
        ],
      }).success,
    ).toBe(true);

    expect(
      createExpenseSchema.safeParse({
        date: "2026-11-25",
        payeeName: "Kenya Power",
        accountId: sampleId,
        costCentreId: sampleId2,
        amount: 14500,
        paymentMethod: "MPESA",
        receiptUrl: "javascript:alert(1)",
        description: "Monthly electricity bill",
      }).success,
    ).toBe(false);

    expect(
      createBudgetSchema.safeParse({
        fiscalYearId: sampleId,
        name: "FY 2026 Operating Budget",
        lines: [{ accountId: sampleId2, costCentreId: sampleId3, amount: 250000 }],
      }).success,
    ).toBe(true);

    expect(
      importStatementLinesSchema.safeParse({
        lines: [
          { date: "2026-11-20", description: "Fee settlement", amount: 45000, reference: "UB89XYZ" },
        ],
      }).success,
    ).toBe(true);
  });

  it("auto-matches bank statement lines and computes Trial Balance, P&L, Balance Sheet, BvA, and AP Aging", () => {
    const matches = autoMatchBankStatementLines(
      [
        { id: "st-1", date: "2026-11-20", amount: "45000.00", reference: "UB89XYZ", status: "UNMATCHED" },
        { id: "st-2", date: "2026-11-21", amount: "-12000.00", reference: "", status: "UNMATCHED" },
      ],
      [
        { id: "jl-1", date: "2026-11-20", debit: "45000.00", credit: "0.00", memo: "M-Pesa UB89XYZ" },
        { id: "jl-2", date: "2026-11-22", debit: "0.00", credit: "12000.00", memo: "Stationery" },
      ],
    );
    expect(matches).toHaveLength(2);
    expect(matches[0].matchedReason).toBe("REFERENCE_AND_AMOUNT");
    expect(matches[1].matchedReason).toBe("DATE_AND_AMOUNT");

    const accounts = [
      { id: "a-bank", code: "1020", name: "Bank", type: "ASSET", normalBalance: "DEBIT", isPostable: true },
      { id: "a-ap", code: "2010", name: "Accounts Payable", type: "LIABILITY", normalBalance: "CREDIT", isPostable: true },
      { id: "a-fee", code: "4010", name: "Tuition", type: "INCOME", normalBalance: "CREDIT", isPostable: true },
      { id: "a-exp", code: "5300", name: "Utilities", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true },
    ];
    const lines = [
      { accountId: "a-bank", debit: "100000.00", credit: "0.00", costCentreId: "cc-1" },
      { accountId: "a-fee", debit: "0.00", credit: "100000.00", costCentreId: "cc-1" },
      { accountId: "a-exp", debit: "25000.00", credit: "0.00", costCentreId: "cc-1" },
      { accountId: "a-ap", debit: "0.00", credit: "25000.00", costCentreId: "cc-1" },
    ];

    const tb = buildTrialBalance(accounts, lines);
    expect(tb.isBalanced).toBe(true);
    expect(tb.totalDebit).toBe("125000.00");

    const ie = buildIncomeVsExpenditure(accounts, lines);
    expect(ie.totalIncome).toBe("100000.00");
    expect(ie.totalExpenditure).toBe("25000.00");
    expect(ie.netSurplus).toBe("75000.00");

    const bs = buildBalanceSheet(accounts, lines);
    expect(bs.isBalanced).toBe(true);
    expect(bs.totalAssets).toBe("100000.00");
    expect(bs.totalLiabilities).toBe("25000.00");
    expect(bs.totalEquity).toBe("75000.00");

    const bva = buildBudgetVsActual(
      [{ accountId: "a-exp", costCentreId: "cc-1", amount: "40000.00" }],
      lines,
      new Map(accounts.map((a) => [a.id, a])),
      new Map([["cc-1", { id: "cc-1", name: "Administration" }]]),
    );
    expect(bva.rows[0].actualAmount).toBe("25000.00");
    expect(bva.rows[0].varianceAmount).toBe("15000.00");

    const aging = buildPayablesAging(
      [
        {
          id: "inv-1",
          invoiceNo: "SI-001",
          supplierInvoiceNo: "KPLC-99",
          supplierId: "sup-1",
          supplierName: "Kenya Power",
          invoiceDate: "2026-10-01",
          dueDate: "2026-10-20",
          totalAmount: "30000.00",
          amountPaid: "10000.00",
          status: "PARTIALLY_PAID",
        },
      ],
      "2026-11-25",
    );
    expect(aging.summary.days31to60).toBe("20000.00");
    expect(aging.summary.total).toBe("20000.00");
  });
});
