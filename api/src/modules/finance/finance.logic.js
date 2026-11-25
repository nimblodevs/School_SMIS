import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";
import { env } from "../../config/env.js";
import {
  BadRequestError,
  ConflictError,
  ForbiddenError,
} from "../../shared/errors/AppError.js";

export const FISCAL_YEAR_STATUSES = ["OPEN", "CLOSED"];
export const FISCAL_PERIOD_STATUSES = ["OPEN", "LOCKED"];
export const ACCOUNT_TYPES = ["ASSET", "LIABILITY", "EQUITY", "INCOME", "EXPENSE"];
export const JOURNAL_SOURCE_TYPES = [
  "MANUAL",
  "FEE_INVOICE",
  "FEE_PAYMENT",
  "EXPENSE",
  "PETTY_CASH",
  "GOODS_RECEIPT",
  "SUPPLIER_INVOICE",
  "SUPPLIER_PAYMENT",
  "STOCK_ISSUE",
  "STOCK_SALE",
  "STOCKTAKE",
  "WRITE_OFF",
  "ADJUSTMENT",
];
export const JOURNAL_STATUSES = ["POSTED", "REVERSED"];
export const BUDGET_STATUSES = ["DRAFT", "APPROVED", "LOCKED"];
export const EXPENSE_STATUSES = ["DRAFT", "SUBMITTED", "APPROVED", "REJECTED", "PAID"];
export const EXPENSE_PAYMENT_METHODS = ["CASH", "MPESA", "BANK", "CHEQUE"];
export const BANK_ACCOUNT_TYPES = ["BANK", "MPESA", "CASH"];
export const BANK_STATEMENT_STATUSES = ["UNMATCHED", "MATCHED", "IGNORED"];

export const DEFAULT_SCHOOL_COA = [
  { code: "1000", name: "Assets", type: "ASSET", normalBalance: "DEBIT", isPostable: false, systemKey: null },
  { code: "1010", name: "Cash in Hand", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "CASH_ON_HAND" },
  { code: "1020", name: "Bank Operating Account", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "BANK_MAIN" },
  { code: "1030", name: "M-Pesa Paybill Collection", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "MPESA_COLLECTION" },
  { code: "1040", name: "Petty Cash Imprest", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "PETTY_CASH" },
  { code: "1100", name: "Fees Receivable", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "FEES_RECEIVABLE" },
  { code: "1200", name: "Inventory Asset", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "INVENTORY_ASSET" },
  { code: "1210", name: "Uniform & Shop Stock", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "UNIFORM_STOCK" },
  { code: "1300", name: "VAT Input Recoverable", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "VAT_INPUT" },
  { code: "1500", name: "School Equipment & Assets", type: "ASSET", normalBalance: "DEBIT", isPostable: true, systemKey: "FIXED_ASSETS" },
  { code: "2000", name: "Liabilities", type: "LIABILITY", normalBalance: "CREDIT", isPostable: false, systemKey: null },
  { code: "2010", name: "Accounts Payable", type: "LIABILITY", normalBalance: "CREDIT", isPostable: true, systemKey: "ACCOUNTS_PAYABLE" },
  { code: "2020", name: "Goods Received Not Invoiced (GRNI)", type: "LIABILITY", normalBalance: "CREDIT", isPostable: true, systemKey: "GRNI" },
  { code: "2030", name: "Withholding Tax Payable", type: "LIABILITY", normalBalance: "CREDIT", isPostable: true, systemKey: "WHT_PAYABLE" },
  { code: "2100", name: "Student Fee Overpayments", type: "LIABILITY", normalBalance: "CREDIT", isPostable: true, systemKey: "FEE_PREPAYMENTS" },
  { code: "3000", name: "Equity", type: "EQUITY", normalBalance: "CREDIT", isPostable: false, systemKey: null },
  { code: "3010", name: "Accumulated Fund", type: "EQUITY", normalBalance: "CREDIT", isPostable: true, systemKey: "ACCUMULATED_FUND" },
  { code: "4000", name: "Income", type: "INCOME", normalBalance: "CREDIT", isPostable: false, systemKey: null },
  { code: "4010", name: "Tuition & Fee Income", type: "INCOME", normalBalance: "CREDIT", isPostable: true, systemKey: "TUITION_FEE_INCOME" },
  { code: "4020", name: "Boarding & Catering Income", type: "INCOME", normalBalance: "CREDIT", isPostable: true, systemKey: "BOARDING_INCOME" },
  { code: "4100", name: "Uniform & Shop Sales", type: "INCOME", normalBalance: "CREDIT", isPostable: true, systemKey: "UNIFORM_SALES_INCOME" },
  { code: "4200", name: "Grants & Other Income", type: "INCOME", normalBalance: "CREDIT", isPostable: true, systemKey: "OTHER_INCOME" },
  { code: "5000", name: "Expenses", type: "EXPENSE", normalBalance: "DEBIT", isPostable: false, systemKey: null },
  { code: "5100", name: "Teaching & Learning Materials", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "TEACHING_MATERIALS" },
  { code: "5200", name: "Boarding & Catering Supplies", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "CATERING_EXPENSE" },
  { code: "5300", name: "Utilities & Internet", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "UTILITIES_EXPENSE" },
  { code: "5400", name: "Repairs & Maintenance", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "REPAIRS_EXPENSE" },
  { code: "5500", name: "Transport & Fuel", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "TRANSPORT_EXPENSE" },
  { code: "5600", name: "Sports & Co-curricular", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "SPORTS_EXPENSE" },
  { code: "5700", name: "Administration & Office", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "ADMIN_EXPENSE" },
  { code: "5750", name: "Cost of Uniforms & Goods Sold", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "COGS" },
  { code: "5800", name: "Inventory Write-Off & Shrinkage", type: "EXPENSE", normalBalance: "DEBIT", isPostable: true, systemKey: "STOCK_SHRINKAGE" },
];

