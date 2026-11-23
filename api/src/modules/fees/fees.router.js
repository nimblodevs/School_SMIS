import { Router } from "express";
import rateLimit from "express-rate-limit";
import { authenticate } from "../../middlewares/authMiddleware.js";
import { resolveSchoolContext } from "../../middlewares/schoolContextMiddleware.js";
import { mpesaIpWhitelist } from "../../middlewares/mpesaIpWhitelist.js";
import {
  authorizeModule,
  requirePermission,
} from "../../middlewares/roleMiddleware.js";
import { clientIpKey } from "../../shared/http/rateLimitKey.js";
import { FeesController } from "./fees.controller.js";

const router = Router();

const mpesaCallbackRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  keyGenerator: clientIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

const mpesaTransactionStatusRateLimit = rateLimit({
  windowMs: 60 * 1000,
  limit: 5,
  keyGenerator: clientIpKey,
  standardHeaders: "draft-8",
  legacyHeaders: false,
});

router.post(
  "/mpesa/callback/:schoolId/:requestId/:callbackToken",
  mpesaCallbackRateLimit,
  mpesaIpWhitelist,
  FeesController.mpesaCallback,
);
router.post(
  "/mpesa/transaction-status/callback/:schoolId/:occasion/:callbackToken",
  mpesaCallbackRateLimit,
  mpesaIpWhitelist,
  FeesController.mpesaTransactionStatusCallback,
);

router.use(authenticate, resolveSchoolContext, authorizeModule("FEES"));

router.get("/summary", requirePermission("fees:read"), FeesController.summary);
router.get(
  "/invoices",
  requirePermission("fees:read"),
  FeesController.invoices,
);
router.get(
  "/payments",
  requirePermission("fees:read"),
  FeesController.payments,
);
router.post(
  "/payments",
  requirePermission("fees:create"),
  FeesController.recordPayment,
);
router.post(
  "/mpesa/stk-push",
  requirePermission("fees:create"),
  FeesController.initiateMpesaStkPush,
);
router.post(
  "/mpesa/transaction-status",
  requirePermission("fees:read"),
  mpesaTransactionStatusRateLimit,
  FeesController.requestMpesaTransactionStatus,
);
router.get(
  "/mpesa/invoices/:invoiceId/active-request",
  requirePermission("fees:read"),
  FeesController.activeMpesaStkRequest,
);
router.get(
  "/mpesa/requests/:requestId",
  requirePermission("fees:read"),
  FeesController.mpesaStkStatus,
);

export default router;
