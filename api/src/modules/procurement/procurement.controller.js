import { z } from "zod";
import { ValidationError } from "../../shared/errors/AppError.js";
import { ProcurementService } from "./procurement.service.js";
import {
  blockSupplierSchema,
  createGoodsReceiptSchema,
  createPurchaseOrderSchema,
  createRequisitionSchema,
  createSupplierInvoiceSchema,
  createSupplierPaymentSchema,
  createSupplierSchema,
  rejectRequisitionSchema,
  updateSupplierSchema,
} from "./procurement.validation.js";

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

export class ProcurementController {
  static async listSuppliers(req, res, next) {
    try {
      const data = await ProcurementService.listSuppliers(req.selectedSchoolId, req.query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getSupplier(req, res, next) {
    try {
      const supplierId = parseUuid(req.params.id, "supplierId");
      const revealBank = String(req.query.reveal) === "true";
      const data = await ProcurementService.getSupplier(
        req.selectedSchoolId,
        supplierId,
        req.user,
        revealBank,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createSupplier(req, res, next) {
    try {
      const body = parseBody(createSupplierSchema, req.body);
      const data = await ProcurementService.createSupplier(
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

  static async updateSupplier(req, res, next) {
    try {
      const supplierId = parseUuid(req.params.id, "supplierId");
      const body = parseBody(updateSupplierSchema, req.body);
      const data = await ProcurementService.updateSupplier(
        req.selectedSchoolId,
        supplierId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async blockSupplier(req, res, next) {
    try {
      const supplierId = parseUuid(req.params.id, "supplierId");
      const body = parseBody(blockSupplierSchema, req.body);
      const data = await ProcurementService.setSupplierBlockStatus(
        req.selectedSchoolId,
        supplierId,
        req.user,
        true,
        body.reason,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async unblockSupplier(req, res, next) {
    try {
      const supplierId = parseUuid(req.params.id, "supplierId");
      const data = await ProcurementService.setSupplierBlockStatus(
        req.selectedSchoolId,
        supplierId,
        req.user,
        false,
        null,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listRequisitions(req, res, next) {
    try {
      const data = await ProcurementService.listRequisitions(
        req.selectedSchoolId,
        req.user,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createRequisition(req, res, next) {
    try {
      const body = parseBody(createRequisitionSchema, req.body);
      const data = await ProcurementService.createRequisition(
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

  static async submitRequisition(req, res, next) {
    try {
      const reqId = parseUuid(req.params.id, "requisitionId");
      const data = await ProcurementService.submitRequisition(
        req.selectedSchoolId,
        reqId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async hodApproveRequisition(req, res, next) {
    try {
      const reqId = parseUuid(req.params.id, "requisitionId");
      const data = await ProcurementService.approveRequisitionStage(
        req.selectedSchoolId,
        reqId,
        req.user,
        "HOD",
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async financeApproveRequisition(req, res, next) {
    try {
      const reqId = parseUuid(req.params.id, "requisitionId");
      const data = await ProcurementService.approveRequisitionStage(
        req.selectedSchoolId,
        reqId,
        req.user,
        "FINANCE",
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async rejectRequisition(req, res, next) {
    try {
      const reqId = parseUuid(req.params.id, "requisitionId");
      const body = parseBody(rejectRequisitionSchema, req.body);
      const data = await ProcurementService.rejectRequisition(
        req.selectedSchoolId,
        reqId,
        req.user,
        body.reason,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listPurchaseOrders(req, res, next) {
    try {
      const data = await ProcurementService.listPurchaseOrders(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createPurchaseOrder(req, res, next) {
    try {
      const body = parseBody(createPurchaseOrderSchema, req.body);
      const data = await ProcurementService.createPurchaseOrder(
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

  static async approvePurchaseOrder(req, res, next) {
    try {
      const poId = parseUuid(req.params.id, "poId");
      const data = await ProcurementService.approvePurchaseOrder(
        req.selectedSchoolId,
        poId,
        req.user,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async sendPurchaseOrder(req, res, next) {
    try {
      const poId = parseUuid(req.params.id, "poId");
      const data = await ProcurementService.sendPurchaseOrder(
        req.selectedSchoolId,
        poId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async cancelPurchaseOrder(req, res, next) {
    try {
      const poId = parseUuid(req.params.id, "poId");
      const data = await ProcurementService.cancelPurchaseOrder(
        req.selectedSchoolId,
        poId,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listGoodsReceipts(req, res, next) {
    try {
      const data = await ProcurementService.listGoodsReceipts(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async receiveGoods(req, res, next) {
    try {
      const body = parseBody(createGoodsReceiptSchema, req.body);
      const data = await ProcurementService.receiveGoods(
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

  static async listSupplierInvoices(req, res, next) {
    try {
      const data = await ProcurementService.listSupplierInvoices(
        req.selectedSchoolId,
        req.query,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createSupplierInvoice(req, res, next) {
    try {
      const body = parseBody(createSupplierInvoiceSchema, req.body);
      const data = await ProcurementService.createSupplierInvoice(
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

  static async listSupplierPayments(req, res, next) {
    try {
      const data = await ProcurementService.listSupplierPayments(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createSupplierPayment(req, res, next) {
    try {
      const body = parseBody(createSupplierPaymentSchema, req.body);
      const data = await ProcurementService.createSupplierPayment(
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

  static async releaseSupplierPayment(req, res, next) {
    try {
      const paymentId = parseUuid(req.params.id, "paymentId");
      const data = await ProcurementService.releaseSupplierPayment(
        req.selectedSchoolId,
        paymentId,
        req.user,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