export const DEFAULT_COST_CENTRES = [
  { code: "ACAD", name: "Academics" },
  { code: "BOARD", name: "Boarding & Catering" },
  { code: "ADMIN", name: "Administration" },
  { code: "SPORT", name: "Sports & Co-curricular" },
  { code: "TRANS", name: "Transport" },
  { code: "LIBS", name: "Library & Laboratories" },
];

export function toCents(value) {
  if (value === null || value === undefined || value === "") return 0;
  if (typeof value === "number") {
    if (!Number.isFinite(value)) return 0;
    return Math.round(value * 100);
  }
  const str = String(value).trim();
  if (!str) return 0;
  const negative = str.startsWith("-");
  const clean = negative ? str.slice(1) : str;
  const [wholeRaw, fracRaw = ""] = clean.split(".");
  const whole = Number.parseInt(wholeRaw || "0", 10);
  const frac = Number.parseInt(fracRaw.padEnd(2, "0").slice(0, 2), 10);
  if (!Number.isFinite(whole) || !Number.isFinite(frac)) return 0;
  const result = whole * 100 + frac;
  return negative ? -result : result;
}

export function fromCents(cents) {
  const safe = Math.round(Number(cents) || 0);
  const sign = safe < 0 ? "-" : "";
  const abs = Math.abs(safe);
  const whole = Math.floor(abs / 100);
  const frac = String(abs % 100).padStart(2, "0");
  return `${sign}${whole}.${frac}`;
}

export function formatCode(prefix, year, seq, width = 5) {
  return `${prefix}-${year}-${String(seq).padStart(width, "0")}`;
}

export function isSafeUrl(url) {
  if (url === null || url === undefined || url === "") return true;
  const raw = String(url).trim();
  if (!raw) return true;
  if (raw.startsWith("/uploads/")) return true;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function getCipherKey() {
  const secret = env.STAFF_PII_SECRET || "dev-finance-fallback-secret-32-bytes!";
  return createHash("sha256").update(secret).digest();
}

export function encryptSecretValue(plaintext) {
  if (!plaintext) return null;
  const value = String(plaintext).trim();
  if (!value) return null;
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", getCipherKey(), iv);
  const encrypted = Buffer.concat([cipher.update(value, "utf8"), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `${iv.toString("hex")}:${tag.toString("hex")}:${encrypted.toString("hex")}`;
}

export function decryptSecretValue(payload) {
  if (!payload) return null;
  try {
    const [ivHex, tagHex, dataHex] = String(payload).split(":");
    if (!ivHex || !tagHex || !dataHex) return null;
    const decipher = createDecipheriv(
      "aes-256-gcm",
      getCipherKey(),
      Buffer.from(ivHex, "hex"),
    );
    decipher.setAuthTag(Buffer.from(tagHex, "hex"));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(dataHex, "hex")),
      decipher.final(),
    ]);
    return decrypted.toString("utf8");
  } catch {
    return null;
  }
}

