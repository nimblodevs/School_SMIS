import {
  createHash,
  randomBytes,
  randomUUID,
  timingSafeEqual,
} from "node:crypto";
import { performance } from "node:perf_hooks";
import { and, desc, eq, inArray, ne } from "drizzle-orm";
import { getDatabase } from "../../db/client.js";
import { invoices, mpesaStkRequests } from "../../db/schema.js";
import {
  ConflictError,
  NotFoundError,
  ServiceUnavailableError,
  UnauthorizedError,
} from "../../shared/errors/AppError.js";
import {
  assertFeesAccess,
  createAllocatedPayment,
  decimalToCents,
} from "./fees.service.js";
import { DarajaClient, DarajaTransportError } from "./daraja.client.js";

const client = new DarajaClient();
const idempotencyWindowMs = 24 * 60 * 60 * 1000;
const statusCheckIntervalMs = 10 * 1000;
const transactionStatusQueryIntervalMs = 5 * 60 * 1000;
const activeRequestStatuses = [
  "INITIATING",
  "PENDING",
  "RECONCILIATION_REQUIRED",
];

function requestHash(input) {
  return createHash("sha256")
    .update(
      JSON.stringify({
        invoiceId: input.invoiceId,
        amountCents: decimalToCents(input.amount),
        phoneNumber: input.phoneNumber,
      }),
    )
    .digest("hex");
}

function getStatusMessage(attempt) {
  switch (attempt.status) {
    case "INITIATING":
      return "The request is being confirmed. Do not start another payment yet.";
    case "PENDING":
      return "Approve the M-Pesa prompt on the phone to complete payment.";
    case "COMPLETED":
      return "M-Pesa payment confirmed.";
    case "RECONCILIATION_REQUIRED":
      return "M-Pesa received the payment, but automatic invoice allocation needs review. Contact the bursar with the receipt number.";
    default:
      return "The M-Pesa payment was not completed. You can try again.";
  }
}

function responseFor(attempt, message) {
  return {
    id: attempt.id,
    status: attempt.status,
    message: message || getStatusMessage(attempt),
    ...(attempt.paymentResponse ? { payment: attempt.paymentResponse } : {}),
    ...(attempt.receiptNumber ? { receiptNumber: attempt.receiptNumber } : {}),
  };
}

function readMetadata(callback) {
  const items = callback.CallbackMetadata?.Item ?? [];
  return Object.fromEntries(items.map(({ Name, Value }) => [Name, Value]));
}

async function hasReceiptClaim(tx, schoolId, requestId, receiptNumber) {
  if (!receiptNumber) return false;
  const [claim] = await tx
    .select({ id: mpesaStkRequests.id })
    .from(mpesaStkRequests)
    .where(
      and(
        eq(mpesaStkRequests.schoolId, schoolId),
        eq(mpesaStkRequests.receiptNumber, receiptNumber),
        ne(mpesaStkRequests.id, requestId),
      ),
    )
    .limit(1);
  return Boolean(claim);
}

function matchesCallbackToken(attempt, token) {
  return matchesTokenHash(attempt.callbackTokenHash, token);
}

function matchesTokenHash(tokenHash, token) {
  if (typeof tokenHash !== "string" || !/^[a-f0-9]{64}$/i.test(tokenHash)) {
    return false;
  }
  const expected = Buffer.from(tokenHash, "hex");
  const supplied = createHash("sha256").update(token).digest();
  return (
    expected.length === supplied.length && timingSafeEqual(expected, supplied)
  );
}

function transactionStatusResponseFor(attempt) {
  return {
    requestId: attempt.id,
    transactionID: attempt.receiptNumber,
    occasion: attempt.transactionStatusOccasion || null,
    queryStatus: attempt.transactionStatusQueryStatus || "NOT_REQUESTED",
    requestedAt: attempt.transactionStatusQueryAt || null,
    callbackAt: attempt.transactionStatusCallbackAt || null,
    resultCode: attempt.transactionStatusResultCode ?? null,
    resultDescription: attempt.transactionStatusDescription || null,
    transactionStatus: attempt.transactionStatus || null,
  };
}

