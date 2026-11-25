import { z } from "zod";
import { ValidationError } from "../../shared/errors/AppError.js";
import { StoresService } from "./stores.service.js";
import {
  adjustStockSchema,
  createAssetSchema,
  createCategorySchema,
  createItemSchema,
  createReorderRequisitionSchema,
  createStockIssueSchema,
  createStockSaleSchema,
  createStocktakeSchema,
  createStoreSchema,
  recordStocktakeCountsSchema,
  transferStockSchema,
  updateAssetSchema,
  updateItemSchema,
} from "./stores.validation.js";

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

export class StoresController {
  static async listStores(req, res, next) {
    try {
      const data = await StoresService.listStores(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createStore(req, res, next) {
    try {
      const body = parseBody(createStoreSchema, req.body);
      const data = await StoresService.createStore(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listCategories(req, res, next) {
    try {
      const data = await StoresService.listCategories(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createCategory(req, res, next) {
    try {
      const body = parseBody(createCategorySchema, req.body);
      const data = await StoresService.createCategory(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listItems(req, res, next) {
    try {
      const data = await StoresService.listItems(req.selectedSchoolId, req.query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createItem(req, res, next) {
    try {
      const body = parseBody(createItemSchema, req.body);
      const data = await StoresService.createItem(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async updateItem(req, res, next) {
    try {
      const itemId = parseUuid(req.params.id, "itemId");
      const body = parseBody(updateItemSchema, req.body);
      const data = await StoresService.updateItem(
        req.selectedSchoolId,
        itemId,
        req.user,
        body,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listMovements(req, res, next) {
    try {
      const data = await StoresService.listMovements(req.selectedSchoolId, req.query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listIssues(req, res, next) {
    try {
      const data = await StoresService.listIssues(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async issueStock(req, res, next) {
    try {
      const body = parseBody(createStockIssueSchema, req.body);
      const data = await StoresService.issueStock(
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

  static async listSales(req, res, next) {
    try {
      const data = await StoresService.listSales(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async sellItemsToStudent(req, res, next) {
    try {
      const body = parseBody(createStockSaleSchema, req.body);
      const data = await StoresService.sellItemsToStudent(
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

  static async transferStock(req, res, next) {
    try {
      const body = parseBody(transferStockSchema, req.body);
      const data = await StoresService.transferStock(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async adjustStock(req, res, next) {
    try {
      const body = parseBody(adjustStockSchema, req.body);
      const data = await StoresService.adjustStock(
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

  static async listStocktakes(req, res, next) {
    try {
      const data = await StoresService.listStocktakes(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createStocktake(req, res, next) {
    try {
      const body = parseBody(createStocktakeSchema, req.body);
      const data = await StoresService.createStocktake(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async recordStocktakeCounts(req, res, next) {
    try {
      const stocktakeId = parseUuid(req.params.id, "stocktakeId");
      const body = parseBody(recordStocktakeCountsSchema, req.body);
      const data = await StoresService.recordStocktakeCounts(
        req.selectedSchoolId,
        stocktakeId,
        body,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async postStocktake(req, res, next) {
    try {
      const stocktakeId = parseUuid(req.params.id, "stocktakeId");
      const data = await StoresService.postStocktake(
        req.selectedSchoolId,
        stocktakeId,
        req.user,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async getReorderAlerts(req, res, next) {
    try {
      const data = await StoresService.getReorderAlerts(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createReorderRequisition(req, res, next) {
    try {
      const body = parseBody(createReorderRequisitionSchema, req.body);
      const data = await StoresService.createDraftRequisitionFromAlerts(
        req.selectedSchoolId,
        req.user,
        body,
      );
      return res.status(201).json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async listAssets(req, res, next) {
    try {
      const data = await StoresService.listAssets(req.selectedSchoolId, req.query);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async createAsset(req, res, next) {
    try {
      const body = parseBody(createAssetSchema, req.body);
      const data = await StoresService.createAsset(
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

  static async updateAsset(req, res, next) {
    try {
      const assetId = parseUuid(req.params.id, "assetId");
      const body = parseBody(updateAssetSchema, req.body);
      const data = await StoresService.updateAsset(
        req.selectedSchoolId,
        assetId,
        req.user,
        body,
        auditCtx(req),
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async stockValuationReport(req, res, next) {
    try {
      const data = await StoresService.stockValuationReport(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async usageByDepartmentReport(req, res, next) {
    try {
      const data = await StoresService.usageByDepartmentReport(req.selectedSchoolId);
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }

  static async slowMoversReport(req, res, next) {
    try {
      const data = await StoresService.slowMoversReport(
        req.selectedSchoolId,
        req.query.days || 90,
      );
      return res.json({ success: true, data });
    } catch (error) {
      return next(error);
    }
  }
}