export function maskAccountNumber(last4) {
  if (!last4) return null;
  return `••••${String(last4).slice(-4)}`;
}

export function validateJournalBalance(lines) {
  if (!Array.isArray(lines) || lines.length < 2) {
    throw new BadRequestError("A journal entry must contain at least 2 lines.");
  }
  let totalDebitCents = 0;
  let totalCreditCents = 0;

  for (let i = 0; i < lines.length; i += 1) {
    const line = lines[i];
    const debitCents = toCents(line.debit ?? 0);
    const creditCents = toCents(line.credit ?? 0);
    if (debitCents < 0 || creditCents < 0) {
      throw new BadRequestError(`Line ${i + 1}: debit and credit cannot be negative.`);
    }
    if (debitCents > 0 && creditCents > 0) {
      throw new BadRequestError(
        `Line ${i + 1}: a single journal line cannot carry both debit and credit.`,
      );
    }
    if (debitCents === 0 && creditCents === 0) {
      throw new BadRequestError(
        `Line ${i + 1}: either debit or credit must be greater than zero.`,
      );
    }
    totalDebitCents += debitCents;
    totalCreditCents += creditCents;
  }

  if (totalDebitCents !== totalCreditCents) {
    throw new BadRequestError(
      `Journal entry is out of balance: debits (${fromCents(totalDebitCents)}) do not equal credits (${fromCents(totalCreditCents)}).`,
    );
  }

  return { totalDebitCents, totalCreditCents };
}

export function assertPeriodUnlocked(fiscalYear, period) {
  if (!period) {
    throw new BadRequestError(
      "No active open fiscal period covers this transaction date.",
    );
  }
  if (fiscalYear && fiscalYear.status === "CLOSED") {
    throw new ConflictError(
      `Fiscal year "${fiscalYear.name}" is closed and cannot accept postings.`,
    );
  }
  if (period.status === "LOCKED") {
    throw new ConflictError(
      `Fiscal period "${period.name}" is locked and cannot accept postings.`,
    );
  }
}

export function assertTwoPersonSoD(creatorId, actorId, actionLabel = "approve") {
  if (creatorId && actorId && String(creatorId) === String(actorId)) {
    throw new ForbiddenError(
      `Segregation of duties violation: the same user cannot both create and ${actionLabel} this record.`,
    );
  }
}

export function determineApprovalTier(amount, settings) {
  const cents = toCents(amount);
  const bursarLimit = toCents(settings?.bursarApprovalLimit ?? "50000.00");
  const principalLimit = toCents(settings?.principalApprovalLimit ?? "250000.00");
  if (cents <= bursarLimit) return "BURSAR";
  if (cents <= principalLimit) return "PRINCIPAL";
  return "BOARD";
}

export function evaluateBudgetCheck({
  budgetedCents = 0,
  spentCents = 0,
  committedCents = 0,
  requestedCents = 0,
  strictBudgetEnforcement = false,
}) {
  const projectedCents = spentCents + committedCents + requestedCents;
  const remainingBeforeCents = budgetedCents - (spentCents + committedCents);
  const remainingAfterCents = budgetedCents - projectedCents;
  const overBudget = budgetedCents > 0 ? projectedCents > budgetedCents : false;
  const blocked = Boolean(strictBudgetEnforcement && overBudget);

  return {
    budgetedAmount: fromCents(budgetedCents),
    spentAmount: fromCents(spentCents),
    committedAmount: fromCents(committedCents),
    requestedAmount: fromCents(requestedCents),
    projectedAmount: fromCents(projectedCents),
    remainingBefore: fromCents(remainingBeforeCents),
    remainingAfter: fromCents(remainingAfterCents),
    overBudget,
    blocked,
    warning: overBudget
      ? `Projected spend (${fromCents(projectedCents)}) exceeds budget (${fromCents(budgetedCents)}) by ${fromCents(Math.abs(remainingAfterCents))}.`
      : null,
  };
}