function startProviderStatusCheck({
  database,
  schoolId,
  requestId,
  checkoutRequestId,
  traceId,
  logger,
}) {
  const startedAt = performance.now();
  void client
    .queryStkStatus(checkoutRequestId)
    .then(async (providerStatus) => {
      let status = "PENDING";
      if (
        providerStatus.resultCode !== null &&
        providerStatus.resultCode !== 0
      ) {
        const checkedAt = new Date();
        const updatedAttempt = await database.transaction(async (tx) => {
          const [current] = await tx
            .select()
            .from(mpesaStkRequests)
            .where(
              and(
                eq(mpesaStkRequests.id, requestId),
                eq(mpesaStkRequests.schoolId, schoolId),
              ),
            )
            .limit(1)
            .for("update");
          if (!current) throw new NotFoundError("M-Pesa request not found.");
          if (current.status !== "PENDING") return current;

          const [failed] = await tx
            .update(mpesaStkRequests)
            .set({
              status: "FAILED",
              resultCode: providerStatus.resultCode,
              resultDescription: providerStatus.resultDescription.slice(0, 512),
              updatedAt: checkedAt,
            })
            .where(eq(mpesaStkRequests.id, requestId))
            .returning();
          return failed;
        });
        status = updatedAttempt.status;
      }

      logger.info(
        {
          traceId,
          correlationId: requestId,
          checkoutRequestId,
          resultCode: providerStatus.resultCode,
          status,
          durationMs: Math.round(performance.now() - startedAt),
        },
        "M-Pesa provider status check completed",
      );
    })
    .catch((error) => {
      const unavailable = error instanceof ServiceUnavailableError;
      logger[unavailable ? "warn" : "error"](
        {
          err: error,
          traceId,
          correlationId: requestId,
          checkoutRequestId,
          durationMs: Math.round(performance.now() - startedAt),
        },
        unavailable
          ? "M-Pesa status provider is unavailable; request remains pending"
          : "M-Pesa provider status check failed",
      );
    });
}

export class MpesaService {
  static async initiateStkPush(
    schoolId,
    input,
    actor,
    idempotencyKey,
    now = new Date(),
  ) {
    assertFeesAccess(actor, "You do not have access to record fees payments");
    client.assertConfigured();

    const requestId = randomUUID();
    const callbackToken = randomBytes(32).toString("hex");
    const normalizedHash = requestHash(input);
    const database = getDatabase();

    const reservation = await database.transaction(async (tx) => {
      const [created] = await tx
        .insert(mpesaStkRequests)
        .values({
          id: requestId,
          schoolId,
          invoiceId: input.invoiceId,
          createdById: actor.id,
          idempotencyKey,
          requestHash: normalizedHash,
          phoneNumber: input.phoneNumber,
          amount: input.amount,
          callbackTokenHash: createHash("sha256")
            .update(callbackToken)
            .digest("hex"),
          status: "INITIATING",
          expiresAt: new Date(now.getTime() + idempotencyWindowMs),
        })
        .onConflictDoNothing({
          target: [mpesaStkRequests.schoolId, mpesaStkRequests.idempotencyKey],
        })
        .returning({ id: mpesaStkRequests.id });

      if (!created) {
        const [existing] = await tx
          .select()
          .from(mpesaStkRequests)
          .where(
            and(
              eq(mpesaStkRequests.schoolId, schoolId),
              eq(mpesaStkRequests.idempotencyKey, idempotencyKey),
            ),
          )
          .limit(1)
          .for("update");
        if (!existing) {
          throw new ConflictError("The M-Pesa request could not be reserved.");
        }
        if (existing.expiresAt <= now) {
          throw new ConflictError(
            "This M-Pesa idempotency key has expired. Reconcile the request before starting another payment.",
          );
        }
        if (existing.requestHash !== normalizedHash) {
          throw new ConflictError(
            "This idempotency key was already used with different M-Pesa payment details.",
          );
        }
        return { attempt: existing, created: false };
      }

      const [invoice] = await tx
        .select({
          id: invoices.id,
          invoiceNumber: invoices.invoiceNumber,
          amount: invoices.amount,
          amountPaid: invoices.amountPaid,
          balance: invoices.balance,
        })
        .from(invoices)
        .where(
          and(
            eq(invoices.id, input.invoiceId),
            eq(invoices.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!invoice) throw new NotFoundError("Invoice not found.");
      if (
        decimalToCents(invoice.amountPaid) + decimalToCents(invoice.balance) !==
        decimalToCents(invoice.amount)
      ) {
        throw new ConflictError(
          "The invoice balance needs reconciliation before an M-Pesa payment can be started.",
        );
      }
      if (decimalToCents(input.amount) > decimalToCents(invoice.balance)) {
        throw new ConflictError(
          "The M-Pesa amount exceeds the invoice's current balance.",
        );
      }

      const [existingActiveRequest] = await tx
        .select({ id: mpesaStkRequests.id })
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.schoolId, schoolId),
            eq(mpesaStkRequests.invoiceId, input.invoiceId),
            ne(mpesaStkRequests.id, requestId),
            inArray(mpesaStkRequests.status, activeRequestStatuses),
          ),
        )
        .limit(1);
      if (existingActiveRequest) {
        throw new ConflictError(
          "An M-Pesa payment for this invoice is already in progress or needs reconciliation.",
        );
      }

      const [attempt] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(eq(mpesaStkRequests.id, requestId))
        .limit(1);
      return {
        attempt,
        created: true,
        invoiceNumber: invoice.invoiceNumber,
      };
    });

