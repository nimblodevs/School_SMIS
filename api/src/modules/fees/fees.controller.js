import { randomUUID } from "node:crypto";
import { performance } from "node:perf_hooks";
import { BadRequestError } from "../../shared/errors/AppError.js";
import { FeesService } from "./fees.service.js";
import { MpesaService } from "./mpesa.service.js";
import {
  createFeePaymentSchema,
  initiateMpesaStkSchema,
  mpesaCallbackParamsSchema,
  mpesaCallbackSchema,
  mpesaStkRequestIdSchema,
  mpesaTransactionStatusCallbackParamsSchema,
  mpesaTransactionStatusCallbackSchema,
  mpesaTransactionStatusRequestSchema,
  paymentIdempotencyKeySchema,
} from "./fees.validation.js";

export class FeesController {
  static async summary(req, res, next) {
    try {
      const data = await FeesService.summary(req.selectedSchoolId, req.user);
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async invoices(req, res, next) {
    try {
      const data = await FeesService.listInvoices(
        req.selectedSchoolId,
        req.user,
        {
          page: req.query.page,
          pageSize: req.query.pageSize,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async payments(req, res, next) {
    try {
      const data = await FeesService.listPayments(
        req.selectedSchoolId,
        req.user,
        {
          page: req.query.page,
          pageSize: req.query.pageSize,
        },
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async recordPayment(req, res, next) {
    try {
      const validation = createFeePaymentSchema.safeParse(req.body);
      if (!validation.success) {
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      }

      const keyValidation = paymentIdempotencyKeySchema.safeParse(
        req.get("Idempotency-Key"),
      );
      if (!keyValidation.success) {
        throw new BadRequestError(
          "A valid Idempotency-Key header is required.",
          keyValidation.error.format(),
        );
      }

      const result = await FeesService.recordPayment(
        req.selectedSchoolId,
        validation.data,
        req.user,
        keyValidation.data,
      );
      return res.status(result.replayed ? 200 : 201).json({
        success: true,
        data: result.payment,
        meta: { idempotentReplay: result.replayed },
      });
    } catch (error) {
      next(error);
    }
  }

  static async initiateMpesaStkPush(req, res, next) {
    try {
      const validation = initiateMpesaStkSchema.safeParse(req.body);
      if (!validation.success) {
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      }

      const keyValidation = paymentIdempotencyKeySchema.safeParse(
        req.get("Idempotency-Key"),
      );
      if (!keyValidation.success) {
        throw new BadRequestError(
          "A valid Idempotency-Key header is required.",
          keyValidation.error.format(),
        );
      }

      const traceId = `TRC-${randomUUID()}`;
      const startedAt = performance.now();
      const result = await MpesaService.initiateStkPush(
        req.selectedSchoolId,
        validation.data,
        req.user,
        keyValidation.data,
      );
      const correlationId = result.data.id;
      req.log.info(
        {
          traceId,
          correlationId,
          status: result.data.status,
          durationMs: Math.round(performance.now() - startedAt),
        },
        "M-Pesa STK request processed",
      );
      return res.status(result.created ? 202 : 200).json({
        success: true,
        data: result.data,
        meta: {
          idempotentReplay: !result.created,
          traceId,
          correlationId,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async mpesaStkStatus(req, res, next) {
    try {
      const validation = mpesaStkRequestIdSchema.safeParse(
        req.params.requestId,
      );
      if (!validation.success) {
        throw new BadRequestError(
          "Invalid M-Pesa request id.",
          validation.error.format(),
        );
      }

      const traceId = `TRC-${randomUUID()}`;
      const startedAt = performance.now();
      const data = await MpesaService.getStkStatus(
        req.selectedSchoolId,
        validation.data,
        req.user,
        { logger: req.log, traceId },
      );
      req.log.info(
        {
          traceId,
          correlationId: validation.data,
          status: data.status,
          durationMs: Math.round(performance.now() - startedAt),
        },
        "M-Pesa status response returned",
      );
      return res.json({
        success: true,
        data,
        meta: { traceId, correlationId: validation.data },
      });
    } catch (error) {
      next(error);
    }
  }

  static async activeMpesaStkRequest(req, res, next) {
    try {
      const validation = mpesaStkRequestIdSchema.safeParse(
        req.params.invoiceId,
      );
      if (!validation.success) {
        throw new BadRequestError(
          "Invalid invoice id.",
          validation.error.format(),
        );
      }

      const data = await MpesaService.getActiveStkRequest(
        req.selectedSchoolId,
        validation.data,
        req.user,
      );
      return res.json({ success: true, data });
    } catch (error) {
      next(error);
    }
  }

  static async requestMpesaTransactionStatus(req, res, next) {
    try {
      const validation = mpesaTransactionStatusRequestSchema.safeParse(
        req.body,
      );
      if (!validation.success) {
        throw new BadRequestError(
          "Validation error",
          validation.error.format(),
        );
      }

      const traceId = `TRC-${randomUUID()}`;
      const startedAt = performance.now();
      const result = await MpesaService.requestTransactionStatus(
        req.selectedSchoolId,
        validation.data.transactionID,
        req.user,
        { logger: req.log, traceId },
      );
      req.log.info(
        {
          traceId,
          correlationId: result.data.requestId,
          occasion: result.data.occasion,
          status: result.data.queryStatus,
          durationMs: Math.round(performance.now() - startedAt),
        },
        "M-Pesa transaction status query processed",
      );
      return res.status(result.created ? 202 : 200).json({
        success: true,
        data: result.data,
        meta: {
          idempotentReplay: !result.created,
          traceId,
          correlationId: result.data.requestId,
        },
      });
    } catch (error) {
      next(error);
    }
  }

  static async mpesaCallback(req, res, next) {
    try {
      const params = mpesaCallbackParamsSchema.safeParse(req.params);
      if (!params.success) {
        throw new BadRequestError(
          "Invalid M-Pesa callback route.",
          params.error.format(),
        );
      }
      const traceId = `TRC-${randomUUID()}`;
      const validation = mpesaCallbackSchema.safeParse(req.body);
      if (!validation.success) {
        req.log.warn(
          {
            traceId,
            correlationId: params.data.requestId,
            errors: validation.error.format(),
          },
          "M-Pesa callback payload rejected",
        );
        throw new BadRequestError(
          "Invalid M-Pesa callback payload.",
          validation.error.format(),
        );
      }

      const callback = validation.data.Body.stkCallback;
      await MpesaService.processCallback(
        params.data.schoolId,
        params.data.requestId,
        params.data.callbackToken,
        callback,
        new Date(),
        { logger: req.log, traceId },
      );
      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Accepted",
      });
    } catch (error) {
      next(error);
    }
  }

  static async mpesaTransactionStatusCallback(req, res, next) {
    try {
      const params = mpesaTransactionStatusCallbackParamsSchema.safeParse(
        req.params,
      );
      if (!params.success) {
        throw new BadRequestError(
          "Invalid M-Pesa transaction status callback route.",
          params.error.format(),
        );
      }

      const validation = mpesaTransactionStatusCallbackSchema.safeParse(
        req.body,
      );
      if (!validation.success) {
        req.log.warn(
          {
            traceId: `TRC-${randomUUID()}`,
            occasion: params.data.occasion,
            errors: validation.error.format(),
          },
          "M-Pesa transaction status callback payload rejected",
        );
        throw new BadRequestError(
          "Invalid M-Pesa transaction status callback payload.",
          validation.error.format(),
        );
      }

      const traceId = `TRC-${randomUUID()}`;
      const result = await MpesaService.processTransactionStatusCallback(
        params.data.schoolId,
        params.data.occasion,
        params.data.callbackToken,
        validation.data.Result,
      );
      req.log.info(
        {
          traceId,
          correlationId: result.data.requestId,
          occasion: params.data.occasion,
          resultCode: result.data.resultCode,
          duplicate: result.duplicate,
        },
        "M-Pesa transaction status callback processed",
      );
      return res.status(200).json({
        ResultCode: 0,
        ResultDesc: "Accepted",
      });
    } catch (error) {
      next(error);
    }
  }
}
