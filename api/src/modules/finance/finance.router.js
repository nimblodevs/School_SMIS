import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  authorizeRoles,
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { FinanceController } from "./finance.controller.js";

const router = Router();
const authSchool = [authenticate, resolveSchoolContext];
const financeModuleGuard = [...authSchool, requireModuleAccess("FINANCE")];

// Metadata & Settings
router.get(
  "/finance/meta",
  ...authSchool,
  requirePermission("finance:read", "finance:expense_submit", "procurement:read", "stores:read"),
  FinanceController.meta,
);
router.patch(
  "/finance/settings",
  ...financeModuleGuard,
  authorizeRoles("ADMIN", "MANAGER"),
  requirePermission("finance:settings"),
  FinanceController.updateSettings,
);

// Fiscal Years & Periods
router.get(
  "/finance/fiscal-years",
  ...financeModuleGuard,
  requirePermission("finance:read"),
  FinanceController.listFiscalYears,
);
router.post(
  "/finance/fiscal-years",
  ...financeModuleGuard,
  requirePermission("finance:period_manage"),
  FinanceController.createFiscalYear,
);
router.post(
  "/finance/fiscal-years/:id/periods",
  ...financeModuleGuard,
  requirePermission("finance:period_manage"),
  FinanceController.addFiscalPeriod,
);
router.get(
  "/finance/fiscal-periods/:id/checklist",
  ...financeModuleGuard,
  requirePermission("finance:read"),
  FinanceController.periodCloseChecklist,
);
router.post(
  "/finance/fiscal-periods/:id/lock",
  ...financeModuleGuard,
  requirePermission("finance:period_manage"),
  FinanceController.lockFiscalPeriod,
);
router.post(
  "/finance/fiscal-periods/:id/reopen",
  ...financeModuleGuard,
  authorizeRoles("ADMIN", "MANAGER"),
  requirePermission("finance:period_manage"),
  FinanceController.reopenFiscalPeriod,
);

// Chart of Accounts & Cost Centres
router.get(
  "/finance/accounts",
  ...authSchool,
  requirePermission("finance:read", "finance:expense_submit", "procurement:read", "stores:read"),
  FinanceController.listAccounts,
);
router.post(
  "/finance/accounts",
  ...financeModuleGuard,
  requirePermission("finance:settings"),
  FinanceController.createAccount,
);
router.patch(
  "/finance/accounts/:id",
  ...financeModuleGuard,
  requirePermission("finance:settings"),
  FinanceController.updateAccount,
);

router.get(
  "/finance/cost-centres",
  ...authSchool,
  requirePermission("finance:read", "finance:expense_submit", "procurement:requisition_create", "stores:read"),
  FinanceController.listCostCentres,
);
router.post(
  "/finance/cost-centres",
  ...financeModuleGuard,
  requirePermission("finance:settings"),
  FinanceController.createCostCentre,
);
router.patch(
  "/finance/cost-centres/:id",
  ...financeModuleGuard,
  requirePermission("finance:settings"),
  FinanceController.updateCostCentre,
);

// Journal Entries & Fees Sync
router.get(
  "/finance/journals",
  ...financeModuleGuard,
  requirePermission("finance:read"),
  FinanceController.listJournals,
);
router.post(
  "/finance/journals",
  ...financeModuleGuard,
  requirePermission("finance:journal_post"),
  FinanceController.createJournal,
);
router.post(
  "/finance/journals/:id/reverse",
  ...financeModuleGuard,
  requirePermission("finance:journal_reverse"),
  FinanceController.reverseJournal,
);
router.post(
  "/finance/sync-fees",
  ...financeModuleGuard,
  requirePermission("finance:journal_post"),
  FinanceController.syncFeesToLedger,
);

// Budgets
router.get(
  "/finance/budgets",
  ...financeModuleGuard,
  requirePermission("finance:read"),
  FinanceController.listBudgets,
);
router.post(
  "/finance/budgets",
  ...financeModuleGuard,
  requirePermission("finance:budget_manage"),
  FinanceController.createBudget,
);
router.put(
  "/finance/budgets/:id/lines",
  ...financeModuleGuard,
  requirePermission("finance:budget_manage"),
  FinanceController.upsertBudgetLines,
);
router.post(
  "/finance/budgets/:id/approve",
  ...financeModuleGuard,
  requirePermission("finance:budget_approve"),
  FinanceController.approveBudget,
);
router.post(
  "/finance/budgets/:id/lock",
  ...financeModuleGuard,
  authorizeRoles("ADMIN", "MANAGER"),
  requirePermission("finance:budget_approve"),
  FinanceController.lockBudget,
);

