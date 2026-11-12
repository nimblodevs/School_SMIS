import { describe, expect, it } from "vitest";
import {
  createFeePaymentSchema,
  initiateMpesaStkSchema,
  mpesaCallbackSchema,
  mpesaTransactionStatusCallbackSchema,
  mpesaTransactionStatusRequestSchema,
  paymentIdempotencyKeySchema,
} from "../src/modules/fees/fees.validation.js";

const invoiceId = "c6e0288a-1395-5bd4-9dfd-d7c24508f550";

describe("fees payment validation", () => {
  it("accepts supported methods and decimal amounts", () => {
    expect(
      createFeePaymentSchema.safeParse({
        invoiceId,
        amount: "1500.25",
        method: "CASH",
      }).success,
    ).toBe(true);
    expect(
      createFeePaymentSchema.safeParse({
        invoiceId,
        amount: "1500",
        method: "MPESA",
        reference: "QAB123XYZ",
      }).success,
    ).toBe(true);
    expect(
      createFeePaymentSchema.safeParse({
        invoiceId,
        amount: "1500.00",
        method: "BANK_TRANSFER",
        reference: "BANK-REF-2026",
      }).success,
    ).toBe(true);
  });

  it("requires references for electronic payments and rejects invalid amounts", () => {
    expect(
      createFeePaymentSchema.safeParse({
        invoiceId,
        amount: "100",
        method: "MPESA",
      }).success,
    ).toBe(false);
    for (const amount of ["0", "0.00", "1.001", "1e2", "10000000000.00"]) {
      expect(
        createFeePaymentSchema.safeParse({
          invoiceId,
          amount,
          method: "CASH",
        }).success,
      ).toBe(false);
    }
  });

  it("requires a sufficiently long printable idempotency key", () => {
    expect(
      paymentIdempotencyKeySchema.safeParse("request-123456789").success,
    ).toBe(true);
    expect(paymentIdempotencyKeySchema.safeParse("short").success).toBe(false);
    expect(
      paymentIdempotencyKeySchema.safeParse("invalid key with spaces").success,
    ).toBe(false);
  });

  it("normalizes Kenyan phone numbers and accepts whole-KES STK requests", () => {
    expect(
      initiateMpesaStkSchema.parse({
        invoiceId,
        amount: "2500",
        phoneNumber: "+254712345678",
      }),
    ).toEqual({
      invoiceId,
      amount: "2500",
      phoneNumber: "254712345678",
    });
    expect(
      initiateMpesaStkSchema.safeParse({
        invoiceId,
        amount: "2500.50",
        phoneNumber: "0712345678",
      }).success,
    ).toBe(false);
    expect(
      initiateMpesaStkSchema.safeParse({
        invoiceId,
        amount: "2500",
        phoneNumber: "0201234567",
      }).success,
    ).toBe(false);
  });

  it("validates the Daraja callback payload shape", () => {
    expect(
      mpesaCallbackSchema.safeParse({
        Body: {
          stkCallback: {
            MerchantRequestID: "merchant-request",
            CheckoutRequestID: "checkout-request",
            ResultCode: 0,
            ResultDesc: "The service request is processed successfully.",
            CallbackMetadata: {
              Item: [
                { Name: "Amount", Value: 2500 },
                { Name: "MpesaReceiptNumber", Value: "QAB123XYZ" },
                { Name: "TransactionDate" },
                { Name: "Balance", Value: null },
                { Name: "PhoneNumber", Value: 254712345678 },
              ],
            },
          },
        },
      }).success,
    ).toBe(true);
    expect(mpesaCallbackSchema.safeParse({ Body: {} }).success).toBe(false);
  });

  it("validates transaction status requests and callback results", () => {
    expect(
      mpesaTransactionStatusRequestSchema.safeParse({
        transactionID: "QAB123XYZ",
      }).success,
    ).toBe(true);
    expect(
      mpesaTransactionStatusRequestSchema.safeParse({
        transactionID: "receipt with spaces",
      }).success,
    ).toBe(false);
    expect(
      mpesaTransactionStatusCallbackSchema.safeParse({
        Result: {
          ResultCode: 0,
          ResultDesc: "Request processed",
          Occasion: "TSQ_00000000-0000-4000-8000-000000000001",
          TransactionID: "QAB123XYZ",
          TransactionStatus: "Completed",
          ProviderExtension: "ignored",
        },
      }).success,
    ).toBe(true);
  });
});