export function autoMatchBankStatementLines(statementLines, ledgerLines) {
  const usedJournalLineIds = new Set(
    statementLines
      .filter((s) => s.status === "MATCHED" && s.matchedJournalLineId)
      .map((s) => s.matchedJournalLineId),
  );
  const matches = [];

  for (const stmt of statementLines) {
    if (stmt.status !== "UNMATCHED") continue;
    const stmtCents = toCents(stmt.amount);
    const stmtRef = String(stmt.reference || "").trim().toUpperCase();
    const stmtDateMs = Date.parse(stmt.date);

    // Filter unused ledger lines with identical signed impact on cash/bank asset:
    // Debit increases cash/bank (+), Credit decreases cash/bank (-)
    const candidates = ledgerLines.filter((jl) => {
      if (usedJournalLineIds.has(jl.id)) return false;
      const impactCents = toCents(jl.debit) - toCents(jl.credit);
      return impactCents === stmtCents;
    });

    if (candidates.length === 0) continue;

    // Priority 1: exact or substring reference match
    let chosen = null;
    if (stmtRef) {
      chosen = candidates.find((jl) => {
        const hay = `${jl.entryNo || ""} ${jl.memo || ""} ${jl.description || ""}`.toUpperCase();
        return hay.includes(stmtRef);
      });
    }

    // Priority 2: unique candidate within ±3 days
    if (!chosen && !Number.isNaN(stmtDateMs)) {
      const nearby = candidates.filter((jl) => {
        const jlMs = Date.parse(jl.date);
        if (Number.isNaN(jlMs)) return false;
        return Math.abs(jlMs - stmtDateMs) <= 3 * 24 * 60 * 60 * 1000;
      });
      if (nearby.length === 1) {
        chosen = nearby[0];
      }
    }

    if (chosen) {
      usedJournalLineIds.add(chosen.id);
      matches.push({
        statementLineId: stmt.id,
        journalLineId: chosen.id,
        matchedReason: stmtRef ? "REFERENCE_AND_AMOUNT" : "DATE_AND_AMOUNT",
      });
    }
  }

  return matches;
}

export function buildTrialBalance(accountRows, lineRows) {
  const totalsByAccount = new Map();
  for (const line of lineRows) {
    const prev = totalsByAccount.get(line.accountId) || { debitCents: 0, creditCents: 0 };
    prev.debitCents += toCents(line.debit);
    prev.creditCents += toCents(line.credit);
    totalsByAccount.set(line.accountId, prev);
  }

  let totalDebitCents = 0;
  let totalCreditCents = 0;
  const rows = [];

  for (const acc of accountRows) {
    if (!acc.isPostable && !totalsByAccount.has(acc.id)) continue;
    const sums = totalsByAccount.get(acc.id) || { debitCents: 0, creditCents: 0 };
    if (sums.debitCents === 0 && sums.creditCents === 0) continue;

    const netDebit = sums.debitCents - sums.creditCents;
    const closingDebitCents = netDebit > 0 ? netDebit : 0;
    const closingCreditCents = netDebit < 0 ? Math.abs(netDebit) : 0;
    totalDebitCents += closingDebitCents;
    totalCreditCents += closingCreditCents;

    rows.push({
      accountId: acc.id,
      code: acc.code,
      name: acc.name,
      type: acc.type,
      normalBalance: acc.normalBalance,
      periodDebit: fromCents(sums.debitCents),
      periodCredit: fromCents(sums.creditCents),
      debitBalance: fromCents(closingDebitCents),
      creditBalance: fromCents(closingCreditCents),
    });
  }

  rows.sort((a, b) => a.code.localeCompare(b.code));
  return {
    rows,
    totalDebit: fromCents(totalDebitCents),
    totalCredit: fromCents(totalCreditCents),
    isBalanced: totalDebitCents === totalCreditCents,
  };
}

