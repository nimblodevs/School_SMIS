import { beforeEach, describe, expect, it, vi } from "vitest";
import { createHash } from "node:crypto";

const mocks = vi.hoisted(() => ({
  getDatabase: vi.fn(),
  queryStkStatus: vi.fn(),
  assertTransactionStatusConfigured: vi.fn(() => "test-security-credential"),
  requestTransactionStatus: vi.fn(),
}));

vi.mock("../src/db/client.js", () => ({
  getDatabase: mocks.getDatabase,
}));

vi.mock("../src/modules/fees/daraja.client.js", () => ({
  DarajaClient: class {
    assertTransactionStatusConfigured() {
      return mocks.assertTransactionStatusConfigured();
    }

    queryStkStatus(checkoutRequestId) {
      return mocks.queryStkStatus(checkoutRequestId);
    }

    requestTransactionStatus(input) {
      return mocks.requestTransactionStatus(input);
    }
  },
  DarajaTransportError: class extends Error {},
}));

import { MpesaService } from "../src/modules/fees/mpesa.service.js";

function createAttempt(overrides = {}) {
  return {
    id: "00000000-0000-4000-8000-000000000001",
    schoolId: "00000000-0000-4000-8000-000000000002",
    status: "PENDING",
    checkoutRequestId: "checkout-1",
    createdAt: new Date("2026-11-13T00:00:00.000Z"),
    lastStatusCheckedAt: null,
    ...overrides,
  };
}

function createTransaction(attempt) {
  const selectQuery = {
    from: vi.fn(() => selectQuery),
    where: vi.fn(() => selectQuery),
    limit: vi.fn(() => selectQuery),
    for: vi.fn(async () => [attempt]),
  };
  let updateValues;
  const updateQuery = {
    set: vi.fn((values) => {
      updateValues = values;
      return updateQuery;
    }),
    where: vi.fn(() => {
      const applyUpdate = () => Object.assign(attempt, updateValues);
      return {
        then: (resolve, reject) =>
          Promise.resolve().then(applyUpdate).then(resolve, reject),
        returning: async () => [applyUpdate()],
      };
    }),
  };

  return {
    select: vi.fn(() => selectQuery),
    update: vi.fn(() => updateQuery),
  };
}

describe("M-Pesa status reads", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("returns the stored status without waiting for the Daraja query", async () => {
    const attempt = createAttempt();
    const transaction = createTransaction(attempt);
    const database = {
      transaction: vi.fn((callback) => callback(transaction)),
    };
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    let resolveProviderStatus;
    mocks.getDatabase.mockReturnValue(database);
    mocks.queryStkStatus.mockImplementation(
      () =>
        new Promise((resolve) => {
          resolveProviderStatus = resolve;
        }),
    );

    const status = await MpesaService.getStkStatus(
      attempt.schoolId,
      attempt.id,
      { role: "BURSAR" },
      {
        now: new Date("2026-11-13T00:00:30.000Z"),
        logger,
        traceId: "TRC-test",
      },
    );

    expect(status.status).toBe("PENDING");
    expect(mocks.queryStkStatus).toHaveBeenCalledWith("checkout-1");
    expect(database.transaction).toHaveBeenCalledTimes(1);

    resolveProviderStatus({ resultCode: 0, resultDescription: "Success" });
    await new Promise((resolve) => setImmediate(resolve));
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        traceId: "TRC-test",
        correlationId: attempt.id,
        resultCode: 0,
      }),
      "M-Pesa provider status check completed",
    );
  });

  it("persists a failed result after the background provider query completes", async () => {
    const attempt = createAttempt();
    const transaction = createTransaction(attempt);
    const database = {
      transaction: vi.fn((callback) => callback(transaction)),
    };
    const logger = {
      info: vi.fn(),
      warn: vi.fn(),
      error: vi.fn(),
    };
    mocks.getDatabase.mockReturnValue(database);
    mocks.queryStkStatus.mockResolvedValue({
      resultCode: 1032,
      resultDescription: "Request cancelled by the user.",
    });

    const status = await MpesaService.getStkStatus(
      attempt.schoolId,
      attempt.id,
      { role: "BURSAR" },
      {
        now: new Date("2026-11-13T00:00:30.000Z"),
        logger,
        traceId: "TRC-test",
      },
    );
    await new Promise((resolve) => setImmediate(resolve));

    expect(status.status).toBe("PENDING");
    expect(attempt.status).toBe("FAILED");
    expect(attempt.resultCode).toBe(1032);
    expect(database.transaction).toHaveBeenCalledTimes(2);
    expect(logger.info).toHaveBeenCalledWith(
      expect.objectContaining({
        correlationId: attempt.id,
        resultCode: 1032,
        status: "FAILED",
      }),
      "M-Pesa provider status check completed",
    );
  });
});

