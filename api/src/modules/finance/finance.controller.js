import { z } from "zod";
import { ValidationError } from "../../shared/errors/AppError.js";
import { FinanceService } from "./finance.service.js";
import {
  createAccountSchema,
  createBankAccountSchema,
  createBudgetSchema,
  createCostCentreSchema,
  createExpenseSchema,
  createFiscalPeriodSchema,
  createFiscalYearSchema,
  createJournalSchema,
  createPettyCashFloatSchema,
  createPettyCashVoucherSchema,
  importStatementLinesSchema,
  matchStatementLineSchema,
  payExpenseSchema,
  periodChecklistSchema,
  rejectExpenseSchema,
  replenishPettyCashSchema,
  reverseJournalSchema,
  updateAccountSchema,
  updateCostCentreSchema,
  updateFinanceSettingsSchema,
  upsertBudgetLinesSchema,
} from "./finance.validation.js";

const uuidSchema = z.string().uuid();

function parseBody(schema, payload) {
  const parsed = schema.safeParse(payload);
  if (!parsed.success) {
    throw new ValidationError(
      parsed.error.issues[0]?.message || "Validation failed",
      parsed.error.flatten(),
    );
  }
  return parsed.data;
}

function parseUuid(value, label = "ID") {
  const parsed = uuidSchema.safeParse(value);
  if (!parsed.success) throw new ValidationError(`Invalid ${label}`);
  return parsed.data;
}

function auditCtx(req) {
  return {
    ipAddress: req.ip || null,
    userAgent: req.get("user-agent") || null,
  };
}