export function buildIncomeVsExpenditure(accountRows, lineRows) {
  const accountMap = new Map(accountRows.map((a) => [a.id, a]));
  const sums = new Map();
  for (const line of lineRows) {
    const acc = accountMap.get(line.accountId);
    if (!acc || (acc.type !== "INCOME" && acc.type !== "EXPENSE")) continue;
    const prev = sums.get(acc.id) || { debitCents: 0, creditCents: 0 };
    prev.debitCents += toCents(line.debit);
    prev.creditCents += toCents(line.credit);
    sums.set(acc.id, prev);
  }

  const income = [];
  const expenses = [];
  let totalIncomeCents = 0;
  let totalExpenseCents = 0;

  for (const [accountId, val] of sums.entries()) {
    const acc = accountMap.get(accountId);
    if (acc.type === "INCOME") {
      const amountCents = val.creditCents - val.debitCents;
      totalIncomeCents += amountCents;
      income.push({ accountId, code: acc.code, name: acc.name, amount: fromCents(amountCents) });
    } else {
      const amountCents = val.debitCents - val.creditCents;
      totalExpenseCents += amountCents;
      expenses.push({ accountId, code: acc.code, name: acc.name, amount: fromCents(amountCents) });
    }
  }

  income.sort((a, b) => a.code.localeCompare(b.code));
  expenses.sort((a, b) => a.code.localeCompare(b.code));
  const netSurplusCents = totalIncomeCents - totalExpenseCents;

  return {
    income,
    expenses,
    totalIncome: fromCents(totalIncomeCents),
    totalExpenditure: fromCents(totalExpenseCents),
    netSurplus: fromCents(netSurplusCents),
  };
}

export function buildBalanceSheet(accountRows, lineRows) {
  const sums = new Map();
  for (const line of lineRows) {
    const prev = sums.get(line.accountId) || { debitCents: 0, creditCents: 0 };
    prev.debitCents += toCents(line.debit);
    prev.creditCents += toCents(line.credit);
    sums.set(line.accountId, prev);
  }

  const assets = [];
  const liabilities = [];
  const equity = [];
  let totalAssetsCents = 0;
  let totalLiabilitiesCents = 0;
  let totalEquityCents = 0;
  let currentYearSurplusCents = 0;

  for (const acc of accountRows) {
    const val = sums.get(acc.id);
    if (!val) continue;
    if (acc.type === "ASSET") {
      const bal = val.debitCents - val.creditCents;
      totalAssetsCents += bal;
      assets.push({ accountId: acc.id, code: acc.code, name: acc.name, balance: fromCents(bal) });
    } else if (acc.type === "LIABILITY") {
      const bal = val.creditCents - val.debitCents;
      totalLiabilitiesCents += bal;
      liabilities.push({ accountId: acc.id, code: acc.code, name: acc.name, balance: fromCents(bal) });
    } else if (acc.type === "EQUITY") {
      const bal = val.creditCents - val.debitCents;
      totalEquityCents += bal;
      equity.push({ accountId: acc.id, code: acc.code, name: acc.name, balance: fromCents(bal) });
    } else if (acc.type === "INCOME") {
      currentYearSurplusCents += val.creditCents - val.debitCents;
    } else if (acc.type === "EXPENSE") {
      currentYearSurplusCents -= val.debitCents - val.creditCents;
    }
  }

  if (currentYearSurplusCents !== 0) {
    totalEquityCents += currentYearSurplusCents;
    equity.push({
      accountId: "current-surplus",
      code: "3999",
      name: "Current Period Surplus / (Deficit)",
      balance: fromCents(currentYearSurplusCents),
    });
  }

  return {
    assets: assets.sort((a, b) => a.code.localeCompare(b.code)),
    liabilities: liabilities.sort((a, b) => a.code.localeCompare(b.code)),
    equity: equity.sort((a, b) => a.code.localeCompare(b.code)),
    totalAssets: fromCents(totalAssetsCents),
    totalLiabilities: fromCents(totalLiabilitiesCents),
    totalEquity: fromCents(totalEquityCents),
    totalLiabilitiesAndEquity: fromCents(totalLiabilitiesCents + totalEquityCents),
    isBalanced: totalAssetsCents === totalLiabilitiesCents + totalEquityCents,
  };
}

