import { describe, expect, it, vi } from "vitest";
import {
  DarajaClient,
  DarajaTransportError,
} from "../src/modules/fees/daraja.client.js";

function testConfiguration(overrides = {}) {
  return {
    MPESA_ENVIRONMENT: "sandbox",
    MPESA_CONSUMER_KEY: "test-consumer-key",
    MPESA_CONSUMER_SECRET: "test-consumer-secret",
    MPESA_SHORTCODE: "174379",
    MPESA_PASSKEY: "test-passkey",
    MPESA_CALLBACK_URL: "https://school.example/api/v1/fees/mpesa/callback",
    MPESA_TRANSACTION_TYPE: "CustomerPayBillOnline",
    ...overrides,
  };
}

function jsonResponse(body, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  };
}

describe("Daraja client", () => {
  it("sends a correctly formed sandbox STK request and callback URL", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: "test-token" }))
      .mockResolvedValueOnce(
        jsonResponse({
          ResponseCode: "0",
          MerchantRequestID: "merchant-1",
          CheckoutRequestID: "checkout-1",
          CustomerMessage: "Success. Request accepted for processing",
        }),
      );
    const client = new DarajaClient(
      testConfiguration({ MPESA_CONSUMER_KEY: "stk-test-key" }),
      fetch,
    );

    await expect(
      client.initiateStkPush({
        amount: "2500",
        phoneNumber: "254712345678",
        invoiceNumber: "INV-2027-0042",
        schoolId: "00000000-0000-4000-8000-000000000001",
        requestId: "00000000-0000-4000-8000-000000000002",
        callbackToken: "a".repeat(64),
      }),
    ).resolves.toMatchObject({
      merchantRequestId: "merchant-1",
      checkoutRequestId: "checkout-1",
    });

    const [url, options] = fetch.mock.calls[1];
    const body = JSON.parse(options.body);
    expect(url).toBe(
      "https://sandbox.safaricom.co.ke/mpesa/stkpush/v1/processrequest",
    );
    expect(body).toMatchObject({
      BusinessShortCode: 174379,
      Amount: 2500,
      PartyA: 254712345678,
      PhoneNumber: 254712345678,
      AccountReference: "INV20270042",
      TransactionType: "CustomerPayBillOnline",
      CallBackURL:
        "https://school.example/api/v1/fees/mpesa/callback/00000000-0000-4000-8000-000000000001/00000000-0000-4000-8000-000000000002/" +
        "a".repeat(64),
    });
    expect(body.Password).toBe(
      Buffer.from(
        `174379${testConfiguration().MPESA_PASSKEY}${body.Timestamp}`,
      ).toString("base64"),
    );
  });

  it("treats a server error during STK submission as an unknown outcome", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: "test-token" }))
      .mockResolvedValueOnce(jsonResponse({ message: "Upstream error" }, 503));
    const client = new DarajaClient(
      testConfiguration({ MPESA_CONSUMER_KEY: "uncertain-test-key" }),
      fetch,
    );

    await expect(
      client.initiateStkPush({
        amount: "100",
        phoneNumber: "254712345678",
        invoiceNumber: "INV-1",
        schoolId: "00000000-0000-4000-8000-000000000001",
        requestId: "00000000-0000-4000-8000-000000000002",
        callbackToken: "b".repeat(64),
      }),
    ).rejects.toBeInstanceOf(DarajaTransportError);
  });

  it("requires a public HTTPS callback URL", () => {
    const client = new DarajaClient(
      testConfiguration({ MPESA_CALLBACK_URL: "http://localhost/callback" }),
      vi.fn(),
    );
    expect(() => client.assertConfigured()).toThrow(
      "must be a public HTTPS URL",
    );
  });

  it("sends a tenant-tokenized TransactionStatusQuery with a security credential", async () => {
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(jsonResponse({ access_token: "test-token" }))
      .mockResolvedValueOnce(
        jsonResponse({
          ResponseCode: "0",
          ResponseDescription: "Accept the service request successfully.",
          ConversationID: "conversation-1",
          OriginatorConversationID: "originator-1",
        }),
      );
    const configuration = testConfiguration({
      MPESA_INITIATOR_NAME: "test-initiator",
      MPESA_INITIATOR_PASSWORD: "test-password",
      MPESA_TRANSACTION_STATUS_RESULT_URL:
        "https://school.example/api/v1/fees/mpesa/transaction-status/callback",
      MPESA_TRANSACTION_STATUS_TIMEOUT_URL:
        "https://school.example/api/v1/fees/mpesa/transaction-status/callback",
    });
    const client = new DarajaClient(configuration, fetch, () => "encrypted");

    await expect(
      client.requestTransactionStatus({
        transactionId: "QAB123XYZ",
        occasion: "TSQ_00000000-0000-4000-8000-000000000001",
        schoolId: "00000000-0000-4000-8000-000000000002",
        callbackToken: "c".repeat(64),
      }),
    ).resolves.toMatchObject({
      conversationId: "conversation-1",
      originatorConversationId: "originator-1",
    });

    const [url, options] = fetch.mock.calls[1];
    expect(url).toBe(
      "https://sandbox.safaricom.co.ke/mpesa/transactionstatus/v1/query",
    );
    expect(JSON.parse(options.body)).toMatchObject({
      Initiator: "test-initiator",
      SecurityCredential: "encrypted",
      CommandID: "TransactionStatusQuery",
      TransactionID: "QAB123XYZ",
      Occasion: "TSQ_00000000-0000-4000-8000-000000000001",
      ResultURL:
        "https://school.example/api/v1/fees/mpesa/transaction-status/callback/00000000-0000-4000-8000-000000000002/TSQ_00000000-0000-4000-8000-000000000001/" +
        "c".repeat(64),
      QueueTimeOutURL:
        "https://school.example/api/v1/fees/mpesa/transaction-status/callback/00000000-0000-4000-8000-000000000002/TSQ_00000000-0000-4000-8000-000000000001/" +
        "c".repeat(64),
    });
  });
});
