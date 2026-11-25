import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { ProcurementController } from "./procurement.controller.js";

const router = Router();
const authSchool = [authenticate, resolveSchoolContext];
const procGuard = [...authSchool, requireModuleAccess("PROCUREMENT")];

// Suppliers
router.get(
  "/procurement/suppliers",
  ...procGuard,
  requirePermission("procurement:read"),
  ProcurementController.listSuppliers,
);
router.get(
  "/procurement/suppliers/:id",
  ...procGuard,
  (req, res, next) => {
    if (String(req.query.reveal) === "true") {
      return requirePermission("procurement:supplier_bank_reveal")(req, res, next);
    }
    return requirePermission("procurement:read")(req, res, next);
  },
  ProcurementController.getSupplier,
);
router.post(
  "/procurement/suppliers",
  ...procGuard,
  requirePermission("procurement:supplier_manage"),
  ProcurementController.createSupplier,
);
router.patch(
  "/procurement/suppliers/:id",
  ...procGuard,
  requirePermission("procurement:supplier_manage"),
  ProcurementController.updateSupplier,
);
router.post(
  "/procurement/suppliers/:id/block",
  ...procGuard,
  requirePermission("procurement:supplier_manage"),
  ProcurementController.blockSupplier,
);
router.post(
  "/procurement/suppliers/:id/unblock",
  ...procGuard,
  requirePermission("procurement:supplier_manage"),
  ProcurementController.unblockSupplier,
);

// Requisitions (Teachers/Staff can create/submit; HOD/Finance approve)
router.get(
  "/procurement/requisitions",
  ...authSchool,
  requirePermission("procurement:read", "procurement:requisition_create", "procurement:requisition_hod_approve"),
  ProcurementController.listRequisitions,
);
router.post(
  "/procurement/requisitions",
  ...authSchool,
  requirePermission("procurement:requisition_create", "procurement:po_manage"),
  ProcurementController.createRequisition,
);
router.post(
  "/procurement/requisitions/:id/submit",
  ...authSchool,
  requirePermission("procurement:requisition_create", "procurement:po_manage"),
  ProcurementController.submitRequisition,
);
router.post(
  "/procurement/requisitions/:id/hod-approve",
  ...authSchool,
  requirePermission("procurement:requisition_hod_approve", "procurement:requisition_finance_approve"),
  ProcurementController.hodApproveRequisition,
);
router.post(
  "/procurement/requisitions/:id/finance-approve",
  ...procGuard,
  requirePermission("procurement:requisition_finance_approve"),
  ProcurementController.financeApproveRequisition,
);
router.post(
  "/procurement/requisitions/:id/reject",
  ...authSchool,
  requirePermission("procurement:requisition_hod_approve", "procurement:requisition_finance_approve"),
  ProcurementController.rejectRequisition,
);

// Purchase Orders
router.get(
  "/procurement/purchase-orders",
  ...procGuard,
  requirePermission("procurement:read"),
  ProcurementController.listPurchaseOrders,
);
router.post(
  "/procurement/purchase-orders",
  ...procGuard,
  requirePermission("procurement:po_manage"),
  ProcurementController.createPurchaseOrder,
);
router.post(
  "/procurement/purchase-orders/:id/approve",
  ...procGuard,
  requirePermission("procurement:po_approve"),
  ProcurementController.approvePurchaseOrder,
);
router.post(
  "/procurement/purchase-orders/:id/send",
  ...procGuard,
  requirePermission("procurement:po_manage"),
  ProcurementController.sendPurchaseOrder,
);
router.post(
  "/procurement/purchase-orders/:id/cancel",
  ...procGuard,
  requirePermission("procurement:po_approve"),
  ProcurementController.cancelPurchaseOrder,
);

// Goods Receipts
router.get(
  "/procurement/goods-receipts",
  ...authSchool,
  requirePermission("procurement:read", "stores:read"),
  ProcurementController.listGoodsReceipts,
);
router.post(
  "/procurement/goods-receipts",
  ...authSchool,
  requirePermission("procurement:grn_receive", "stores:manage"),
  ProcurementController.receiveGoods,
);

// Supplier Invoices & Payments
router.get(
  "/procurement/supplier-invoices",
  ...procGuard,
  requirePermission("procurement:read"),
  ProcurementController.listSupplierInvoices,
);
router.post(
  "/procurement/supplier-invoices",
  ...procGuard,
  requirePermission("procurement:invoice_record"),
  ProcurementController.createSupplierInvoice,
);
router.get(
  "/procurement/supplier-payments",
  ...procGuard,
  requirePermission("procurement:read"),
  ProcurementController.listSupplierPayments,
);
router.post(
  "/procurement/supplier-payments",
  ...procGuard,
  requirePermission("procurement:payment_create"),
  ProcurementController.createSupplierPayment,
);
router.post(
  "/procurement/supplier-payments/:id/release",
  ...procGuard,
  requirePermission("procurement:payment_release"),
  ProcurementController.releaseSupplierPayment,
);

export default router;