export function buildBudgetVsActual(budgetLines, journalLineRows, accountMap, costCentreMap) {
  const actualMap = new Map();
  for (const jl of journalLineRows) {
    const key = `${jl.accountId}:${jl.costCentreId || "NONE"}`;
    const acc = accountMap.get(jl.accountId);
    const impact =
      acc?.type === "INCOME"
        ? toCents(jl.credit) - toCents(jl.debit)
        : toCents(jl.debit) - toCents(jl.credit);
    actualMap.set(key, (actualMap.get(key) || 0) + impact);
  }

  const grouped = new Map();
  for (const bl of budgetLines) {
    const key = `${bl.accountId}:${bl.costCentreId || "NONE"}`;
    const existing = grouped.get(key) || {
      accountId: bl.accountId,
      costCentreId: bl.costCentreId,
      budgetCents: 0,
    };
    existing.budgetCents += toCents(bl.amount);
    grouped.set(key, existing);
  }

  let totalBudgetCents = 0;
  let totalActualCents = 0;
  const rows = [];

  for (const [key, item] of grouped.entries()) {
    const actualCents = actualMap.get(key) || 0;
    const varianceCents = item.budgetCents - actualCents;
    totalBudgetCents += item.budgetCents;
    totalActualCents += actualCents;
    const acc = accountMap.get(item.accountId);
    const cc = costCentreMap.get(item.costCentreId);
    const utilizationPct =
      item.budgetCents > 0 ? Math.round((actualCents / item.budgetCents) * 1000) / 10 : 0;
    rows.push({
      accountId: item.accountId,
      accountCode: acc?.code || "",
      accountName: acc?.name || "Unknown account",
      costCentreId: item.costCentreId,
      costCentreName: cc?.name || "Unassigned",
      budgetAmount: fromCents(item.budgetCents),
      actualAmount: fromCents(actualCents),
      varianceAmount: fromCents(varianceCents),
      utilizationPct,
      overBudget: item.budgetCents > 0 && actualCents > item.budgetCents,
    });
  }

  return {
    rows: rows.sort((a, b) => a.accountCode.localeCompare(b.accountCode)),
    totalBudget: fromCents(totalBudgetCents),
    totalActual: fromCents(totalActualCents),
    totalVariance: fromCents(totalBudgetCents - totalActualCents),
  };
}

export function buildPayablesAging(invoiceRows, asOfDateStr) {
  const asOfMs = Date.parse(asOfDateStr || new Date().toISOString().slice(0, 10));
  const buckets = {
    currentCents: 0,
    days1to30Cents: 0,
    days31to60Cents: 0,
    days61to90Cents: 0,
    over90Cents: 0,
  };
  const items = [];

  for (const inv of invoiceRows) {
    if (inv.status === "PAID" || inv.status === "CANCELLED") continue;
    const balanceCents = toCents(inv.totalAmount) - toCents(inv.amountPaid);
    if (balanceCents <= 0) continue;
    const dueMs = Date.parse(inv.dueDate);
    const daysOverdue = Number.isNaN(dueMs)
      ? 0
      : Math.floor((asOfMs - dueMs) / (24 * 60 * 60 * 1000));

    let bucket = "CURRENT";
    if (daysOverdue <= 0) {
      buckets.currentCents += balanceCents;
    } else if (daysOverdue <= 30) {
      bucket = "1_30";
      buckets.days1to30Cents += balanceCents;
    } else if (daysOverdue <= 60) {
      bucket = "31_60";
      buckets.days31to60Cents += balanceCents;
    } else if (daysOverdue <= 90) {
      bucket = "61_90";
      buckets.days61to90Cents += balanceCents;
    } else {
      bucket = "OVER_90";
      buckets.over90Cents += balanceCents;
    }

    items.push({
      invoiceId: inv.id,
      invoiceNo: inv.invoiceNo,
      supplierInvoiceNo: inv.supplierInvoiceNo,
      supplierId: inv.supplierId,
      supplierName: inv.supplierName || "",
      invoiceDate: inv.invoiceDate,
      dueDate: inv.dueDate,
      daysOverdue: Math.max(0, daysOverdue),
      bucket,
      totalAmount: inv.totalAmount,
      amountPaid: inv.amountPaid,
      balanceDue: fromCents(balanceCents),
    });
  }

  const totalPayablesCents =
    buckets.currentCents +
    buckets.days1to30Cents +
    buckets.days31to60Cents +
    buckets.days61to90Cents +
    buckets.over90Cents;

  return {
    asOfDate: asOfDateStr || new Date().toISOString().slice(0, 10),
    summary: {
      current: fromCents(buckets.currentCents),
      days1to30: fromCents(buckets.days1to30Cents),
      days31to60: fromCents(buckets.days31to60Cents),
      days61to90: fromCents(buckets.days61to90Cents),
      over90: fromCents(buckets.over90Cents),
      total: fromCents(totalPayablesCents),
    },
    items,
  };
}
