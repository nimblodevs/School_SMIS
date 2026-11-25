import { Router } from "express";
import { authenticate } from "../../middlewares/authMiddleware.js";
import {
  requireModuleAccess,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { StoresController } from "./stores.controller.js";

const router = Router();
const authSchool = [authenticate, resolveSchoolContext];
const storesGuard = [...authSchool, requireModuleAccess("STORES")];

// Stores & Categories
router.get(
  "/stores",
  ...authSchool,
  requirePermission("stores:read", "procurement:read"),
  StoresController.listStores,
);
router.post(
  "/stores",
  ...storesGuard,
  requirePermission("stores:manage"),
  StoresController.createStore,
);
router.get(
  "/stores/categories",
  ...authSchool,
  requirePermission("stores:read", "procurement:read"),
  StoresController.listCategories,
);
router.post(
  "/stores/categories",
  ...storesGuard,
  requirePermission("stores:manage"),
  StoresController.createCategory,
);

// Inventory Items & Movements
router.get(
  "/stores/items",
  ...authSchool,
  requirePermission("stores:read", "procurement:read", "procurement:requisition_create"),
  StoresController.listItems,
);
router.post(
  "/stores/items",
  ...storesGuard,
  requirePermission("stores:manage"),
  StoresController.createItem,
);
router.patch(
  "/stores/items/:id",
  ...storesGuard,
  requirePermission("stores:manage"),
  StoresController.updateItem,
);
router.get(
  "/stores/movements",
  ...storesGuard,
  requirePermission("stores:read"),
  StoresController.listMovements,
);

// Issues, Uniform Sales, Transfers, Adjustments
router.get(
  "/stores/issues",
  ...storesGuard,
  requirePermission("stores:read"),
  StoresController.listIssues,
);
router.post(
  "/stores/issues",
  ...storesGuard,
  requirePermission("stores:issue"),
  StoresController.issueStock,
);
router.get(
  "/stores/sales",
  ...storesGuard,
  requirePermission("stores:read", "fees:read"),
  StoresController.listSales,
);
router.post(
  "/stores/sales",
  ...storesGuard,
  requirePermission("stores:sell"),
  StoresController.sellItemsToStudent,
);
router.post(
  "/stores/transfers",
  ...storesGuard,
  requirePermission("stores:manage"),
  StoresController.transferStock,
);
router.post(
  "/stores/adjustments",
  ...storesGuard,
  requirePermission("stores:adjust"),
  StoresController.adjustStock,
);

// Stocktakes
router.get(
  "/stores/stocktakes",
  ...storesGuard,
  requirePermission("stores:read"),
  StoresController.listStocktakes,
);
router.post(
  "/stores/stocktakes",
  ...storesGuard,
  requirePermission("stores:stocktake"),
  StoresController.createStocktake,
);
router.put(
  "/stores/stocktakes/:id/counts",
  ...storesGuard,
  requirePermission("stores:stocktake"),
  StoresController.recordStocktakeCounts,
);
router.post(
  "/stores/stocktakes/:id/post",
  ...storesGuard,
  requirePermission("stores:stocktake"),
  StoresController.postStocktake,
);

// Reorder Alerts
router.get(
  "/stores/reorder-alerts",
  ...authSchool,
  requirePermission("stores:read", "procurement:read"),
  StoresController.getReorderAlerts,
);
router.post(
  "/stores/reorder-alerts/requisition",
  ...storesGuard,
  requirePermission("stores:manage", "procurement:requisition_create"),
  StoresController.createReorderRequisition,
);

// Asset Register
router.get(
  "/stores/assets",
  ...authSchool,
  requirePermission("stores:read", "staff:read"),
  StoresController.listAssets,
);
router.post(
  "/stores/assets",
  ...storesGuard,
  requirePermission("stores:asset_manage"),
  StoresController.createAsset,
);
router.patch(
  "/stores/assets/:id",
  ...storesGuard,
  requirePermission("stores:asset_manage"),
  StoresController.updateAsset,
);

// Stores Reports
router.get(
  "/reports/stores/valuation",
  ...storesGuard,
  requirePermission("stores:reports"),
  StoresController.stockValuationReport,
);
router.get(
  "/reports/stores/usage-by-department",
  ...storesGuard,
  requirePermission("stores:reports"),
  StoresController.usageByDepartmentReport,
);
router.get(
  "/reports/stores/slow-movers",
  ...storesGuard,
  requirePermission("stores:reports"),
  StoresController.slowMoversReport,
);

export default router;