describe("M-Pesa transaction status queries", () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it("submits a tenant-scoped query for a confirmed receipt", async () => {
    const attempt = createAttempt({
      status: "COMPLETED",
      receiptNumber: "QAB123XYZ",
      paymentId: "payment-1",
    });
    const transaction = createTransaction(attempt);
    const database = {
      transaction: vi.fn((callback) => callback(transaction)),
    };
    mocks.getDatabase.mockReturnValue(database);
    mocks.requestTransactionStatus.mockResolvedValue({});

    const result = await MpesaService.requestTransactionStatus(
      attempt.schoolId,
      attempt.receiptNumber,
      { role: "BURSAR" },
      {
        now: new Date("2026-11-13T00:10:00.000Z"),
        logger: { info: vi.fn(), warn: vi.fn() },
        traceId: "TRC-status",
      },
    );

    expect(result).toMatchObject({
      created: true,
      data: {
        requestId: attempt.id,
        transactionID: "QAB123XYZ",
        queryStatus: "PENDING",
      },
    });
    expect(attempt.status).toBe("COMPLETED");
    expect(attempt.paymentId).toBe("payment-1");
    expect(attempt.transactionStatusCallbackTokenHash).toMatch(
      /^[a-f0-9]{64}$/,
    );
    expect(mocks.requestTransactionStatus).toHaveBeenCalledWith(
      expect.objectContaining({
        transactionId: "QAB123XYZ",
        schoolId: attempt.schoolId,
        occasion: expect.stringMatching(/^TSQ_[0-9a-f-]{36}$/i),
        callbackToken: expect.stringMatching(/^[a-f0-9]{64}$/),
        securityCredential: "test-security-credential",
      }),
    );
  });

  it("returns a recent query instead of submitting a duplicate", async () => {
    const attempt = createAttempt({
      status: "COMPLETED",
      receiptNumber: "QAB123XYZ",
      transactionStatusOccasion: "TSQ_00000000-0000-4000-8000-000000000003",
      transactionStatusQueryStatus: "PENDING",
      transactionStatusQueryAt: new Date("2026-11-13T00:10:00.000Z"),
    });
    const transaction = createTransaction(attempt);
    mocks.getDatabase.mockReturnValue({
      transaction: vi.fn((callback) => callback(transaction)),
    });

    const result = await MpesaService.requestTransactionStatus(
      attempt.schoolId,
      attempt.receiptNumber,
      { role: "BURSAR" },
      { now: new Date("2026-11-13T00:11:00.000Z") },
    );

    expect(result.created).toBe(false);
    expect(result.data.queryStatus).toBe("PENDING");
    expect(mocks.requestTransactionStatus).not.toHaveBeenCalled();
  });

  it("authenticates callbacks and never changes the payment state", async () => {
    const callbackToken = "a".repeat(64);
    const attempt = createAttempt({
      status: "COMPLETED",
      receiptNumber: "QAB123XYZ",
      paymentId: "payment-1",
      transactionStatusOccasion: "TSQ_00000000-0000-4000-8000-000000000003",
      transactionStatusCallbackTokenHash: createHash("sha256")
        .update(callbackToken)
        .digest("hex"),
    });
    const transaction = createTransaction(attempt);
    mocks.getDatabase.mockReturnValue({
      transaction: vi.fn((callback) => callback(transaction)),
    });

    const result = await MpesaService.processTransactionStatusCallback(
      attempt.schoolId,
      attempt.transactionStatusOccasion,
      callbackToken,
      {
        ResultCode: 0,
        ResultDesc: "Request processed",
        Occasion: attempt.transactionStatusOccasion,
        TransactionID: attempt.receiptNumber,
        TransactionStatus: "Completed",
      },
      new Date("2026-11-13T00:12:00.000Z"),
    );

    expect(result.duplicate).toBe(false);
    expect(result.data).toMatchObject({
      queryStatus: "COMPLETED",
      resultCode: 0,
      transactionStatus: "Completed",
    });
    expect(attempt.status).toBe("COMPLETED");
    expect(attempt.paymentId).toBe("payment-1");

    const duplicate = await MpesaService.processTransactionStatusCallback(
      attempt.schoolId,
      attempt.transactionStatusOccasion,
      callbackToken,
      {
        ResultCode: 0,
        ResultDesc: "Request processed",
        Occasion: attempt.transactionStatusOccasion,
        TransactionID: attempt.receiptNumber,
        TransactionStatus: "Completed",
      },
    );
    expect(duplicate.duplicate).toBe(true);
  });

  it("rejects callback tokens that do not match the query", async () => {
    const attempt = createAttempt({
      transactionStatusOccasion: "TSQ_00000000-0000-4000-8000-000000000003",
      transactionStatusCallbackTokenHash: createHash("sha256")
        .update("a".repeat(64))
        .digest("hex"),
    });
    const transaction = createTransaction(attempt);
    mocks.getDatabase.mockReturnValue({
      transaction: vi.fn((callback) => callback(transaction)),
    });

    await expect(
      MpesaService.processTransactionStatusCallback(
        attempt.schoolId,
        attempt.transactionStatusOccasion,
        "b".repeat(64),
        { ResultCode: 0, ResultDesc: "Accepted" },
      ),
    ).rejects.toThrow("callback authentication failed");
  });
});