export class FinanceController {
  static async meta(req, res, next) {
    try {
      const data = await FinanceService.getMeta(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateSettings(req, res, next) {
    try {
      const body = parseBody(updateFinanceSettingsSchema, req.body);
      const data = await FinanceService.updateSettings(
        req.selectedSchoolId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listFiscalYears(req, res, next) {
    try {
      const data = await FinanceService.listFiscalYears(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createFiscalYear(req, res, next) {
    try {
      const body = parseBody(createFiscalYearSchema, req.body);
      const data = await FinanceService.createFiscalYear(
        req.selectedSchoolId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async addFiscalPeriod(req, res, next) {
    try {
      const yearId = parseUuid(req.params.id, "fiscalYearId");
      const body = parseBody(createFiscalPeriodSchema, req.body);
      const data = await FinanceService.addFiscalPeriod(
        req.selectedSchoolId,
        yearId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async periodCloseChecklist(req, res, next) {
    try {
      const periodId = parseUuid(req.params.id, "periodId");
      const data = await FinanceService.getPeriodCloseChecklist(
        req.selectedSchoolId,
        periodId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async lockFiscalPeriod(req, res, next) {
    try {
      const periodId = parseUuid(req.params.id, "periodId");
      const body = parseBody(periodChecklistSchema, req.body || {});
      const data = await FinanceService.lockFiscalPeriod(
        req.selectedSchoolId,
        periodId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reopenFiscalPeriod(req, res, next) {
    try {
      const periodId = parseUuid(req.params.id, "periodId");
      const data = await FinanceService.reopenFiscalPeriod(
        req.selectedSchoolId,
        periodId,
        req.user,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listAccounts(req, res, next) {
    try {
      const data = await FinanceService.listAccounts(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createAccount(req, res, next) {
    try {
      const body = parseBody(createAccountSchema, req.body);
      const data = await FinanceService.createAccount(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateAccount(req, res, next) {
    try {
      const accountId = parseUuid(req.params.id, "accountId");
      const body = parseBody(updateAccountSchema, req.body);
      const data = await FinanceService.updateAccount(
        req.selectedSchoolId,
        accountId,
        req.user,
        body,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listCostCentres(req, res, next) {
    try {
      const data = await FinanceService.listCostCentres(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createCostCentre(req, res, next) {
    try {
      const body = parseBody(createCostCentreSchema, req.body);
      const data = await FinanceService.createCostCentre(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateCostCentre(req, res, next) {
    try {
      const id = parseUuid(req.params.id, "costCentreId");
      const body = parseBody(updateCostCentreSchema, req.body);
      const data = await FinanceService.updateCostCentre(
        req.selectedSchoolId,
        id,
        req.user,
        body,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listJournals(req, res, next) {
    try {
      const data = await FinanceService.listJournals(req.selectedSchoolId, req.query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createJournal(req, res, next) {
    try {
      const body = parseBody(createJournalSchema, req.body);
      const data = await FinanceService.createManualJournal(
        req.selectedSchoolId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async reverseJournal(req, res, next) {
    try {
      const entryId = parseUuid(req.params.id, "journalEntryId");
      const body = parseBody(reverseJournalSchema, req.body);
      const data = await FinanceService.reverseJournal(
        req.selectedSchoolId,
        entryId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async syncFeesToLedger(req, res, next) {
    try {
      const data = await FinanceService.syncFeesToLedger(
        req.selectedSchoolId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listBudgets(req, res, next) {
    try {
      const data = await FinanceService.listBudgets(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createBudget(req, res, next) {
    try {
      const body = parseBody(createBudgetSchema, req.body);
      const data = await FinanceService.createBudget(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async upsertBudgetLines(req, res, next) {
    try {
      const budgetId = parseUuid(req.params.id, "budgetId");
      const body = parseBody(upsertBudgetLinesSchema, req.body);
      const data = await FinanceService.upsertBudgetLines(
        req.selectedSchoolId,
        budgetId,
        req.user,
        body,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approveBudget(req, res, next) {
    try {
      const budgetId = parseUuid(req.params.id, "budgetId");
      const data = await FinanceService.approveOrLockBudget(
        req.selectedSchoolId,
        budgetId,
        req.user,
        "APPROVED",
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async lockBudget(req, res, next) {
    try {
      const budgetId = parseUuid(req.params.id, "budgetId");
      const data = await FinanceService.approveOrLockBudget(
        req.selectedSchoolId,
        budgetId,
        req.user,
        "LOCKED",
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listExpenses(req, res, next) {
    try {
      const data = await FinanceService.listExpenses(
        req.selectedSchoolId,
        req.user,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createExpense(req, res, next) {
    try {
      const body = parseBody(createExpenseSchema, req.body);
      const data = await FinanceService.createExpense(
        req.selectedSchoolId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async submitExpense(req, res, next) {
    try {
      const expenseId = parseUuid(req.params.id, "expenseId");
      const data = await FinanceService.submitExpense(
        req.selectedSchoolId,
        expenseId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async approveExpense(req, res, next) {
    try {
      const expenseId = parseUuid(req.params.id, "expenseId");
      const data = await FinanceService.approveExpense(
        req.selectedSchoolId,
        expenseId,
        req.user,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async rejectExpense(req, res, next) {
    try {
      const expenseId = parseUuid(req.params.id, "expenseId");
      const body = parseBody(rejectExpenseSchema, req.body);
      const data = await FinanceService.rejectExpense(
        req.selectedSchoolId,
        expenseId,
        req.user,
        body.reason,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async payExpense(req, res, next) {
    try {
      const expenseId = parseUuid(req.params.id, "expenseId");
      const body = parseBody(payExpenseSchema, req.body || {});
      const data = await FinanceService.payExpense(
        req.selectedSchoolId,
        expenseId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listPettyCashFloats(req, res, next) {
    try {
      const data = await FinanceService.listPettyCashFloats(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createPettyCashFloat(req, res, next) {
    try {
      const body = parseBody(createPettyCashFloatSchema, req.body);
      const data = await FinanceService.createPettyCashFloat(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createPettyCashVoucher(req, res, next) {
    try {
      const floatId = parseUuid(req.params.id, "floatId");
      const body = parseBody(createPettyCashVoucherSchema, req.body);
      const data = await FinanceService.createPettyCashVoucher(
        req.selectedSchoolId,
        floatId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async replenishPettyCash(req, res, next) {
    try {
      const floatId = parseUuid(req.params.id, "floatId");
      const body = parseBody(replenishPettyCashSchema, req.body || {});
      const data = await FinanceService.replenishPettyCash(
        req.selectedSchoolId,
        floatId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listBankAccounts(req, res, next) {
    try {
      const data = await FinanceService.listBankAccounts(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createBankAccount(req, res, next) {
    try {
      const body = parseBody(createBankAccountSchema, req.body);
      const data = await FinanceService.createBankAccount(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getReconciliationWorkspace(req, res, next) {
    try {
      const bankAccountId = parseUuid(req.params.id, "bankAccountId");
      const data = await FinanceService.getReconciliationWorkspace(
        req.selectedSchoolId,
        bankAccountId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async importStatementLines(req, res, next) {
    try {
      const bankAccountId = parseUuid(req.params.id, "bankAccountId");
      const body = parseBody(importStatementLinesSchema, req.body);
      const data = await FinanceService.importStatementLines(
        req.selectedSchoolId,
        bankAccountId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async runAutoMatch(req, res, next) {
    try {
      const bankAccountId = parseUuid(req.params.id, "bankAccountId");
      const data = await FinanceService.runAutoMatch(
        req.selectedSchoolId,
        bankAccountId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async matchStatementLine(req, res, next) {
    try {
      const lineId = parseUuid(req.params.id, "statementLineId");
      const body = parseBody(matchStatementLineSchema, req.body);
      const data = await FinanceService.matchStatementLine(
        req.selectedSchoolId,
        lineId,
        body.journalLineId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async unmatchStatementLine(req, res, next) {
    try {
      const lineId = parseUuid(req.params.id, "statementLineId");
      const data = await FinanceService.unmatchStatementLine(
        req.selectedSchoolId,
        lineId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async ignoreStatementLine(req, res, next) {
    try {
      const lineId = parseUuid(req.params.id, "statementLineId");
      const data = await FinanceService.ignoreStatementLine(
        req.selectedSchoolId,
        lineId,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async trialBalanceReport(req, res, next) {
    try {
      const data = await FinanceService.trialBalanceReport(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async incomeVsExpenditureReport(req, res, next) {
    try {
      const data = await FinanceService.incomeVsExpenditureReport(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async balanceSheetReport(req, res, next) {
    try {
      const data = await FinanceService.balanceSheetReport(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async budgetVsActualReport(req, res, next) {
    try {
      const data = await FinanceService.budgetVsActualReport(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async cashBookReport(req, res, next) {
    try {
      const data = await FinanceService.cashBookReport(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async generalLedgerReport(req, res, next) {
    try {
      const data = await FinanceService.generalLedgerReport(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async payablesAgingReport(req, res, next) {
    try {
      const data = await FinanceService.payablesAgingReport(
        req.selectedSchoolId,
        req.query.asOfDate,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