    if (!reservation.created) {
      return {
        created: false,
        data: responseFor(reservation.attempt),
      };
    }

    let providerRequest;
    try {
      providerRequest = await client.initiateStkPush({
        amount: input.amount,
        phoneNumber: input.phoneNumber,
        invoiceNumber: reservation.invoiceNumber,
        schoolId,
        requestId,
        callbackToken,
      });
    } catch (error) {
      if (error instanceof DarajaTransportError) {
        const [attempt] = await database
          .select()
          .from(mpesaStkRequests)
          .where(
            and(
              eq(mpesaStkRequests.id, requestId),
              eq(mpesaStkRequests.schoolId, schoolId),
            ),
          )
          .limit(1);
        return {
          created: true,
          data: responseFor(
            attempt,
            "M-Pesa has not confirmed whether the prompt was sent. We are waiting for its callback; do not submit another payment.",
          ),
        };
      }

      if (!(error instanceof ServiceUnavailableError)) throw error;
      await database
        .update(mpesaStkRequests)
        .set({
          status: "FAILED",
          resultDescription: error.message.slice(0, 512),
          updatedAt: now,
        })
        .where(
          and(
            eq(mpesaStkRequests.id, requestId),
            eq(mpesaStkRequests.schoolId, schoolId),
            eq(mpesaStkRequests.status, "INITIATING"),
          ),
        );
      const [attempt] = await database
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.id, requestId),
            eq(mpesaStkRequests.schoolId, schoolId),
          ),
        )
        .limit(1);
      if (!attempt) throw new NotFoundError("M-Pesa request not found.");
      return {
        created: true,
        data: responseFor(attempt, error.message),
      };
    }

    const [attempt] = await database.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.id, requestId),
            eq(mpesaStkRequests.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!current) throw new NotFoundError("M-Pesa request not found.");
      if (current.status === "INITIATING") {
        await tx
          .update(mpesaStkRequests)
          .set({
            status: "PENDING",
            merchantRequestId: providerRequest.merchantRequestId,
            checkoutRequestId: providerRequest.checkoutRequestId,
            resultDescription: providerRequest.customerMessage || null,
            updatedAt: now,
          })
          .where(eq(mpesaStkRequests.id, requestId));
      }
      const [updated] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(eq(mpesaStkRequests.id, requestId))
        .limit(1);
      return [updated];
    });

    return {
      created: true,
      data: responseFor(attempt),
    };
  }

  static async processCallback(
    schoolId,
    requestId,
    callbackToken,
    callback,
    now = new Date(),
    traceContext,
  ) {
    const database = getDatabase();
    const startedAt = performance.now();
    let initiatedAt;
    const result = await database.transaction(async (tx) => {
      const [attempt] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.id, requestId),
            eq(mpesaStkRequests.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!attempt || !matchesCallbackToken(attempt, callbackToken)) {
        throw new UnauthorizedError("M-Pesa callback authentication failed.");
      }
      initiatedAt = attempt.createdAt;
      if (
        attempt.status === "COMPLETED" ||
        attempt.status === "RECONCILIATION_REQUIRED"
      ) {
        return responseFor(attempt);
      }
      if (
        (attempt.checkoutRequestId &&
          attempt.checkoutRequestId !== callback.CheckoutRequestID) ||
        (attempt.merchantRequestId &&
          attempt.merchantRequestId !== callback.MerchantRequestID)
      ) {
        throw new ConflictError(
          "M-Pesa callback identifiers do not match the request.",
        );
      }

      const callbackFields = {
        merchantRequestId: callback.MerchantRequestID,
        checkoutRequestId: callback.CheckoutRequestID,
        callbackReceivedAt: now,
        resultCode: callback.ResultCode,
        resultDescription: callback.ResultDesc.slice(0, 512),
        updatedAt: now,
      };
      if (callback.ResultCode !== 0) {
        const [failed] = await tx
          .update(mpesaStkRequests)
          .set({ ...callbackFields, status: "FAILED" })
          .where(eq(mpesaStkRequests.id, requestId))
          .returning();
        return responseFor(failed);
      }

      const metadata = readMetadata(callback);
      const receiptNumber =
        typeof metadata.MpesaReceiptNumber === "string"
          ? metadata.MpesaReceiptNumber.trim()
          : "";
      const callbackAmount = Number(metadata.Amount);
      const callbackPhone = String(metadata.PhoneNumber ?? "");
      const receiptAlreadyClaimed = await hasReceiptClaim(
        tx,
        schoolId,
        requestId,
        receiptNumber,
      );
      const matchesPayment =
        Number.isSafeInteger(callbackAmount) &&
        callbackAmount * 100 === decimalToCents(attempt.amount) &&
        callbackPhone === attempt.phoneNumber &&
        /^[a-z\d]{5,32}$/i.test(receiptNumber);

      if (!matchesPayment || receiptAlreadyClaimed) {
        const [reconciliation] = await tx
          .update(mpesaStkRequests)
          .set({
            ...callbackFields,
            receiptNumber: receiptAlreadyClaimed ? null : receiptNumber || null,
            status: "RECONCILIATION_REQUIRED",
            resultDescription: receiptAlreadyClaimed
              ? "M-Pesa reported success, but the receipt number is already associated with another request."
              : "M-Pesa reported success, but the callback details did not match the request.",
          })
          .where(eq(mpesaStkRequests.id, requestId))
          .returning();
        return responseFor(
          reconciliation,
          receiptAlreadyClaimed
            ? `Receipt ${receiptNumber} is already associated with another payment request. Contact the bursar for review.`
            : undefined,
        );
      }

      try {
        const payment = await createAllocatedPayment(
          tx,
          schoolId,
          {
            invoiceId: attempt.invoiceId,
            amount: attempt.amount,
            method: "MPESA",
            reference: receiptNumber,
            recordedById: attempt.createdById,
          },
          now,
        );
        const [completed] = await tx
          .update(mpesaStkRequests)
          .set({
            ...callbackFields,
            receiptNumber,
            paymentId: payment.id,
            paymentResponse: payment,
            status: "COMPLETED",
            completedAt: now,
          })
          .where(eq(mpesaStkRequests.id, requestId))
          .returning();
        return responseFor(completed);
      } catch (error) {
        if (!(
          error instanceof ConflictError || error instanceof NotFoundError
        )) {
          throw error;
        }
        const [reconciliation] = await tx
          .update(mpesaStkRequests)
          .set({
            ...callbackFields,
            receiptNumber,
            status: "RECONCILIATION_REQUIRED",
            resultDescription:
              "M-Pesa received this payment, but the invoice could not be allocated automatically.",
          })
          .where(eq(mpesaStkRequests.id, requestId))
          .returning();
        return responseFor(reconciliation);
      }
    });

    traceContext?.logger?.info(
      {
        traceId: traceContext.traceId,
        correlationId: requestId,
        resultCode: callback.ResultCode,
        status: result.status,
        callbackDelayMs:
          initiatedAt instanceof Date
            ? Math.max(0, now.getTime() - initiatedAt.getTime())
            : undefined,
        durationMs: Math.round(performance.now() - startedAt),
      },
      "M-Pesa callback processed",
    );
    return result;
  }

  static async getStkStatus(
    schoolId,
    requestId,
    actor,
    { now = new Date(), logger, traceId },
  ) {
    assertFeesAccess(actor);
    const database = getDatabase();
    const snapshot = await database.transaction(async (tx) => {
      const [attempt] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.id, requestId),
            eq(mpesaStkRequests.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!attempt) throw new NotFoundError("M-Pesa request not found.");

      const shouldCheck =
        attempt.status === "PENDING" &&
        attempt.checkoutRequestId &&
        (!attempt.lastStatusCheckedAt ||
          now.getTime() - attempt.lastStatusCheckedAt.getTime() >=
            statusCheckIntervalMs);
      if (shouldCheck) {
        await tx
          .update(mpesaStkRequests)
          .set({ lastStatusCheckedAt: now, updatedAt: now })
          .where(eq(mpesaStkRequests.id, requestId));
      }
      return { attempt, shouldCheck };
    });

    if (snapshot.shouldCheck) {
      if (!logger || !traceId) {
        throw new Error(
          "M-Pesa status refresh requires a request logger and trace ID.",
        );
      }
      startProviderStatusCheck({
        database,
        schoolId,
        requestId,
        checkoutRequestId: snapshot.attempt.checkoutRequestId,
        traceId,
        logger,
      });
    }

    return responseFor(snapshot.attempt);
  }

  static async requestTransactionStatus(
    schoolId,
    transactionId,
    actor,
    { now = new Date(), logger, traceId },
  ) {
    assertFeesAccess(actor);
    const securityCredential = client.assertTransactionStatusConfigured();
    const database = getDatabase();
    const occasion = `TSQ_${randomUUID()}`;
    const callbackToken = randomBytes(32).toString("hex");
    const callbackTokenHash = createHash("sha256")
      .update(callbackToken)
      .digest("hex");

    const reservation = await database.transaction(async (tx) => {
      const [attempt] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.schoolId, schoolId),
            eq(mpesaStkRequests.receiptNumber, transactionId),
          ),
        )
        .limit(1)
        .for("update");
      if (!attempt) {
        throw new NotFoundError("M-Pesa transaction not found.");
      }
      if (!["COMPLETED", "RECONCILIATION_REQUIRED"].includes(attempt.status)) {
        throw new ConflictError(
          "Transaction status can only be queried for a completed M-Pesa payment.",
        );
      }

      const previousQueryIsRecent =
        attempt.transactionStatusQueryAt instanceof Date &&
        now.getTime() - attempt.transactionStatusQueryAt.getTime() <
          transactionStatusQueryIntervalMs;
      if (previousQueryIsRecent) return { attempt, created: false };

      const [updated] = await tx
        .update(mpesaStkRequests)
        .set({
          transactionStatusOccasion: occasion,
          transactionStatusCallbackTokenHash: callbackTokenHash,
          transactionStatusQueryStatus: "INITIATING",
          transactionStatusQueryAt: now,
          transactionStatusCallbackAt: null,
          transactionStatusResultCode: null,
          transactionStatusDescription: null,
          transactionStatus: null,
          updatedAt: now,
        })
        .where(
          and(
            eq(mpesaStkRequests.id, attempt.id),
            eq(mpesaStkRequests.schoolId, schoolId),
          ),
        )
        .returning();
      return { attempt: updated, created: true };
    });

    if (!reservation.created) {
      return {
        created: false,
        data: transactionStatusResponseFor(reservation.attempt),
      };
    }

    let outcomeUnknown = false;
    try {
      await client.requestTransactionStatus({
        transactionId,
        occasion,
        schoolId,
        callbackToken,
        securityCredential,
      });
    } catch (error) {
      if (error instanceof DarajaTransportError) {
        outcomeUnknown = true;
        logger?.warn(
          { traceId, correlationId: reservation.attempt.id, occasion },
          "M-Pesa transaction status query outcome is unknown; awaiting callback",
        );
      } else {
        if (!(error instanceof ServiceUnavailableError)) throw error;
        await database
          .update(mpesaStkRequests)
          .set({
            transactionStatusQueryStatus: "FAILED",
            transactionStatusDescription: error.message.slice(0, 512),
            updatedAt: now,
          })
          .where(
            and(
              eq(mpesaStkRequests.id, reservation.attempt.id),
              eq(mpesaStkRequests.schoolId, schoolId),
              eq(mpesaStkRequests.transactionStatusOccasion, occasion),
              eq(mpesaStkRequests.transactionStatusQueryStatus, "INITIATING"),
            ),
          );
        throw error;
      }
    }

    const attempt = await database.transaction(async (tx) => {
      const [current] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.id, reservation.attempt.id),
            eq(mpesaStkRequests.schoolId, schoolId),
          ),
        )
        .limit(1)
        .for("update");
      if (!current) throw new NotFoundError("M-Pesa transaction not found.");
      if (
        !outcomeUnknown &&
        current.transactionStatusOccasion === occasion &&
        current.transactionStatusQueryStatus === "INITIATING"
      ) {
        const [updated] = await tx
          .update(mpesaStkRequests)
          .set({
            transactionStatusQueryStatus: "PENDING",
            updatedAt: now,
          })
          .where(
            and(
              eq(mpesaStkRequests.id, current.id),
              eq(mpesaStkRequests.schoolId, schoolId),
            ),
          )
          .returning();
        return updated;
      }
      return current;
    });
    logger?.info(
      {
        traceId,
        correlationId: attempt.id,
        occasion,
        status: attempt.transactionStatusQueryStatus,
      },
      "M-Pesa transaction status query submitted",
    );
    return {
      created: true,
      data: transactionStatusResponseFor(attempt),
    };
  }

  static async processTransactionStatusCallback(
    schoolId,
    occasion,
    callbackToken,
    callback,
    now = new Date(),
  ) {
    return getDatabase().transaction(async (tx) => {
      const [attempt] = await tx
        .select()
        .from(mpesaStkRequests)
        .where(
          and(
            eq(mpesaStkRequests.schoolId, schoolId),
            eq(mpesaStkRequests.transactionStatusOccasion, occasion),
          ),
        )
        .limit(1)
        .for("update");
      if (
        !attempt ||
        !matchesTokenHash(
          attempt.transactionStatusCallbackTokenHash,
          callbackToken,
        )
      ) {
        throw new UnauthorizedError(
          "M-Pesa transaction status callback authentication failed.",
        );
      }
      if (callback.Occasion !== undefined && callback.Occasion !== occasion) {
        throw new ConflictError(
          "M-Pesa transaction status callback occasion does not match the request.",
        );
      }
      if (
        callback.TransactionID &&
        callback.TransactionID !== attempt.receiptNumber
      ) {
        throw new ConflictError(
          "M-Pesa transaction status callback receipt does not match the request.",
        );
      }
      if (attempt.transactionStatusCallbackAt) {
        return {
          duplicate: true,
          data: transactionStatusResponseFor(attempt),
        };
      }

      const [updated] = await tx
        .update(mpesaStkRequests)
        .set({
          transactionStatusQueryStatus:
            callback.ResultCode === 0 ? "COMPLETED" : "FAILED",
          transactionStatusCallbackAt: now,
          transactionStatusResultCode: callback.ResultCode,
          transactionStatusDescription: callback.ResultDesc.slice(0, 512),
          transactionStatus:
            callback.TransactionStatus === null ||
            callback.TransactionStatus === undefined
              ? null
              : String(callback.TransactionStatus).slice(0, 64),
          updatedAt: now,
        })
        .where(
          and(
            eq(mpesaStkRequests.id, attempt.id),
            eq(mpesaStkRequests.schoolId, schoolId),
            eq(mpesaStkRequests.transactionStatusOccasion, occasion),
          ),
        )
        .returning();

      return {
        duplicate: false,
        data: transactionStatusResponseFor(updated),
      };
    });
  }

  static async getActiveStkRequest(schoolId, invoiceId, actor) {
    assertFeesAccess(actor);
    const [attempt] = await getDatabase()
      .select()
      .from(mpesaStkRequests)
      .where(
        and(
          eq(mpesaStkRequests.schoolId, schoolId),
          eq(mpesaStkRequests.invoiceId, invoiceId),
          inArray(mpesaStkRequests.status, activeRequestStatuses),
        ),
      )
      .orderBy(desc(mpesaStkRequests.createdAt))
      .limit(1);
    return attempt ? responseFor(attempt) : null;
  }
}
