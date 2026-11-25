import { randomUUID } from "node:crypto";
import { and, asc, desc, eq, gte, inArray, lte, sql } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import {
  accounts,
  bankAccounts,
  bankStatementLines,
  budgetLines,
  budgets,
  costCentres,
  expenses,
  financeSettings,
  fiscalPeriods,
  fiscalYears,
  invoices,
  journalEntries,
  journalLines,
  payments,
  pettyCashFloats,
  pettyCashVouchers,
  staffProfiles,
  stocktakes,
  supplierInvoices,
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
  DEFAULT_COST_CENTRES,
  DEFAULT_SCHOOL_COA,
  assertPeriodUnlocked,
  assertTwoPersonSoD,
  autoMatchBankStatementLines,
  buildBalanceSheet,
  buildBudgetVsActual,
  buildIncomeVsExpenditure,
  buildPayablesAging,
  buildTrialBalance,
  determineApprovalTier,
  evaluateBudgetCheck,
  formatCode,
  fromCents,
  toCents,
  validateJournalBalance,
} from "./finance.logic.js";

function todayDateStr() {
  return new Date().toISOString().slice(0, 10);
}

function yearFromDate(dateStr) {
  return String(dateStr || todayDateStr()).slice(0, 4);
}

export async function nextFinanceSequence(tx, schoolId, fieldName, prefix, dateStr) {
  const [settingsRow] = await tx
    .select()
    .from(financeSettings)
    .where(eq(financeSettings.schoolId, schoolId))
    .limit(1)
    .for("update");

  let current = settingsRow;
  if (!current) {
    [current] = await tx
      .insert(financeSettings)
      .values({ id: randomUUID(), schoolId })
      .returning();
  }

  const seq = Number(current[fieldName] ?? 1);
  await tx
    .update(financeSettings)
    .set({ [fieldName]: seq + 1, updatedAt: new Date() })
    .where(eq(financeSettings.id, current.id));

  return formatCode(prefix, yearFromDate(dateStr), seq);
}

export async function ensureFinanceBaselineInTx(tx, schoolId) {
  const [existingSettings] = await tx
    .select()
    .from(financeSettings)
    .where(eq(financeSettings.schoolId, schoolId))
    .limit(1);

  const settings =
    existingSettings ||
    (
      await tx
        .insert(financeSettings)
        .values({ id: randomUUID(), schoolId })
        .returning()
    )[0];

  const existingAccounts = await tx
    .select()
    .from(accounts)
    .where(eq(accounts.schoolId, schoolId));

  let accountRows = existingAccounts;
  if (existingAccounts.length === 0) {
    const inserted = [];
    for (const item of DEFAULT_SCHOOL_COA) {
      const [row] = await tx
        .insert(accounts)
        .values({
          id: randomUUID(),
          schoolId,
          code: item.code,
          name: item.name,
          type: item.type,
          normalBalance: item.normalBalance,
          isPostable: item.isPostable,
          systemKey: item.systemKey,
        })
        .returning();
      inserted.push(row);
    }
    accountRows = inserted;
  }

  const existingCostCentres = await tx
    .select()
    .from(costCentres)
    .where(eq(costCentres.schoolId, schoolId));

  let ccRows = existingCostCentres;
  if (existingCostCentres.length === 0) {
    ccRows = await tx
      .insert(costCentres)
      .values(
        DEFAULT_COST_CENTRES.map((cc) => ({
          id: randomUUID(),
          schoolId,
          code: cc.code,
          name: cc.name,
        })),
      )
      .returning();
  }

  const existingYears = await tx
    .select()
    .from(fiscalYears)
    .where(eq(fiscalYears.schoolId, schoolId));

  if (existingYears.length === 0) {
    const yearNum = new Date().getUTCFullYear();
    const [fy] = await tx
      .insert(fiscalYears)
      .values({
        id: randomUUID(),
        schoolId,
        name: `FY ${yearNum}`,
        startDate: `${yearNum}-01-01`,
        endDate: `${yearNum}-12-31`,
        status: "OPEN",
      })
      .returning();

    await tx.insert(fiscalPeriods).values([
      {
        id: randomUUID(),
        schoolId,
        fiscalYearId: fy.id,
        name: `Term 1 (${yearNum})`,
        startDate: `${yearNum}-01-01`,
        endDate: `${yearNum}-04-30`,
        status: "OPEN",
      },
      {
        id: randomUUID(),
        schoolId,
        fiscalYearId: fy.id,
        name: `Term 2 (${yearNum})`,
        startDate: `${yearNum}-05-01`,
        endDate: `${yearNum}-08-31`,
        status: "OPEN",
      },
      {
        id: randomUUID(),
        schoolId,
        fiscalYearId: fy.id,
        name: `Term 3 (${yearNum})`,
        startDate: `${yearNum}-09-01`,
        endDate: `${yearNum}-12-31`,
        status: "OPEN",
      },
    ]);
  }

  const existingBanks = await tx
    .select()
    .from(bankAccounts)
    .where(eq(bankAccounts.schoolId, schoolId));

  if (existingBanks.length === 0) {
    const byKey = new Map(
      accountRows.filter((a) => a.systemKey).map((a) => [a.systemKey, a]),
    );
    const seedBanks = [];
    if (byKey.has("BANK_MAIN")) {
      seedBanks.push({
        id: randomUUID(),
        schoolId,
        name: "Main Operating Bank Account",
        type: "BANK",
        bankName: "KCB School Operating",
        ledgerAccountId: byKey.get("BANK_MAIN").id,
        openingBalance: "0.00",
      });
    }
    if (byKey.has("MPESA_COLLECTION")) {
      seedBanks.push({
        id: randomUUID(),
        schoolId,
        name: "M-Pesa Paybill Collection",
        type: "MPESA",
        paybillOrTill: "522522",
        ledgerAccountId: byKey.get("MPESA_COLLECTION").id,
        openingBalance: "0.00",
      });
    }
    if (byKey.has("CASH_ON_HAND")) {
      seedBanks.push({
        id: randomUUID(),
        schoolId,
        name: "Bursar Cash Drawer",
        type: "CASH",
        ledgerAccountId: byKey.get("CASH_ON_HAND").id,
        openingBalance: "0.00",
      });
    }
    if (seedBanks.length > 0) {
      await tx.insert(bankAccounts).values(seedBanks);
    }
  }

  return { settings, accounts: accountRows, costCentres: ccRows };
}

export async function getSystemAccount(tx, schoolId, systemKey) {
  const [acc] = await tx
    .select()
    .from(accounts)
    .where(and(eq(accounts.schoolId, schoolId), eq(accounts.systemKey, systemKey)))
    .limit(1);
  if (!acc) {
    throw new NotFoundError(
      `System ledger account "${systemKey}" is not configured for this school.`,
    );
  }
  return acc;
}

export async function resolvePeriodForDate(tx, schoolId, dateStr, explicitPeriodId = null) {
  if (explicitPeriodId) {
    const [period] = await tx
      .select()
      .from(fiscalPeriods)
      .where(
        and(
          eq(fiscalPeriods.id, explicitPeriodId),
          eq(fiscalPeriods.schoolId, schoolId),
        ),
      )
      .limit(1);
    if (!period) throw new NotFoundError("Fiscal period not found.");
    const [year] = await tx
      .select()
      .from(fiscalYears)
      .where(
        and(eq(fiscalYears.id, period.fiscalYearId), eq(fiscalYears.schoolId, schoolId)),
      )
      .limit(1);
    assertPeriodUnlocked(year, period);
    return { fiscalYear: year, fiscalPeriod: period };
  }

  const periods = await tx
    .select()
    .from(fiscalPeriods)
    .where(
      and(
        eq(fiscalPeriods.schoolId, schoolId),
        lte(fiscalPeriods.startDate, dateStr),
        gte(fiscalPeriods.endDate, dateStr),
      ),
    )
    .orderBy(asc(fiscalPeriods.startDate))
    .limit(1);

  let period = periods[0] || null;
  if (!period) {
    // Auto-check if school has any period at all; if none, seed baseline
    const [anyPeriod] = await tx
      .select()
      .from(fiscalPeriods)
      .where(eq(fiscalPeriods.schoolId, schoolId))
      .limit(1);
    if (!anyPeriod) {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const retry = await tx
        .select()
        .from(fiscalPeriods)
        .where(
          and(
            eq(fiscalPeriods.schoolId, schoolId),
            lte(fiscalPeriods.startDate, dateStr),
            gte(fiscalPeriods.endDate, dateStr),
          ),
        )
        .limit(1);
      period = retry[0] || null;
    }
  }

  let year = null;
  if (period) {
    [year] = await tx
      .select()
      .from(fiscalYears)
      .where(
        and(eq(fiscalYears.id, period.fiscalYearId), eq(fiscalYears.schoolId, schoolId)),
      )
      .limit(1);
  }
  assertPeriodUnlocked(year, period);
  return { fiscalYear: year, fiscalPeriod: period };
}