// Expenses (Teachers/Staff can create/submit their own claims; Finance team approves/pays)
router.get(
  "/finance/expenses",
  ...authSchool,
  requirePermission("finance:read", "finance:expense_submit"),
  FinanceController.listExpenses,
);
router.post(
  "/finance/expenses",
  ...authSchool,
  requirePermission("finance:expense_submit", "finance:expense_approve"),
  FinanceController.createExpense,
);
router.post(
  "/finance/expenses/:id/submit",
  ...authSchool,
  requirePermission("finance:expense_submit", "finance:expense_approve"),
  FinanceController.submitExpense,
);
router.post(
  "/finance/expenses/:id/approve",
  ...financeModuleGuard,
  requirePermission("finance:expense_approve"),
  FinanceController.approveExpense,
);
router.post(
  "/finance/expenses/:id/reject",
  ...financeModuleGuard,
  requirePermission("finance:expense_approve"),
  FinanceController.rejectExpense,
);
router.post(
  "/finance/expenses/:id/pay",
  ...financeModuleGuard,
  requirePermission("finance:expense_pay"),
  FinanceController.payExpense,
);

// Petty Cash
router.get(
  "/finance/petty-cash",
  ...financeModuleGuard,
  requirePermission("finance:read"),
  FinanceController.listPettyCashFloats,
);
router.post(
  "/finance/petty-cash",
  ...financeModuleGuard,
  requirePermission("finance:expense_approve"),
  FinanceController.createPettyCashFloat,
);
router.post(
  "/finance/petty-cash/:id/vouchers",
  ...financeModuleGuard,
  requirePermission("finance:expense_pay"),
  FinanceController.createPettyCashVoucher,
);
router.post(
  "/finance/petty-cash/:id/replenish",
  ...financeModuleGuard,
  requirePermission("finance:expense_pay"),
  FinanceController.replenishPettyCash,
);

// Bank Accounts & Reconciliation
router.get(
  "/finance/bank-accounts",
  ...financeModuleGuard,
  requirePermission("finance:read"),
  FinanceController.listBankAccounts,
);
router.post(
  "/finance/bank-accounts",
  ...financeModuleGuard,
  requirePermission("finance:settings"),
  FinanceController.createBankAccount,
);
router.get(
  "/finance/bank-accounts/:id/reconciliation",
  ...financeModuleGuard,
  requirePermission("finance:reconcile"),
  FinanceController.getReconciliationWorkspace,
);
router.post(
  "/finance/bank-accounts/:id/statement-lines",
  ...financeModuleGuard,
  requirePermission("finance:reconcile"),
  FinanceController.importStatementLines,
);
router.post(
  "/finance/bank-accounts/:id/auto-match",
  ...financeModuleGuard,
  requirePermission("finance:reconcile"),
  FinanceController.runAutoMatch,
);
router.post(
  "/finance/statement-lines/:id/match",
  ...financeModuleGuard,
  requirePermission("finance:reconcile"),
  FinanceController.matchStatementLine,
);
router.post(
  "/finance/statement-lines/:id/unmatch",
  ...financeModuleGuard,
  requirePermission("finance:reconcile"),
  FinanceController.unmatchStatementLine,
);
router.post(
  "/finance/statement-lines/:id/ignore",
  ...financeModuleGuard,
  requirePermission("finance:reconcile"),
  FinanceController.ignoreStatementLine,
);

// Reports
router.get(
  "/reports/finance/trial-balance",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.trialBalanceReport,
);
router.get(
  "/reports/finance/income-vs-expenditure",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.incomeVsExpenditureReport,
);
router.get(
  "/reports/finance/balance-sheet",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.balanceSheetReport,
);
router.get(
  "/reports/finance/budget-vs-actual",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.budgetVsActualReport,
);
router.get(
  "/reports/finance/cash-book",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.cashBookReport,
);
router.get(
  "/reports/finance/general-ledger",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.generalLedgerReport,
);
router.get(
  "/reports/finance/payables-aging",
  ...financeModuleGuard,
  requirePermission("finance:reports"),
  FinanceController.payablesAgingReport,
);

export default router;