export async function postJournalEntryInTx(tx, schoolId, actor, payload, auditCtx = {}) {
  const { totalDebitCents } = validateJournalBalance(payload.lines);
  if (totalDebitCents <= 0) {
    throw new BadRequestError("Journal entry total must be positive.");
  }

  const dateStr = payload.date || todayDateStr();
  const { fiscalPeriod } = await resolvePeriodForDate(
    tx,
    schoolId,
    dateStr,
    payload.periodId || null,
  );

  const accountIds = [...new Set(payload.lines.map((l) => l.accountId))];
  const accountRows = await tx
    .select()
    .from(accounts)
    .where(and(eq(accounts.schoolId, schoolId), inArray(accounts.id, accountIds)));
  const accountMap = new Map(accountRows.map((a) => [a.id, a]));

  for (const id of accountIds) {
    const acc = accountMap.get(id);
    if (!acc) throw new NotFoundError("One or more GL accounts were not found for this school.");
    if (!acc.isActive) throw new ConflictError(`Account ${acc.code} ${acc.name} is inactive.`);
    if (!acc.isPostable) {
      throw new BadRequestError(
        `Header account ${acc.code} ${acc.name} cannot accept direct postings.`,
      );
    }
  }

  const costCentreIds = [
    ...new Set(payload.lines.map((l) => l.costCentreId).filter(Boolean)),
  ];
  if (costCentreIds.length > 0) {
    const ccRows = await tx
      .select({ id: costCentres.id })
      .from(costCentres)
      .where(and(eq(costCentres.schoolId, schoolId), inArray(costCentres.id, costCentreIds)));
    if (ccRows.length !== costCentreIds.length) {
      throw new NotFoundError("One or more cost centres were not found for this school.");
    }
  }

  const entryNo = await nextFinanceSequence(tx, schoolId, "nextJournalSeq", "JRN", dateStr);
  const entryId = randomUUID();

  const [entry] = await tx
    .insert(journalEntries)
    .values({
      id: entryId,
      schoolId,
      entryNo,
      date: dateStr,
      periodId: fiscalPeriod.id,
      sourceType: payload.sourceType || "MANUAL",
      sourceId: payload.sourceId ? String(payload.sourceId) : null,
      description: payload.description,
      status: "POSTED",
      reversesEntryId: payload.reversesEntryId || null,
      createdById: actor?.id || null,
      approvedById: payload.approvedById || actor?.id || null,
    })
    .returning();

  const lineValues = payload.lines.map((l) => ({
    id: randomUUID(),
    schoolId,
    entryId,
    accountId: l.accountId,
    debit: fromCents(toCents(l.debit ?? 0)),
    credit: fromCents(toCents(l.credit ?? 0)),
    costCentreId: l.costCentreId || null,
    memo: l.memo || null,
  }));

  const insertedLines = await tx.insert(journalLines).values(lineValues).returning();

  await recordAudit({
    action: "JOURNAL_POSTED",
    actorId: actor?.id || null,
    schoolId,
    entityType: "JournalEntry",
    entityId: entry.id,
    ipAddress: auditCtx.ipAddress || null,
    userAgent: auditCtx.userAgent || null,
    metadata: {
      entryNo,
      sourceType: entry.sourceType,
      sourceId: entry.sourceId,
      totalAmount: fromCents(totalDebitCents),
    },
  });

  return { ...entry, lines: insertedLines };
}

export async function postFeeInvoiceToLedgerInTx(tx, schoolId, invoiceRow, actor = null) {
  await ensureFinanceBaselineInTx(tx, schoolId);
  const [settings] = await tx
    .select()
    .from(financeSettings)
    .where(eq(financeSettings.schoolId, schoolId))
    .limit(1);
  if (settings && !settings.autoPostFeesToLedger) return null;

  const [existing] = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.schoolId, schoolId),
        eq(journalEntries.sourceType, "FEE_INVOICE"),
        eq(journalEntries.sourceId, String(invoiceRow.id)),
      ),
    )
    .limit(1);
  if (existing) return existing;

  const receivableAcc = await getSystemAccount(tx, schoolId, "FEES_RECEIVABLE");
  const incomeAcc = await getSystemAccount(tx, schoolId, "TUITION_FEE_INCOME");
  const amount = fromCents(toCents(invoiceRow.amount));
  if (toCents(amount) <= 0) return null;

  const dateStr = invoiceRow.issuedAt
    ? new Date(invoiceRow.issuedAt).toISOString().slice(0, 10)
    : todayDateStr();

  return postJournalEntryInTx(tx, schoolId, actor, {
    date: dateStr,
    sourceType: "FEE_INVOICE",
    sourceId: String(invoiceRow.id),
    description: `Fee invoice ${invoiceRow.invoiceNumber}`,
    lines: [
      {
        accountId: receivableAcc.id,
        debit: amount,
        credit: "0.00",
        memo: `Invoice ${invoiceRow.invoiceNumber}`,
      },
      {
        accountId: incomeAcc.id,
        debit: "0.00",
        credit: amount,
        memo: `Tuition & fee revenue ${invoiceRow.invoiceNumber}`,
      },
    ],
  });
}

export async function postFeePaymentToLedgerInTx(tx, schoolId, paymentRow, actor = null) {
  await ensureFinanceBaselineInTx(tx, schoolId);
  const [settings] = await tx
    .select()
    .from(financeSettings)
    .where(eq(financeSettings.schoolId, schoolId))
    .limit(1);
  if (settings && !settings.autoPostFeesToLedger) return null;

  const [existing] = await tx
    .select({ id: journalEntries.id })
    .from(journalEntries)
    .where(
      and(
        eq(journalEntries.schoolId, schoolId),
        eq(journalEntries.sourceType, "FEE_PAYMENT"),
        eq(journalEntries.sourceId, String(paymentRow.id)),
      ),
    )
    .limit(1);
  if (existing) return existing;

  const receivableAcc = await getSystemAccount(tx, schoolId, "FEES_RECEIVABLE");
  const method = String(paymentRow.method || "BANK_TRANSFER").toUpperCase();
  const cashKey =
    method === "MPESA"
      ? "MPESA_COLLECTION"
      : method === "CASH"
        ? "CASH_ON_HAND"
        : "BANK_MAIN";
  const cashAcc = await getSystemAccount(tx, schoolId, cashKey);
  const amount = fromCents(toCents(paymentRow.amount));
  if (toCents(amount) <= 0) return null;

  const dateStr = paymentRow.transactionDate
    ? new Date(paymentRow.transactionDate).toISOString().slice(0, 10)
    : todayDateStr();

  return postJournalEntryInTx(tx, schoolId, actor, {
    date: dateStr,
    sourceType: "FEE_PAYMENT",
    sourceId: String(paymentRow.id),
    description: `Fee payment (${method}) ${paymentRow.reference || paymentRow.id}`,
    lines: [
      {
        accountId: cashAcc.id,
        debit: amount,
        credit: "0.00",
        memo: `Receipt ${paymentRow.reference || method}`,
      },
      {
        accountId: receivableAcc.id,
        debit: "0.00",
        credit: amount,
        memo: `Clearance against Fees Receivable`,
      },
    ],
  });
}

export class FinanceService {
  static async getMeta(schoolId) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const baseline = await ensureFinanceBaselineInTx(tx, schoolId);
      const years = await tx
        .select()
        .from(fiscalYears)
        .where(eq(fiscalYears.schoolId, schoolId))
        .orderBy(desc(fiscalYears.startDate));
      const periods = await tx
        .select()
        .from(fiscalPeriods)
        .where(eq(fiscalPeriods.schoolId, schoolId))
        .orderBy(asc(fiscalPeriods.startDate));
      const banks = await tx
        .select()
        .from(bankAccounts)
        .where(eq(bankAccounts.schoolId, schoolId))
        .orderBy(asc(bankAccounts.name));
      const staff = await tx
        .select({
          id: staffProfiles.id,
          staffNo: staffProfiles.staffNo,
          firstName: staffProfiles.firstName,
          lastName: staffProfiles.lastName,
        })
        .from(staffProfiles)
        .where(eq(staffProfiles.schoolId, schoolId))
        .orderBy(asc(staffProfiles.firstName));

      return {
        settings: baseline.settings,
        fiscalYears: years,
        fiscalPeriods: periods,
        accounts: baseline.accounts.sort((a, b) => a.code.localeCompare(b.code)),
        costCentres: baseline.costCentres.sort((a, b) => a.name.localeCompare(b.name)),
        bankAccounts: banks,
        staff,
      };
    });
  }

  static async updateSettings(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const { settings } = await ensureFinanceBaselineInTx(tx, schoolId);
      const nextValues = {
        updatedAt: new Date(),
      };
      if (body.bursarApprovalLimit !== undefined) {
        nextValues.bursarApprovalLimit = fromCents(toCents(body.bursarApprovalLimit));
      }
      if (body.principalApprovalLimit !== undefined) {
        nextValues.principalApprovalLimit = fromCents(toCents(body.principalApprovalLimit));
      }
      if (body.strictBudgetEnforcement !== undefined) {
        nextValues.strictBudgetEnforcement = Boolean(body.strictBudgetEnforcement);
      }
      if (body.allowNegativeStock !== undefined) {
        nextValues.allowNegativeStock = Boolean(body.allowNegativeStock);
      }
      if (body.requireTwoPersonPaymentRelease !== undefined) {
        nextValues.requireTwoPersonPaymentRelease = Boolean(
          body.requireTwoPersonPaymentRelease,
        );
      }
      if (body.autoPostFeesToLedger !== undefined) {
        nextValues.autoPostFeesToLedger = Boolean(body.autoPostFeesToLedger);
      }
      const [updated] = await tx
        .update(financeSettings)
        .set(nextValues)
        .where(eq(financeSettings.id, settings.id))
        .returning();

      await recordAudit({
        action: "UPDATE",
        actorId: actor.id,
        schoolId,
        entityType: "FinanceSettings",
        entityId: updated.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: nextValues,
      });

      return updated;
    });
  }

  // --- Fiscal Years & Periods ---

  static async listFiscalYears(schoolId) {
    const db = getDatabase();
    await db.transaction((tx) => ensureFinanceBaselineInTx(tx, schoolId));
    const years = await db
      .select()
      .from(fiscalYears)
      .where(eq(fiscalYears.schoolId, schoolId))
      .orderBy(desc(fiscalYears.startDate));
    const periods = await db
      .select()
      .from(fiscalPeriods)
      .where(eq(fiscalPeriods.schoolId, schoolId))
      .orderBy(asc(fiscalPeriods.startDate));
    return years.map((y) => ({
      ...y,
      periods: periods.filter((p) => p.fiscalYearId === y.id),
    }));
  }

  static async createFiscalYear(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [year] = await tx
        .insert(fiscalYears)
        .values({
          id: randomUUID(),
          schoolId,
          name: body.name,
          startDate: body.startDate,
          endDate: body.endDate,
          status: "OPEN",
        })
        .returning();

      let createdPeriods = [];
      if (Array.isArray(body.periods) && body.periods.length > 0) {
        createdPeriods = await tx
          .insert(fiscalPeriods)
          .values(
            body.periods.map((p) => ({
              id: randomUUID(),
              schoolId,
              fiscalYearId: year.id,
              name: p.name,
              startDate: p.startDate,
              endDate: p.endDate,
              termId: p.termId || null,
              status: "OPEN",
            })),
          )
          .returning();
      }

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "FiscalYear",
        entityId: year.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { name: year.name },
      });

      return { ...year, periods: createdPeriods };
    });
  }

  static async addFiscalPeriod(schoolId, fiscalYearId, actor, body) {
    const db = getDatabase();
    const [year] = await db
      .select()
      .from(fiscalYears)
      .where(and(eq(fiscalYears.id, fiscalYearId), eq(fiscalYears.schoolId, schoolId)))
      .limit(1);
    if (!year) throw new NotFoundError("Fiscal year not found.");
    if (year.status === "CLOSED") {
      throw new ConflictError("Cannot add periods to a closed fiscal year.");
    }
    const [period] = await db
      .insert(fiscalPeriods)
      .values({
        id: randomUUID(),
        schoolId,
        fiscalYearId: year.id,
        name: body.name,
        startDate: body.startDate,
        endDate: body.endDate,
        termId: body.termId || null,
        status: "OPEN",
      })
      .returning();
    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "FiscalPeriod",
      entityId: period.id,
      metadata: { name: period.name },
    });
    return period;
  }

  static async getPeriodCloseChecklist(schoolId, periodId) {
    const db = getDatabase();
    const [period] = await db
      .select()
      .from(fiscalPeriods)
      .where(and(eq(fiscalPeriods.id, periodId), eq(fiscalPeriods.schoolId, schoolId)))
      .limit(1);
    if (!period) throw new NotFoundError("Fiscal period not found.");

    const [unpostedExpenses] = await db
      .select({ count: sql`count(*)::int` })
      .from(expenses)
      .where(
        and(
          eq(expenses.schoolId, schoolId),
          gte(expenses.date, period.startDate),
          lte(expenses.date, period.endDate),
          inArray(expenses.status, ["DRAFT", "SUBMITTED", "APPROVED"]),
        ),
      );
    const [unmatchedStatements] = await db
      .select({ count: sql`count(*)::int` })
      .from(bankStatementLines)
      .where(
        and(
          eq(bankStatementLines.schoolId, schoolId),
          gte(bankStatementLines.date, period.startDate),
          lte(bankStatementLines.date, period.endDate),
          eq(bankStatementLines.status, "UNMATCHED"),
        ),
      );
    const [unpostedStocktakes] = await db
      .select({ count: sql`count(*)::int` })
      .from(stocktakes)
      .where(
        and(
          eq(stocktakes.schoolId, schoolId),
          gte(stocktakes.date, period.startDate),
          lte(stocktakes.date, period.endDate),
          inArray(stocktakes.status, ["OPEN", "COUNTED"]),
        ),
      );
    const [unpaidInvoices] = await db
      .select({ count: sql`count(*)::int` })
      .from(supplierInvoices)
      .where(
        and(
          eq(supplierInvoices.schoolId, schoolId),
          eq(supplierInvoices.matchStatus, "MISMATCH"),
          inArray(supplierInvoices.status, ["UNPAID", "PARTIALLY_PAID"]),
        ),
      );

    return {
      period,
      checks: {
        unpostedExpensesCount: unpostedExpenses?.count ?? 0,
        unmatchedStatementsCount: unmatchedStatements?.count ?? 0,
        unpostedStocktakesCount: unpostedStocktakes?.count ?? 0,
        mismatchedSupplierInvoicesCount: unpaidInvoices?.count ?? 0,
      },
      manualChecklist: period.checklist || {},
    };
  }

  static async lockFiscalPeriod(schoolId, periodId, actor, body = {}, auditCtx = {}) {
    const db = getDatabase();
    const [period] = await db
      .select()
      .from(fiscalPeriods)
      .where(and(eq(fiscalPeriods.id, periodId), eq(fiscalPeriods.schoolId, schoolId)))
      .limit(1);
    if (!period) throw new NotFoundError("Fiscal period not found.");
    if (period.status === "LOCKED") return period;

    const [updated] = await db
      .update(fiscalPeriods)
      .set({
        status: "LOCKED",
        lockedById: actor.id,
        lockedAt: new Date(),
        checklist: { ...(period.checklist || {}), ...(body.checklist || {}) },
        updatedAt: new Date(),
      })
      .where(eq(fiscalPeriods.id, period.id))
      .returning();

    await recordAudit({
      action: "PERIOD_LOCKED",
      actorId: actor.id,
      schoolId,
      entityType: "FiscalPeriod",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { action: "LOCK", periodName: updated.name },
    });

    return updated;
  }

  static async reopenFiscalPeriod(schoolId, periodId, actor, auditCtx = {}) {
    const db = getDatabase();
    const [period] = await db
      .select()
      .from(fiscalPeriods)
      .where(and(eq(fiscalPeriods.id, periodId), eq(fiscalPeriods.schoolId, schoolId)))
      .limit(1);
    if (!period) throw new NotFoundError("Fiscal period not found.");

    const [year] = await db
      .select()
      .from(fiscalYears)
      .where(eq(fiscalYears.id, period.fiscalYearId))
      .limit(1);
    if (year?.status === "CLOSED") {
      throw new ConflictError("Cannot reopen a period inside a closed fiscal year.");
    }

    const [updated] = await db
      .update(fiscalPeriods)
      .set({ status: "OPEN", updatedAt: new Date() })
      .where(eq(fiscalPeriods.id, period.id))
      .returning();

    await recordAudit({
      action: "PERIOD_LOCKED",
      actorId: actor.id,
      schoolId,
      entityType: "FiscalPeriod",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { action: "REOPEN", periodName: updated.name },
    });

    return updated;
  }

  // --- Chart of Accounts & Cost Centres ---

  static async listAccounts(schoolId) {
    const db = getDatabase();
    const { accounts: rows } = await db.transaction((tx) =>
      ensureFinanceBaselineInTx(tx, schoolId),
    );
    return rows.sort((a, b) => a.code.localeCompare(b.code));
  }

  static async createAccount(schoolId, actor, body) {
    const db = getDatabase();
    const normalBalance =
      body.normalBalance ||
      (["ASSET", "EXPENSE"].includes(body.type) ? "DEBIT" : "CREDIT");

    const [existing] = await db
      .select({ id: accounts.id })
      .from(accounts)
      .where(
        and(
          eq(accounts.schoolId, schoolId),
          sql`upper(btrim(${accounts.code})) = upper(btrim(${body.code}))`,
        ),
      )
      .limit(1);
    if (existing) {
      throw new ConflictError(`An account with code "${body.code}" already exists.`);
    }

    const [created] = await db
      .insert(accounts)
      .values({
        id: randomUUID(),
        schoolId,
        code: body.code.trim().toUpperCase(),
        name: body.name.trim(),
        type: body.type,
        parentId: body.parentId || null,
        isPostable: body.isPostable ?? true,
        normalBalance,
        description: body.description || null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "GlAccount",
      entityId: created.id,
      metadata: { code: created.code, name: created.name },
    });

    return created;
  }

  static async updateAccount(schoolId, accountId, actor, body) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, accountId), eq(accounts.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Account not found.");

    const [updated] = await db
      .update(accounts)
      .set({
        name: body.name ?? existing.name,
        isPostable: body.isPostable ?? existing.isPostable,
        description: body.description !== undefined ? body.description : existing.description,
        isActive: body.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(accounts.id, existing.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "GlAccount",
      entityId: updated.id,
      metadata: body,
    });
    return updated;
  }

  static async listCostCentres(schoolId) {
    const db = getDatabase();
    await db.transaction((tx) => ensureFinanceBaselineInTx(tx, schoolId));
    const rows = await db
      .select({
        id: costCentres.id,
        schoolId: costCentres.schoolId,
        code: costCentres.code,
        name: costCentres.name,
        departmentId: costCentres.departmentId,
        headStaffId: costCentres.headStaffId,
        isActive: costCentres.isActive,
        headFirstName: staffProfiles.firstName,
        headLastName: staffProfiles.lastName,
      })
      .from(costCentres)
      .leftJoin(staffProfiles, eq(staffProfiles.id, costCentres.headStaffId))
      .where(eq(costCentres.schoolId, schoolId))
      .orderBy(asc(costCentres.name));

    return rows.map((r) => ({
      ...r,
      headStaffName:
        r.headFirstName || r.headLastName
          ? `${r.headFirstName || ""} ${r.headLastName || ""}`.trim()
          : null,
    }));
  }

  static async createCostCentre(schoolId, actor, body) {
    const db = getDatabase();
    const [created] = await db
      .insert(costCentres)
      .values({
        id: randomUUID(),
        schoolId,
        code: body.code.trim().toUpperCase(),
        name: body.name.trim(),
        departmentId: body.departmentId || null,
        headStaffId: body.headStaffId || null,
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "CostCentre",
      entityId: created.id,
      metadata: { code: created.code, name: created.name },
    });
    return created;
  }

  static async updateCostCentre(schoolId, id, actor, body) {
    const db = getDatabase();
    const [existing] = await db
      .select()
      .from(costCentres)
      .where(and(eq(costCentres.id, id), eq(costCentres.schoolId, schoolId)))
      .limit(1);
    if (!existing) throw new NotFoundError("Cost centre not found.");

    const [updated] = await db
      .update(costCentres)
      .set({
        name: body.name ?? existing.name,
        departmentId:
          body.departmentId !== undefined ? body.departmentId : existing.departmentId,
        headStaffId:
          body.headStaffId !== undefined ? body.headStaffId : existing.headStaffId,
        isActive: body.isActive ?? existing.isActive,
        updatedAt: new Date(),
      })
      .where(eq(costCentres.id, existing.id))
      .returning();

    await recordAudit({
      action: "UPDATE",
      actorId: actor.id,
      schoolId,
      entityType: "CostCentre",
      entityId: updated.id,
      metadata: body,
    });
    return updated;
  }

  // --- Journal Entries & Fees Sync ---

  static async listJournals(schoolId, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(journalEntries.schoolId, schoolId)];
    if (filters.sourceType) {
      conditions.push(eq(journalEntries.sourceType, filters.sourceType));
    }
    if (filters.periodId) {
      conditions.push(eq(journalEntries.periodId, filters.periodId));
    }
    if (filters.fromDate) {
      conditions.push(gte(journalEntries.date, filters.fromDate));
    }
    if (filters.toDate) {
      conditions.push(lte(journalEntries.date, filters.toDate));
    }

    const entries = await db
      .select()
      .from(journalEntries)
      .where(and(...conditions))
      .orderBy(desc(journalEntries.date), desc(journalEntries.createdAt))
      .limit(Number(filters.limit) || 100);

    if (entries.length === 0) return [];
    const entryIds = entries.map((e) => e.id);
    const lines = await db
      .select({
        id: journalLines.id,
        entryId: journalLines.entryId,
        accountId: journalLines.accountId,
        accountCode: accounts.code,
        accountName: accounts.name,
        debit: journalLines.debit,
        credit: journalLines.credit,
        costCentreId: journalLines.costCentreId,
        costCentreName: costCentres.name,
        memo: journalLines.memo,
      })
      .from(journalLines)
      .leftJoin(accounts, eq(accounts.id, journalLines.accountId))
      .leftJoin(costCentres, eq(costCentres.id, journalLines.costCentreId))
      .where(inArray(journalLines.entryId, entryIds));

    const linesByEntry = new Map();
    for (const line of lines) {
      if (!linesByEntry.has(line.entryId)) linesByEntry.set(line.entryId, []);
      linesByEntry.get(line.entryId).push(line);
    }

    return entries.map((e) => {
      const entryLines = linesByEntry.get(e.id) || [];
      const totalCents = entryLines.reduce((acc, l) => acc + toCents(l.debit), 0);
      return {
        ...e,
        totalAmount: fromCents(totalCents),
        lines: entryLines,
      };
    });
  }

  static async createManualJournal(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction((tx) =>
      postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        { ...body, sourceType: "MANUAL" },
        auditCtx,
      ),
    );
  }

  static async reverseJournal(schoolId, entryId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [original] = await tx
        .select()
        .from(journalEntries)
        .where(
          and(eq(journalEntries.id, entryId), eq(journalEntries.schoolId, schoolId)),
        )
        .limit(1)
        .for("update");
      if (!original) throw new NotFoundError("Journal entry not found.");
      if (original.status === "REVERSED" || original.reversedByEntryId) {
        throw new ConflictError("This journal entry has already been reversed.");
      }

      const originalLines = await tx
        .select()
        .from(journalLines)
        .where(eq(journalLines.entryId, original.id));

      const reversal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: body.date || todayDateStr(),
          sourceType: "ADJUSTMENT",
          sourceId: original.id,
          reversesEntryId: original.id,
          description: `Reversal of ${original.entryNo}: ${body.reason}`,
          lines: originalLines.map((l) => ({
            accountId: l.accountId,
            debit: l.credit,
            credit: l.debit,
            costCentreId: l.costCentreId,
            memo: `Reversal (${body.reason})`,
          })),
        },
        auditCtx,
      );

      await tx
        .update(journalEntries)
        .set({
          status: "REVERSED",
          reversedByEntryId: reversal.id,
        })
        .where(eq(journalEntries.id, original.id));

      await recordAudit({
        action: "JOURNAL_REVERSED",
        actorId: actor.id,
        schoolId,
        entityType: "JournalEntry",
        entityId: original.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: {
          originalEntryNo: original.entryNo,
          reversalEntryNo: reversal.entryNo,
          reason: body.reason,
        },
      });

      return reversal;
    });
  }

  static async syncFeesToLedger(schoolId, actor) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const schoolInvoices = await tx
        .select()
        .from(invoices)
        .where(eq(invoices.schoolId, schoolId))
        .orderBy(asc(invoices.issuedAt));
      const schoolPayments = await tx
        .select()
        .from(payments)
        .where(and(eq(payments.schoolId, schoolId), eq(payments.status, "COMPLETED")))
        .orderBy(asc(payments.transactionDate));

      const existingJournals = await tx
        .select({
          sourceType: journalEntries.sourceType,
          sourceId: journalEntries.sourceId,
        })
        .from(journalEntries)
        .where(
          and(
            eq(journalEntries.schoolId, schoolId),
            inArray(journalEntries.sourceType, ["FEE_INVOICE", "FEE_PAYMENT"]),
          ),
        );

      const postedSet = new Set(
        existingJournals.map((j) => `${j.sourceType}:${j.sourceId}`),
      );

      let postedInvoices = 0;
      let postedPayments = 0;

      for (const inv of schoolInvoices) {
        if (postedSet.has(`FEE_INVOICE:${inv.id}`)) continue;
        const created = await postFeeInvoiceToLedgerInTx(tx, schoolId, inv, actor);
        if (created) postedInvoices += 1;
      }

      for (const pay of schoolPayments) {
        if (postedSet.has(`FEE_PAYMENT:${pay.id}`)) continue;
        const created = await postFeePaymentToLedgerInTx(tx, schoolId, pay, actor);
        if (created) postedPayments += 1;
      }

      return { postedInvoices, postedPayments };
    });
  }

  // --- Budgets & Budget Check ---

  static async checkBudgetImpact(tx, schoolId, { accountId, costCentreId, date, amount }) {
    const [settings] = await tx
      .select()
      .from(financeSettings)
      .where(eq(financeSettings.schoolId, schoolId))
      .limit(1);

    const dateStr = date || todayDateStr();
    const [fy] = await tx
      .select()
      .from(fiscalYears)
      .where(
        and(
          eq(fiscalYears.schoolId, schoolId),
          lte(fiscalYears.startDate, dateStr),
          gte(fiscalYears.endDate, dateStr),
        ),
      )
      .limit(1);

    if (!fy) {
      return evaluateBudgetCheck({
        budgetedCents: 0,
        spentCents: 0,
        requestedCents: toCents(amount),
        strictBudgetEnforcement: false,
      });
    }

    const activeBudgets = await tx
      .select()
      .from(budgets)
      .where(
        and(
          eq(budgets.schoolId, schoolId),
          eq(budgets.fiscalYearId, fy.id),
          inArray(budgets.status, ["APPROVED", "LOCKED"]),
        ),
      );

    if (activeBudgets.length === 0) {
      return evaluateBudgetCheck({
        budgetedCents: 0,
        spentCents: 0,
        requestedCents: toCents(amount),
        strictBudgetEnforcement: false,
      });
    }

    const budgetIds = activeBudgets.map((b) => b.id);
    const matchingLines = await tx
      .select()
      .from(budgetLines)
      .where(
        and(
          eq(budgetLines.schoolId, schoolId),
          inArray(budgetLines.budgetId, budgetIds),
          eq(budgetLines.accountId, accountId),
          eq(budgetLines.costCentreId, costCentreId),
        ),
      );

    const budgetedCents = matchingLines.reduce((acc, l) => acc + toCents(l.amount), 0);

    const actualLines = await tx
      .select({
        debit: journalLines.debit,
        credit: journalLines.credit,
      })
      .from(journalLines)
      .innerJoin(journalEntries, eq(journalEntries.id, journalLines.entryId))
      .where(
        and(
          eq(journalLines.schoolId, schoolId),
          eq(journalLines.accountId, accountId),
          eq(journalLines.costCentreId, costCentreId),
          gte(journalEntries.date, fy.startDate),
          lte(journalEntries.date, fy.endDate),
        ),
      );

    const spentCents = actualLines.reduce(
      (acc, l) => acc + (toCents(l.debit) - toCents(l.credit)),
      0,
    );

    return evaluateBudgetCheck({
      budgetedCents,
      spentCents: Math.max(0, spentCents),
      requestedCents: toCents(amount),
      strictBudgetEnforcement: Boolean(settings?.strictBudgetEnforcement),
    });
  }

  static async listBudgets(schoolId) {
    const db = getDatabase();
    const list = await db
      .select({
        id: budgets.id,
        schoolId: budgets.schoolId,
        fiscalYearId: budgets.fiscalYearId,
        fiscalYearName: fiscalYears.name,
        name: budgets.name,
        notes: budgets.notes,
        status: budgets.status,
        approvedAt: budgets.approvedAt,
        createdAt: budgets.createdAt,
      })
      .from(budgets)
      .leftJoin(fiscalYears, eq(fiscalYears.id, budgets.fiscalYearId))
      .where(eq(budgets.schoolId, schoolId))
      .orderBy(desc(budgets.createdAt));

    if (list.length === 0) return [];
    const lines = await db
      .select({
        id: budgetLines.id,
        budgetId: budgetLines.budgetId,
        accountId: budgetLines.accountId,
        accountCode: accounts.code,
        accountName: accounts.name,
        costCentreId: budgetLines.costCentreId,
        costCentreName: costCentres.name,
        periodId: budgetLines.periodId,
        amount: budgetLines.amount,
        notes: budgetLines.notes,
      })
      .from(budgetLines)
      .leftJoin(accounts, eq(accounts.id, budgetLines.accountId))
      .leftJoin(costCentres, eq(costCentres.id, budgetLines.costCentreId))
      .where(inArray(budgetLines.budgetId, list.map((b) => b.id)));

    const byBudget = new Map();
    for (const l of lines) {
      if (!byBudget.has(l.budgetId)) byBudget.set(l.budgetId, []);
      byBudget.get(l.budgetId).push(l);
    }

    return list.map((b) => {
      const bLines = byBudget.get(b.id) || [];
      const totalCents = bLines.reduce((acc, l) => acc + toCents(l.amount), 0);
      return { ...b, totalAmount: fromCents(totalCents), lines: bLines };
    });
  }

  static async createBudget(schoolId, actor, body) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [fy] = await tx
        .select()
        .from(fiscalYears)
        .where(
          and(eq(fiscalYears.id, body.fiscalYearId), eq(fiscalYears.schoolId, schoolId)),
        )
        .limit(1);
      if (!fy) throw new NotFoundError("Fiscal year not found.");

      const [budget] = await tx
        .insert(budgets)
        .values({
          id: randomUUID(),
          schoolId,
          fiscalYearId: fy.id,
          name: body.name,
          notes: body.notes || null,
          status: "DRAFT",
          createdById: actor.id,
        })
        .returning();

      let insertedLines = [];
      if (body.lines?.length > 0) {
        insertedLines = await tx
          .insert(budgetLines)
          .values(
            body.lines.map((l) => ({
              id: randomUUID(),
              schoolId,
              budgetId: budget.id,
              accountId: l.accountId,
              costCentreId: l.costCentreId,
              periodId: l.periodId || null,
              amount: fromCents(toCents(l.amount)),
              notes: l.notes || null,
            })),
          )
          .returning();
      }

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "Budget",
        entityId: budget.id,
        metadata: { name: budget.name },
      });

      return { ...budget, lines: insertedLines };
    });
  }

  static async upsertBudgetLines(schoolId, budgetId, actor, body) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [budget] = await tx
        .select()
        .from(budgets)
        .where(and(eq(budgets.id, budgetId), eq(budgets.schoolId, schoolId)))
        .limit(1);
      if (!budget) throw new NotFoundError("Budget not found.");
      if (budget.status === "LOCKED") {
        throw new ConflictError("Locked budgets cannot be modified.");
      }

      await tx.delete(budgetLines).where(eq(budgetLines.budgetId, budget.id));
      const inserted = await tx
        .insert(budgetLines)
        .values(
          body.lines.map((l) => ({
            id: randomUUID(),
            schoolId,
            budgetId: budget.id,
            accountId: l.accountId,
            costCentreId: l.costCentreId,
            periodId: l.periodId || null,
            amount: fromCents(toCents(l.amount)),
            notes: l.notes || null,
          })),
        )
        .returning();

      await tx
        .update(budgets)
        .set({ updatedAt: new Date() })
        .where(eq(budgets.id, budget.id));

      return { ...budget, lines: inserted };
    });
  }

  static async approveOrLockBudget(schoolId, budgetId, actor, targetStatus, auditCtx) {
    const db = getDatabase();
    const [budget] = await db
      .select()
      .from(budgets)
      .where(and(eq(budgets.id, budgetId), eq(budgets.schoolId, schoolId)))
      .limit(1);
    if (!budget) throw new NotFoundError("Budget not found.");
    if (targetStatus === "APPROVED" && budget.createdById) {
      assertTwoPersonSoD(budget.createdById, actor.id, "approve");
    }

    const [updated] = await db
      .update(budgets)
      .set({
        status: targetStatus,
        approvedById: actor.id,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(budgets.id, budget.id))
      .returning();

    await recordAudit({
      action: "BUDGET_APPROVED",
      actorId: actor.id,
      schoolId,
      entityType: "Budget",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { status: targetStatus },
    });

    return updated;
  }

  // --- Expenses ---

  static async listExpenses(schoolId, actor, filters = {}) {
    const db = getDatabase();
    const conditions = [eq(expenses.schoolId, schoolId)];
    if (filters.status) conditions.push(eq(expenses.status, filters.status));
    if (filters.costCentreId) conditions.push(eq(expenses.costCentreId, filters.costCentreId));
    if (filters.mineOnly || (!["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(actor.role) && !(actor.role === "STAFF" && actor.modulePermissions?.includes("FINANCE")))) {
      conditions.push(eq(expenses.submittedById, actor.id));
    }

    const rows = await db
      .select({
        id: expenses.id,
        expenseNo: expenses.expenseNo,
        date: expenses.date,
        payeeName: expenses.payeeName,
        supplierId: expenses.supplierId,
        accountId: expenses.accountId,
        accountCode: accounts.code,
        accountName: accounts.name,
        costCentreId: expenses.costCentreId,
        costCentreName: costCentres.name,
        amount: expenses.amount,
        taxAmount: expenses.taxAmount,
        paymentMethod: expenses.paymentMethod,
        bankAccountId: expenses.bankAccountId,
        reference: expenses.reference,
        receiptUrl: expenses.receiptUrl,
        description: expenses.description,
        status: expenses.status,
        rejectionReason: expenses.rejectionReason,
        submittedById: expenses.submittedById,
        submittedByName: users.fullName,
        approvedById: expenses.approvedById,
        approvedAt: expenses.approvedAt,
        paidAt: expenses.paidAt,
        journalEntryId: expenses.journalEntryId,
        createdAt: expenses.createdAt,
      })
      .from(expenses)
      .leftJoin(accounts, eq(accounts.id, expenses.accountId))
      .leftJoin(costCentres, eq(costCentres.id, expenses.costCentreId))
      .leftJoin(users, eq(users.id, expenses.submittedById))
      .where(and(...conditions))
      .orderBy(desc(expenses.date), desc(expenses.createdAt));

    return rows;
  }

  static async createExpense(schoolId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const { settings } = await ensureFinanceBaselineInTx(tx, schoolId);
      const [acc] = await tx
        .select()
        .from(accounts)
        .where(and(eq(accounts.id, body.accountId), eq(accounts.schoolId, schoolId)))
        .limit(1);
      if (!acc || !acc.isPostable) throw new BadRequestError("Valid postable GL account required.");

      const [cc] = await tx
        .select()
        .from(costCentres)
        .where(and(eq(costCentres.id, body.costCentreId), eq(costCentres.schoolId, schoolId)))
        .limit(1);
      if (!cc) throw new NotFoundError("Cost centre not found.");

      if (body.supplierId) {
        const [sup] = await tx
          .select()
          .from(suppliers)
          .where(and(eq(suppliers.id, body.supplierId), eq(suppliers.schoolId, schoolId)))
          .limit(1);
        if (!sup) throw new NotFoundError("Supplier not found.");
      }

      const budgetCheck = await FinanceService.checkBudgetImpact(tx, schoolId, {
        accountId: body.accountId,
        costCentreId: body.costCentreId,
        date: body.date,
        amount: body.amount,
      });
      if (budgetCheck.blocked) {
        throw new ConflictError(budgetCheck.warning || "Blocked by strict budget enforcement.");
      }

      const expenseNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextExpenseSeq",
        "EXP",
        body.date,
      );

      const [created] = await tx
        .insert(expenses)
        .values({
          id: randomUUID(),
          schoolId,
          expenseNo,
          date: body.date,
          payeeName: body.payeeName,
          supplierId: body.supplierId || null,
          accountId: body.accountId,
          costCentreId: body.costCentreId,
          amount: fromCents(toCents(body.amount)),
          taxAmount: fromCents(toCents(body.taxAmount ?? 0)),
          paymentMethod: body.paymentMethod,
          bankAccountId: body.bankAccountId || null,
          reference: body.reference || null,
          receiptUrl: body.receiptUrl || null,
          description: body.description,
          status: body.submitImmediately ? "SUBMITTED" : "DRAFT",
          submittedById: actor.id,
        })
        .returning();

      const approvalTier = determineApprovalTier(created.amount, settings);

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "Expense",
        entityId: created.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { expenseNo, amount: created.amount, status: created.status, approvalTier },
      });

      return { ...created, budgetCheck, approvalTier };
    });
  }

  static async submitExpense(schoolId, expenseId, actor) {
    const db = getDatabase();
    const [exp] = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.schoolId, schoolId)))
      .limit(1);
    if (!exp) throw new NotFoundError("Expense not found.");
    if (!["DRAFT", "REJECTED"].includes(exp.status)) {
      throw new ConflictError(`Expense in status ${exp.status} cannot be submitted.`);
    }
    const [updated] = await db
      .update(expenses)
      .set({
        status: "SUBMITTED",
        submittedById: exp.submittedById || actor.id,
        rejectionReason: null,
        updatedAt: new Date(),
      })
      .where(eq(expenses.id, exp.id))
      .returning();
    return updated;
  }

  static async approveExpense(schoolId, expenseId, actor, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const { settings } = await ensureFinanceBaselineInTx(tx, schoolId);
      const [exp] = await tx
        .select()
        .from(expenses)
        .where(and(eq(expenses.id, expenseId), eq(expenses.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!exp) throw new NotFoundError("Expense not found.");
      if (exp.status !== "SUBMITTED") {
        throw new ConflictError("Only SUBMITTED expenses can be approved.");
      }

      assertTwoPersonSoD(exp.submittedById, actor.id, "approve");

      const tier = determineApprovalTier(exp.amount, settings);
      if (
        tier === "PRINCIPAL" &&
        !["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(actor.role)
      ) {
        throw new ForbiddenError(
          `Expenses above ${settings.bursarApprovalLimit} require Principal/Manager/Admin approval.`,
        );
      }
      if (tier === "BOARD" && !["ADMIN", "SUPER_ADMIN"].includes(actor.role)) {
        throw new ForbiddenError(
          `Expenses above ${settings.principalApprovalLimit} require Admin/Board-level approval.`,
        );
      }

      const budgetCheck = await FinanceService.checkBudgetImpact(tx, schoolId, {
        accountId: exp.accountId,
        costCentreId: exp.costCentreId,
        date: exp.date,
        amount: exp.amount,
      });
      if (budgetCheck.blocked) {
        throw new ConflictError(budgetCheck.warning || "Blocked by strict budget policy.");
      }

      const [updated] = await tx
        .update(expenses)
        .set({
          status: "APPROVED",
          approvedById: actor.id,
          approvedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(expenses.id, exp.id))
        .returning();

      await recordAudit({
        action: "EXPENSE_DECISION",
        actorId: actor.id,
        schoolId,
        entityType: "Expense",
        entityId: updated.id,
        ipAddress: auditCtx.ipAddress,
        userAgent: auditCtx.userAgent,
        metadata: { decision: "APPROVED", amount: updated.amount, tier },
      });

      return { ...updated, budgetCheck, approvalTier: tier };
    });
  }

  static async rejectExpense(schoolId, expenseId, actor, reason, auditCtx) {
    const db = getDatabase();
    const [exp] = await db
      .select()
      .from(expenses)
      .where(and(eq(expenses.id, expenseId), eq(expenses.schoolId, schoolId)))
      .limit(1);
    if (!exp) throw new NotFoundError("Expense not found.");
    if (exp.status !== "SUBMITTED") {
      throw new ConflictError("Only SUBMITTED expenses can be rejected.");
    }
    const [updated] = await db
      .update(expenses)
      .set({
        status: "REJECTED",
        rejectionReason: reason,
        approvedById: actor.id,
        approvedAt: new Date(),
        updatedAt: new Date(),
      })
      .where(eq(expenses.id, exp.id))
      .returning();

    await recordAudit({
      action: "EXPENSE_DECISION",
      actorId: actor.id,
      schoolId,
      entityType: "Expense",
      entityId: updated.id,
      ipAddress: auditCtx.ipAddress,
      userAgent: auditCtx.userAgent,
      metadata: { decision: "REJECTED", reason },
    });

    return updated;
  }

  static async payExpense(schoolId, expenseId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const [exp] = await tx
        .select()
        .from(expenses)
        .where(and(eq(expenses.id, expenseId), eq(expenses.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!exp) throw new NotFoundError("Expense not found.");
      if (exp.status !== "APPROVED") {
        throw new ConflictError("Expense must be APPROVED before payment & GL posting.");
      }

      const bankAccountId = body.bankAccountId || exp.bankAccountId;
      let cashLedgerAccountId = null;
      if (bankAccountId) {
        const [bank] = await tx
          .select()
          .from(bankAccounts)
          .where(and(eq(bankAccounts.id, bankAccountId), eq(bankAccounts.schoolId, schoolId)))
          .limit(1);
        if (!bank) throw new NotFoundError("Bank/cash account not found.");
        cashLedgerAccountId = bank.ledgerAccountId;
      } else {
        const method = body.paymentMethod || exp.paymentMethod;
        const sysKey =
          method === "CASH"
            ? "CASH_ON_HAND"
            : method === "MPESA"
              ? "MPESA_COLLECTION"
              : "BANK_MAIN";
        cashLedgerAccountId = (await getSystemAccount(tx, schoolId, sysKey)).id;
      }

      const totalCents = toCents(exp.amount);
      const taxCents = toCents(exp.taxAmount);
      const netExpenseCents = Math.max(0, totalCents - taxCents);
      const lines = [];

      if (taxCents > 0 && netExpenseCents > 0) {
        const vatInputAcc = await getSystemAccount(tx, schoolId, "VAT_INPUT");
        lines.push({
          accountId: exp.accountId,
          debit: fromCents(netExpenseCents),
          credit: "0.00",
          costCentreId: exp.costCentreId,
          memo: exp.description,
        });
        lines.push({
          accountId: vatInputAcc.id,
          debit: fromCents(taxCents),
          credit: "0.00",
          memo: `VAT on ${exp.expenseNo}`,
        });
      } else {
        lines.push({
          accountId: exp.accountId,
          debit: fromCents(totalCents),
          credit: "0.00",
          costCentreId: exp.costCentreId,
          memo: exp.description,
        });
      }

      lines.push({
        accountId: cashLedgerAccountId,
        debit: "0.00",
        credit: fromCents(totalCents),
        memo: `Payment ${exp.expenseNo} to ${exp.payeeName}`,
      });

      const journal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: body.date || exp.date,
          sourceType: "EXPENSE",
          sourceId: exp.id,
          description: `Expense ${exp.expenseNo}: ${exp.payeeName} — ${exp.description}`,
          approvedById: exp.approvedById,
          lines,
        },
        auditCtx,
      );

      const [updated] = await tx
        .update(expenses)
        .set({
          status: "PAID",
          bankAccountId: bankAccountId || null,
          paymentMethod: body.paymentMethod || exp.paymentMethod,
          reference: body.reference || exp.reference,
          paidById: actor.id,
          paidAt: new Date(),
          journalEntryId: journal.id,
          updatedAt: new Date(),
        })
        .where(eq(expenses.id, exp.id))
        .returning();

      return { ...updated, journalEntry: journal };
    });
  }

  // --- Petty Cash ---

  static async listPettyCashFloats(schoolId) {
    const db = getDatabase();
    const floats = await db
      .select({
        id: pettyCashFloats.id,
        name: pettyCashFloats.name,
        custodianStaffId: pettyCashFloats.custodianStaffId,
        custodianFirstName: staffProfiles.firstName,
        custodianLastName: staffProfiles.lastName,
        ledgerAccountId: pettyCashFloats.ledgerAccountId,
        bankAccountId: pettyCashFloats.bankAccountId,
        imprestAmount: pettyCashFloats.imprestAmount,
        currentBalance: pettyCashFloats.currentBalance,
        isActive: pettyCashFloats.isActive,
      })
      .from(pettyCashFloats)
      .leftJoin(staffProfiles, eq(staffProfiles.id, pettyCashFloats.custodianStaffId))
      .where(eq(pettyCashFloats.schoolId, schoolId))
      .orderBy(asc(pettyCashFloats.name));

    const vouchers = await db
      .select({
        id: pettyCashVouchers.id,
        floatId: pettyCashVouchers.floatId,
        voucherNo: pettyCashVouchers.voucherNo,
        date: pettyCashVouchers.date,
        type: pettyCashVouchers.type,
        payeeName: pettyCashVouchers.payeeName,
        accountId: pettyCashVouchers.accountId,
        accountName: accounts.name,
        costCentreId: pettyCashVouchers.costCentreId,
        costCentreName: costCentres.name,
        amount: pettyCashVouchers.amount,
        purpose: pettyCashVouchers.purpose,
        receiptUrl: pettyCashVouchers.receiptUrl,
        status: pettyCashVouchers.status,
        journalEntryId: pettyCashVouchers.journalEntryId,
      })
      .from(pettyCashVouchers)
      .leftJoin(accounts, eq(accounts.id, pettyCashVouchers.accountId))
      .leftJoin(costCentres, eq(costCentres.id, pettyCashVouchers.costCentreId))
      .where(eq(pettyCashVouchers.schoolId, schoolId))
      .orderBy(desc(pettyCashVouchers.date), desc(pettyCashVouchers.createdAt));

    return floats.map((f) => ({
      ...f,
      custodianName: `${f.custodianFirstName || ""} ${f.custodianLastName || ""}`.trim(),
      vouchers: vouchers.filter((v) => v.floatId === f.id),
    }));
  }

  static async createPettyCashFloat(schoolId, actor, body) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      await ensureFinanceBaselineInTx(tx, schoolId);
      const ledgerAccountId =
        body.ledgerAccountId || (await getSystemAccount(tx, schoolId, "PETTY_CASH")).id;

      const [float] = await tx
        .insert(pettyCashFloats)
        .values({
          id: randomUUID(),
          schoolId,
          name: body.name,
          custodianStaffId: body.custodianStaffId,
          ledgerAccountId,
          bankAccountId: body.bankAccountId || null,
          imprestAmount: fromCents(toCents(body.imprestAmount)),
          currentBalance: fromCents(toCents(body.imprestAmount)),
        })
        .returning();

      await recordAudit({
        action: "CREATE",
        actorId: actor.id,
        schoolId,
        entityType: "PettyCashFloat",
        entityId: float.id,
        metadata: { name: float.name, imprestAmount: float.imprestAmount },
      });

      return float;
    });
  }

  static async createPettyCashVoucher(schoolId, floatId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [float] = await tx
        .select()
        .from(pettyCashFloats)
        .where(and(eq(pettyCashFloats.id, floatId), eq(pettyCashFloats.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!float) throw new NotFoundError("Petty cash float not found.");

      const balanceCents = toCents(float.currentBalance);
      const amountCents = toCents(body.amount);
      if (amountCents > balanceCents) {
        throw new ConflictError(
          `Petty cash float balance (${float.currentBalance}) is insufficient for ${fromCents(amountCents)}.`,
        );
      }

      const voucherNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextExpenseSeq",
        "PCV",
        body.date,
      );

      const journal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: body.date,
          sourceType: "PETTY_CASH",
          sourceId: voucherNo,
          description: `Petty cash ${voucherNo}: ${body.payeeName} — ${body.purpose}`,
          lines: [
            {
              accountId: body.accountId,
              debit: fromCents(amountCents),
              credit: "0.00",
              costCentreId: body.costCentreId || null,
              memo: body.purpose,
            },
            {
              accountId: float.ledgerAccountId,
              debit: "0.00",
              credit: fromCents(amountCents),
              memo: `Float: ${float.name}`,
            },
          ],
        },
        auditCtx,
      );

      const [voucher] = await tx
        .insert(pettyCashVouchers)
        .values({
          id: randomUUID(),
          schoolId,
          floatId: float.id,
          voucherNo,
          date: body.date,
          type: "DISBURSEMENT",
          payeeName: body.payeeName,
          accountId: body.accountId,
          costCentreId: body.costCentreId || null,
          amount: fromCents(amountCents),
          purpose: body.purpose,
          receiptUrl: body.receiptUrl || null,
          status: "POSTED",
          requestedById: actor.id,
          approvedById: actor.id,
          journalEntryId: journal.id,
        })
        .returning();

      const [updatedFloat] = await tx
        .update(pettyCashFloats)
        .set({
          currentBalance: fromCents(balanceCents - amountCents),
          updatedAt: new Date(),
        })
        .where(eq(pettyCashFloats.id, float.id))
        .returning();

      return { voucher, float: updatedFloat, journalEntry: journal };
    });
  }

  static async replenishPettyCash(schoolId, floatId, actor, body, auditCtx) {
    const db = getDatabase();
    return db.transaction(async (tx) => {
      const [float] = await tx
        .select()
        .from(pettyCashFloats)
        .where(and(eq(pettyCashFloats.id, floatId), eq(pettyCashFloats.schoolId, schoolId)))
        .limit(1)
        .for("update");
      if (!float) throw new NotFoundError("Petty cash float not found.");

      const imprestCents = toCents(float.imprestAmount);
      const currentCents = toCents(float.currentBalance);
      const defaultReplenish = Math.max(0, imprestCents - currentCents);
      const amountCents = body.amount ? toCents(body.amount) : defaultReplenish;
      if (amountCents <= 0) {
        throw new ConflictError("Float is already at or above its imprest amount.");
      }

      const bankAccountId = body.bankAccountId || float.bankAccountId;
      let sourceLedgerId = null;
      if (bankAccountId) {
        const [bank] = await tx
          .select()
          .from(bankAccounts)
          .where(and(eq(bankAccounts.id, bankAccountId), eq(bankAccounts.schoolId, schoolId)))
          .limit(1);
        sourceLedgerId = bank?.ledgerAccountId || null;
      }
      if (!sourceLedgerId) {
        sourceLedgerId = (await getSystemAccount(tx, schoolId, "BANK_MAIN")).id;
      }

      const dateStr = body.date || todayDateStr();
      const voucherNo = await nextFinanceSequence(
        tx,
        schoolId,
        "nextExpenseSeq",
        "PCR",
        dateStr,
      );

      const journal = await postJournalEntryInTx(
        tx,
        schoolId,
        actor,
        {
          date: dateStr,
          sourceType: "PETTY_CASH",
          sourceId: voucherNo,
          description: `Petty cash replenishment (${float.name}) ${body.reference || voucherNo}`,
          lines: [
            {
              accountId: float.ledgerAccountId,
              debit: fromCents(amountCents),
              credit: "0.00",
              memo: `Replenish ${float.name}`,
            },
            {
              accountId: sourceLedgerId,
              debit: "0.00",
              credit: fromCents(amountCents),
              memo: body.reference || "Imprest replenishment",
            },
          ],
        },
        auditCtx,
      );

      const [voucher] = await tx
        .insert(pettyCashVouchers)
        .values({
          id: randomUUID(),
          schoolId,
          floatId: float.id,
          voucherNo,
          date: dateStr,
          type: "REPLENISHMENT",
          payeeName: float.name,
          accountId: float.ledgerAccountId,
          amount: fromCents(amountCents),
          purpose: `Imprest replenishment ${body.reference || ""}`.trim(),
          status: "POSTED",
          requestedById: actor.id,
          approvedById: actor.id,
          journalEntryId: journal.id,
        })
        .returning();

      const [updatedFloat] = await tx
        .update(pettyCashFloats)
        .set({
          currentBalance: fromCents(currentCents + amountCents),
          updatedAt: new Date(),
        })
        .where(eq(pettyCashFloats.id, float.id))
        .returning();

      return { voucher, float: updatedFloat, journalEntry: journal };
    });
  }

  // --- Bank Accounts & Reconciliation ---

  static async listBankAccounts(schoolId) {
    const db = getDatabase();
    await db.transaction((tx) => ensureFinanceBaselineInTx(tx, schoolId));
    const banks = await db
      .select({
        id: bankAccounts.id,
        name: bankAccounts.name,
        type: bankAccounts.type,
        accountNumber: bankAccounts.accountNumber,
        bankName: bankAccounts.bankName,
        paybillOrTill: bankAccounts.paybillOrTill,
        ledgerAccountId: bankAccounts.ledgerAccountId,
        ledgerAccountCode: accounts.code,
        ledgerAccountName: accounts.name,
        openingBalance: bankAccounts.openingBalance,
        isActive: bankAccounts.isActive,
      })
      .from(bankAccounts)
      .leftJoin(accounts, eq(accounts.id, bankAccounts.ledgerAccountId))
      .where(eq(bankAccounts.schoolId, schoolId))
      .orderBy(asc(bankAccounts.name));

    const lines = await db
      .select({
        accountId: journalLines.accountId,
        debit: journalLines.debit,
        credit: journalLines.credit,
      })
      .from(journalLines)
      .where(eq(journalLines.schoolId, schoolId));

    const netByLedger = new Map();
    for (const l of lines) {
      netByLedger.set(
        l.accountId,
        (netByLedger.get(l.accountId) || 0) + (toCents(l.debit) - toCents(l.credit)),
      );
    }

    const stmtCounts = await db
      .select({
        bankAccountId: bankStatementLines.bankAccountId,
        unmatchedCount: sql`count(*) filter (where ${bankStatementLines.status} = 'UNMATCHED')::int`,
        matchedCount: sql`count(*) filter (where ${bankStatementLines.status} = 'MATCHED')::int`,
      })
      .from(bankStatementLines)
      .where(eq(bankStatementLines.schoolId, schoolId))
      .groupBy(bankStatementLines.bankAccountId);
    const countsByBank = new Map(stmtCounts.map((s) => [s.bankAccountId, s]));

    return banks.map((b) => {
      const ledgerBalanceCents =
        toCents(b.openingBalance) + (netByLedger.get(b.ledgerAccountId) || 0);
      const cnt = countsByBank.get(b.id) || { unmatchedCount: 0, matchedCount: 0 };
      return {
        ...b,
        ledgerBalance: fromCents(ledgerBalanceCents),
        unmatchedStatementLines: cnt.unmatchedCount,
        matchedStatementLines: cnt.matchedCount,
      };
    });
  }

  static async createBankAccount(schoolId, actor, body) {
    const db = getDatabase();
    const [acc] = await db
      .select()
      .from(accounts)
      .where(and(eq(accounts.id, body.ledgerAccountId), eq(accounts.schoolId, schoolId)))
      .limit(1);
    if (!acc) throw new NotFoundError("Linked GL account not found.");

    const [created] = await db
      .insert(bankAccounts)
      .values({
        id: randomUUID(),
        schoolId,
        name: body.name,
        type: body.type,
        accountNumber: body.accountNumber || null,
        bankName: body.bankName || null,
        paybillOrTill: body.paybillOrTill || null,
        ledgerAccountId: acc.id,
        openingBalance: fromCents(toCents(body.openingBalance ?? 0)),
      })
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "BankAccount",
      entityId: created.id,
      metadata: { name: created.name, type: created.type },
    });

    return created;
  }

  static async getReconciliationWorkspace(schoolId, bankAccountId) {
    const db = getDatabase();
    const [bank] = await db
      .select()
      .from(bankAccounts)
      .where(and(eq(bankAccounts.id, bankAccountId), eq(bankAccounts.schoolId, schoolId)))
      .limit(1);
    if (!bank) throw new NotFoundError("Bank/M-Pesa account not found.");

    const statementLines = await db
      .select()
      .from(bankStatementLines)
      .where(
        and(
          eq(bankStatementLines.schoolId, schoolId),
          eq(bankStatementLines.bankAccountId, bank.id),
        ),
      )
      .orderBy(desc(bankStatementLines.date), desc(bankStatementLines.createdAt));

    const matchedIds = new Set(
      statementLines.map((s) => s.matchedJournalLineId).filter(Boolean),
    );

    const ledgerLines = await db
      .select({
        id: journalLines.id,
        entryId: journalLines.entryId,
        entryNo: journalEntries.entryNo,
        date: journalEntries.date,
        sourceType: journalEntries.sourceType,
        description: journalEntries.description,
        debit: journalLines.debit,
        credit: journalLines.credit,
        memo: journalLines.memo,
      })
      .from(journalLines)
      .innerJoin(journalEntries, eq(journalEntries.id, journalLines.entryId))
      .where(
        and(
          eq(journalLines.schoolId, schoolId),
          eq(journalLines.accountId, bank.ledgerAccountId),
        ),
      )
      .orderBy(desc(journalEntries.date));

    const suggestions = autoMatchBankStatementLines(
      statementLines,
      ledgerLines.filter((l) => !matchedIds.has(l.id)),
    );

    return {
      bankAccount: bank,
      statementLines,
      unmatchedLedgerLines: ledgerLines.filter((l) => !matchedIds.has(l.id)),
      ledgerLines,
      suggestions,
    };
  }

  static async importStatementLines(schoolId, bankAccountId, actor, body) {
    const db = getDatabase();
    const [bank] = await db
      .select()
      .from(bankAccounts)
      .where(and(eq(bankAccounts.id, bankAccountId), eq(bankAccounts.schoolId, schoolId)))
      .limit(1);
    if (!bank) throw new NotFoundError("Bank/M-Pesa account not found.");

    const inserted = await db
      .insert(bankStatementLines)
      .values(
        body.lines.map((l) => ({
          id: randomUUID(),
          schoolId,
          bankAccountId: bank.id,
          date: l.date,
          description: l.description,
          amount: fromCents(toCents(l.amount)),
          reference: l.reference || null,
          status: "UNMATCHED",
        })),
      )
      .returning();

    await recordAudit({
      action: "CREATE",
      actorId: actor.id,
      schoolId,
      entityType: "BankStatementImport",
      entityId: bank.id,
      metadata: { count: inserted.length },
    });

    return inserted;
  }

  static async runAutoMatch(schoolId, bankAccountId, actor) {
    const workspace = await FinanceService.getReconciliationWorkspace(schoolId, bankAccountId);
    if (workspace.suggestions.length === 0) {
      return { matchedCount: 0, matches: [] };
    }
    const db = getDatabase();
    const now = new Date();
    await db.transaction(async (tx) => {
      for (const m of workspace.suggestions) {
        await tx
          .update(bankStatementLines)
          .set({
            matchedJournalLineId: m.journalLineId,
            status: "MATCHED",
            matchedById: actor.id,
            matchedAt: now,
          })
          .where(
            and(
              eq(bankStatementLines.id, m.statementLineId),
              eq(bankStatementLines.schoolId, schoolId),
            ),
          );
      }
    });
    return { matchedCount: workspace.suggestions.length, matches: workspace.suggestions };
  }

  static async matchStatementLine(schoolId, lineId, journalLineId, actor) {
    const db = getDatabase();
    const [stmt] = await db
      .select()
      .from(bankStatementLines)
      .where(and(eq(bankStatementLines.id, lineId), eq(bankStatementLines.schoolId, schoolId)))
      .limit(1);
    if (!stmt) throw new NotFoundError("Bank statement line not found.");

    const [jl] = await db
      .select()
      .from(journalLines)
      .where(and(eq(journalLines.id, journalLineId), eq(journalLines.schoolId, schoolId)))
      .limit(1);
    if (!jl) throw new NotFoundError("Journal line not found.");

    const [updated] = await db
      .update(bankStatementLines)
      .set({
        matchedJournalLineId: jl.id,
        status: "MATCHED",
        matchedById: actor.id,
        matchedAt: new Date(),
      })
      .where(eq(bankStatementLines.id, stmt.id))
      .returning();
    return updated;
  }

  static async unmatchStatementLine(schoolId, lineId) {
    const db = getDatabase();
    const [stmt] = await db
      .select()
      .from(bankStatementLines)
      .where(and(eq(bankStatementLines.id, lineId), eq(bankStatementLines.schoolId, schoolId)))
      .limit(1);
    if (!stmt) throw new NotFoundError("Bank statement line not found.");

    const [updated] = await db
      .update(bankStatementLines)
      .set({
        matchedJournalLineId: null,
        status: "UNMATCHED",
        matchedById: null,
        matchedAt: null,
      })
      .where(eq(bankStatementLines.id, stmt.id))
      .returning();
    return updated;
  }

  static async ignoreStatementLine(schoolId, lineId) {
    const db = getDatabase();
    const [stmt] = await db
      .select()
      .from(bankStatementLines)
      .where(and(eq(bankStatementLines.id, lineId), eq(bankStatementLines.schoolId, schoolId)))
      .limit(1);
    if (!stmt) throw new NotFoundError("Bank statement line not found.");

    const [updated] = await db
      .update(bankStatementLines)
      .set({
        matchedJournalLineId: null,
        status: "IGNORED",
        matchedById: null,
        matchedAt: null,
      })
      .where(eq(bankStatementLines.id, stmt.id))
      .returning();
    return updated;
  }

  // --- Financial Reports ---

  static async getLedgerLinesInRange(schoolId, filters = {}) {
    const db = getDatabase();
    await db.transaction((tx) => ensureFinanceBaselineInTx(tx, schoolId));
    const conditions = [eq(journalLines.schoolId, schoolId)];
    if (filters.fromDate) conditions.push(gte(journalEntries.date, filters.fromDate));
    if (filters.toDate) conditions.push(lte(journalEntries.date, filters.toDate));
    if (filters.periodId) conditions.push(eq(journalEntries.periodId, filters.periodId));
    if (filters.costCentreId) conditions.push(eq(journalLines.costCentreId, filters.costCentreId));
    if (filters.accountId) conditions.push(eq(journalLines.accountId, filters.accountId));

    const accountRows = await db
      .select()
      .from(accounts)
      .where(eq(accounts.schoolId, schoolId))
      .orderBy(asc(accounts.code));

    const lineRows = await db
      .select({
        id: journalLines.id,
        entryId: journalLines.entryId,
        entryNo: journalEntries.entryNo,
        date: journalEntries.date,
        sourceType: journalEntries.sourceType,
        description: journalEntries.description,
        accountId: journalLines.accountId,
        debit: journalLines.debit,
        credit: journalLines.credit,
        costCentreId: journalLines.costCentreId,
        memo: journalLines.memo,
      })
      .from(journalLines)
      .innerJoin(journalEntries, eq(journalEntries.id, journalLines.entryId))
      .where(and(...conditions))
      .orderBy(asc(journalEntries.date), asc(journalEntries.createdAt));

    return { accountRows, lineRows };
  }

  static async trialBalanceReport(schoolId, filters = {}) {
    const { accountRows, lineRows } = await FinanceService.getLedgerLinesInRange(
      schoolId,
      filters,
    );
    return buildTrialBalance(accountRows, lineRows);
  }

  static async incomeVsExpenditureReport(schoolId, filters = {}) {
    const { accountRows, lineRows } = await FinanceService.getLedgerLinesInRange(
      schoolId,
      filters,
    );
    return buildIncomeVsExpenditure(accountRows, lineRows);
  }

  static async balanceSheetReport(schoolId, filters = {}) {
    const { accountRows, lineRows } = await FinanceService.getLedgerLinesInRange(
      schoolId,
      filters,
    );
    return buildBalanceSheet(accountRows, lineRows);
  }

  static async budgetVsActualReport(schoolId, filters = {}) {
    const db = getDatabase();
    await db.transaction((tx) => ensureFinanceBaselineInTx(tx, schoolId));

    const allBudgets = await db
      .select()
      .from(budgets)
      .where(eq(budgets.schoolId, schoolId))
      .orderBy(desc(budgets.createdAt));

    let chosenBudget = null;
    if (filters.budgetId) {
      chosenBudget = allBudgets.find((b) => b.id === filters.budgetId) || null;
    } else if (filters.fiscalYearId) {
      chosenBudget =
        allBudgets.find(
          (b) =>
            b.fiscalYearId === filters.fiscalYearId &&
            ["APPROVED", "LOCKED"].includes(b.status),
        ) ||
        allBudgets.find((b) => b.fiscalYearId === filters.fiscalYearId) ||
        null;
    } else {
      chosenBudget =
        allBudgets.find((b) => ["APPROVED", "LOCKED"].includes(b.status)) ||
        allBudgets[0] ||
        null;
    }

    if (!chosenBudget) {
      return {
        budget: null,
        rows: [],
        totalBudget: "0.00",
        totalActual: "0.00",
        totalVariance: "0.00",
      };
    }

    const [fy] = await db
      .select()
      .from(fiscalYears)
      .where(eq(fiscalYears.id, chosenBudget.fiscalYearId))
      .limit(1);

    const bLines = await db
      .select()
      .from(budgetLines)
      .where(
        and(
          eq(budgetLines.schoolId, schoolId),
          eq(budgetLines.budgetId, chosenBudget.id),
        ),
      );

    const accountRows = await db
      .select()
      .from(accounts)
      .where(eq(accounts.schoolId, schoolId));
    const ccRows = await db
      .select()
      .from(costCentres)
      .where(eq(costCentres.schoolId, schoolId));

    const { lineRows } = await FinanceService.getLedgerLinesInRange(schoolId, {
      fromDate: filters.fromDate || fy?.startDate,
      toDate: filters.toDate || fy?.endDate,
      costCentreId: filters.costCentreId,
    });

    const report = buildBudgetVsActual(
      bLines,
      lineRows,
      new Map(accountRows.map((a) => [a.id, a])),
      new Map(ccRows.map((c) => [c.id, c])),
    );

    return { budget: chosenBudget, fiscalYear: fy || null, ...report };
  }

  static async cashBookReport(schoolId, filters = {}) {
    const db = getDatabase();
    const banks = await FinanceService.listBankAccounts(schoolId);
    const targetBank = filters.bankAccountId
      ? banks.find((b) => b.id === filters.bankAccountId)
      : banks[0] || null;

    if (!targetBank) {
      return {
        bankAccount: null,
        openingBalance: "0.00",
        closingBalance: "0.00",
        entries: [],
      };
    }

    const { lineRows } = await FinanceService.getLedgerLinesInRange(schoolId, {
      ...filters,
      accountId: targetBank.ledgerAccountId,
    });

    let runningCents = toCents(targetBank.openingBalance);
    const entries = lineRows.map((line) => {
      const debitCents = toCents(line.debit);
      const creditCents = toCents(line.credit);
      runningCents += debitCents - creditCents;
      return {
        id: line.id,
        entryId: line.entryId,
        entryNo: line.entryNo,
        date: line.date,
        sourceType: line.sourceType,
        description: line.description,
        memo: line.memo,
        receipt: fromCents(debitCents),
        payment: fromCents(creditCents),
        runningBalance: fromCents(runningCents),
      };
    });

    return {
      bankAccount: targetBank,
      openingBalance: targetBank.openingBalance,
      closingBalance: fromCents(runningCents),
      entries,
    };
  }

  static async generalLedgerReport(schoolId, filters = {}) {
    const { accountRows, lineRows } = await FinanceService.getLedgerLinesInRange(
      schoolId,
      filters,
    );
    const accMap = new Map(accountRows.map((a) => [a.id, a]));
    const ccRows = await getDatabase()
      .select()
      .from(costCentres)
      .where(eq(costCentres.schoolId, schoolId));
    const ccMap = new Map(ccRows.map((c) => [c.id, c]));

    return lineRows.map((line) => {
      const acc = accMap.get(line.accountId);
      const cc = ccMap.get(line.costCentreId);
      return {
        ...line,
        accountCode: acc?.code || "",
        accountName: acc?.name || "",
        costCentreName: cc?.name || null,
      };
    });
  }

  static async payablesAgingReport(schoolId, asOfDate) {
    const db = getDatabase();
    const rows = await db
      .select({
        id: supplierInvoices.id,
        invoiceNo: supplierInvoices.invoiceNo,
        supplierInvoiceNo: supplierInvoices.supplierInvoiceNo,
        supplierId: supplierInvoices.supplierId,
        supplierName: suppliers.name,
        invoiceDate: supplierInvoices.invoiceDate,
        dueDate: supplierInvoices.dueDate,
        totalAmount: supplierInvoices.totalAmount,
        amountPaid: supplierInvoices.amountPaid,
        status: supplierInvoices.status,
      })
      .from(supplierInvoices)
      .leftJoin(suppliers, eq(suppliers.id, supplierInvoices.supplierId))
      .where(eq(supplierInvoices.schoolId, schoolId))
      .orderBy(asc(supplierInvoices.dueDate));

    return buildPayablesAging(rows, asOfDate);
  }
}
