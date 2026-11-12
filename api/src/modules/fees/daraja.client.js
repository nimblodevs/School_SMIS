import { createHash } from "node:crypto";
import { env } from "../../config/env.js";
import { ServiceUnavailableError } from "../../shared/errors/AppError.js";
import { getSecurityCredential } from "../../shared/generateSecurityCredential.js";

const accessTokens = new Map();
const requestTimeoutMs = 15_000;

export class DarajaTransportError extends Error {
  constructor(message, options = {}) {
    super(message, options.cause ? { cause: options.cause } : undefined);
    this.name = "DarajaTransportError";
  }
}

function getTimestamp(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const values = Object.fromEntries(
    parts
      .filter(({ type }) => type !== "literal")
      .map(({ type, value }) => [type, value]),
  );
  return `${values.year}${values.month}${values.day}${values.hour}${values.minute}${values.second}`;
}

function getDarajaBaseUrl(environment) {
  return environment === "production"
    ? "https://api.safaricom.co.ke"
    : "https://sandbox.safaricom.co.ke";
}

export class DarajaClient {
  constructor(
    configuration = env,
    fetchImplementation = globalThis.fetch,
    securityCredentialProvider = getSecurityCredential,
  ) {
    this.configuration = configuration;
    this.fetch = fetchImplementation;
    this.securityCredentialProvider = securityCredentialProvider;
  }

  assertOAuthConfigured() {
    const {
      MPESA_CONSUMER_KEY: consumerKey,
      MPESA_CONSUMER_SECRET: consumerSecret,
    } = this.configuration;
    if (!consumerKey || !consumerSecret) {
      throw new ServiceUnavailableError(
        "M-Pesa is not configured. Set the Daraja consumer key and secret.",
      );
    }
  }

  validateCallbackUrl(callbackUrl, label) {
    let parsedCallbackUrl;
    try {
      parsedCallbackUrl = new URL(callbackUrl);
    } catch (error) {
      throw new ServiceUnavailableError(`M-Pesa ${label} URL is invalid.`, {
        cause: error,
      });
    }
    if (
      parsedCallbackUrl.protocol !== "https:" ||
      parsedCallbackUrl.username ||
      parsedCallbackUrl.password ||
      parsedCallbackUrl.search ||
      parsedCallbackUrl.hash
    ) {
      throw new ServiceUnavailableError(
        `M-Pesa ${label} URL must be a public HTTPS URL without credentials, query parameters, or a fragment.`,
      );
    }
  }

  assertConfigured() {
    const {
      MPESA_SHORTCODE: shortcode,
      MPESA_PASSKEY: passkey,
      MPESA_CALLBACK_URL: callbackUrl,
    } = this.configuration;
    this.assertOAuthConfigured();
    if (!shortcode || !passkey || !callbackUrl) {
      throw new ServiceUnavailableError(
        "M-Pesa STK Push is not configured. Set the shortcode, passkey, and public callback URL.",
      );
    }
    this.validateCallbackUrl(callbackUrl, "callback");
  }

  assertTransactionStatusConfigured({ checkCertificate = true } = {}) {
    const {
      MPESA_SHORTCODE: shortcode,
      MPESA_INITIATOR_NAME: initiatorName,
      MPESA_INITIATOR_PASSWORD: initiatorPassword,
      MPESA_TRANSACTION_STATUS_RESULT_URL: resultUrl,
      MPESA_TRANSACTION_STATUS_TIMEOUT_URL: timeoutUrl,
    } = this.configuration;
    this.assertOAuthConfigured();
    if (
      !shortcode ||
      !initiatorName ||
      !initiatorPassword ||
      !resultUrl ||
      !timeoutUrl
    ) {
      throw new ServiceUnavailableError(
        "M-Pesa transaction status queries are not configured. Set the shortcode, initiator credentials, certificate, and public result and timeout callback URLs.",
      );
    }
    this.validateCallbackUrl(resultUrl, "transaction status result callback");
    this.validateCallbackUrl(timeoutUrl, "transaction status timeout callback");
    return checkCertificate ? this.securityCredentialProvider() : undefined;
  }

  getCallbackUrl(schoolId, requestId, token) {
    this.assertConfigured();
    return `${this.configuration.MPESA_CALLBACK_URL.replace(/\/+$/, "")}/${schoolId}/${requestId}/${token}`;
  }

  async getAccessToken() {
    this.assertOAuthConfigured();
    const {
      MPESA_ENVIRONMENT: environment,
      MPESA_CONSUMER_KEY: consumerKey,
      MPESA_CONSUMER_SECRET: consumerSecret,
    } = this.configuration;
    const baseUrl = getDarajaBaseUrl(environment);
    const cacheKey = createHash("sha256")
      .update(`${environment}:${consumerKey}:${consumerSecret}`)
      .digest("hex");
    const cached = accessTokens.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) return cached.token;

    let response;
    try {
      response = await this.fetch(
        `${baseUrl}/oauth/v1/generate?grant_type=client_credentials`,
        {
          headers: {
            Authorization: `Basic ${Buffer.from(`${consumerKey}:${consumerSecret}`).toString("base64")}`,
          },
          signal: AbortSignal.timeout(requestTimeoutMs),
        },
      );
    } catch (error) {
      throw new ServiceUnavailableError(
        "Could not authenticate with the M-Pesa service.",
        { cause: error },
      );
    }
    if (!response.ok) {
      throw new ServiceUnavailableError(
        `M-Pesa authentication returned HTTP ${response.status}.`,
      );
    }

    let tokenResponse;
    try {
      tokenResponse = await response.json();
    } catch (error) {
      throw new ServiceUnavailableError(
        "M-Pesa authentication returned an invalid response.",
        { cause: error },
      );
    }
    if (
      !tokenResponse ||
      typeof tokenResponse !== "object" ||
      typeof tokenResponse.access_token !== "string" ||
      !tokenResponse.access_token
    ) {
      throw new ServiceUnavailableError(
        "M-Pesa authentication did not return an access token.",
      );
    }
    const expiresInSeconds = Number(tokenResponse.expires_in) || 3600;
    accessTokens.set(cacheKey, {
      token: tokenResponse.access_token,
      expiresAt: Date.now() + Math.max(1, expiresInSeconds - 60) * 1000,
    });
    return tokenResponse.access_token;
  }

  async postJson(path, body, { uncertainOutcome = false } = {}) {
    const token = await this.getAccessToken();
    const baseUrl = getDarajaBaseUrl(this.configuration.MPESA_ENVIRONMENT);
    let response;
    try {
      response = await this.fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(requestTimeoutMs),
      });
    } catch (error) {
      if (uncertainOutcome) {
        throw new DarajaTransportError(
          "The M-Pesa request outcome is not yet known.",
          { cause: error },
        );
      }
      throw new ServiceUnavailableError(
        "Could not check the M-Pesa request status.",
        { cause: error },
      );
    }
    if (!response.ok) {
      if (uncertainOutcome && response.status >= 500) {
        throw new DarajaTransportError(
          "The M-Pesa request outcome is not yet known.",
        );
      }
      throw new ServiceUnavailableError(
        `M-Pesa returned HTTP ${response.status}.`,
      );
    }
    try {
      const body = await response.json();
      if (!body || typeof body !== "object") {
        throw new TypeError("M-Pesa returned a non-object response.");
      }
      return body;
    } catch (error) {
      if (uncertainOutcome) {
        throw new DarajaTransportError(
          "The M-Pesa request outcome is not yet known.",
          { cause: error },
        );
      }
      throw new ServiceUnavailableError(
        "M-Pesa returned an invalid response.",
        { cause: error },
      );
    }
  }

  async initiateStkPush({
    amount,
    phoneNumber,
    invoiceNumber,
    schoolId,
    requestId,
    callbackToken,
  }) {
    const timestamp = getTimestamp();
    const shortcode = this.configuration.MPESA_SHORTCODE;
    const password = Buffer.from(
      `${shortcode}${this.configuration.MPESA_PASSKEY}${timestamp}`,
    ).toString("base64");
    const accountReference =
      invoiceNumber.replace(/[^a-z\d]/gi, "").slice(0, 12) ||
      requestId.replaceAll("-", "").slice(0, 12);
    const response = await this.postJson(
      "/mpesa/stkpush/v1/processrequest",
      {
        BusinessShortCode: Number(shortcode),
        Password: password,
        Timestamp: timestamp,
        TransactionType:
          this.configuration.MPESA_TRANSACTION_TYPE || "CustomerPayBillOnline",
        Amount: Number(amount),
        PartyA: Number(phoneNumber),
        PartyB: Number(shortcode),
        PhoneNumber: Number(phoneNumber),
        CallBackURL: this.getCallbackUrl(schoolId, requestId, callbackToken),
        AccountReference: accountReference,
        TransactionDesc: "School fee",
      },
      { uncertainOutcome: true },
    );

    if (!response || typeof response !== "object") {
      throw new DarajaTransportError(
        "M-Pesa accepted the request without returning tracking details.",
      );
    }
    if (response.ResponseCode === undefined || response.ResponseCode === null) {
      throw new DarajaTransportError(
        "M-Pesa did not confirm whether the STK request was accepted.",
      );
    }
    if (String(response.ResponseCode) !== "0") {
      throw new ServiceUnavailableError(
        response.ResponseDescription ||
          "M-Pesa did not accept the STK Push request.",
      );
    }
    if (
      typeof response.MerchantRequestID !== "string" ||
      typeof response.CheckoutRequestID !== "string"
    ) {
      throw new DarajaTransportError(
        "M-Pesa accepted the request without returning its tracking identifiers.",
      );
    }

    return {
      merchantRequestId: response.MerchantRequestID,
      checkoutRequestId: response.CheckoutRequestID,
      customerMessage: response.CustomerMessage,
    };
  }

  async queryStkStatus(checkoutRequestId) {
    const timestamp = getTimestamp();
    const shortcode = this.configuration.MPESA_SHORTCODE;
    const password = Buffer.from(
      `${shortcode}${this.configuration.MPESA_PASSKEY}${timestamp}`,
    ).toString("base64");
    const response = await this.postJson("/mpesa/stkpushquery/v1/query", {
      BusinessShortCode: Number(shortcode),
      Password: password,
      Timestamp: timestamp,
      CheckoutRequestID: checkoutRequestId,
    });

    if (!response || typeof response !== "object") {
      throw new ServiceUnavailableError(
        "M-Pesa returned an invalid STK Push status.",
      );
    }
    if (String(response.ResponseCode) !== "0") {
      throw new ServiceUnavailableError(
        response.ResponseDescription ||
          "M-Pesa could not confirm the STK Push status.",
      );
    }
    const resultCode =
      response.ResultCode === undefined || response.ResultCode === null
        ? null
        : Number(response.ResultCode);
    if (resultCode !== null && !Number.isInteger(resultCode)) {
      throw new ServiceUnavailableError(
        "M-Pesa returned an invalid STK Push status.",
      );
    }
    return {
      resultCode,
      resultDescription:
        response.ResultDesc || response.ResponseDescription || "",
    };
  }

  async requestTransactionStatus({
    transactionId,
    occasion,
    schoolId,
    callbackToken,
    securityCredential,
  }) {
    this.assertTransactionStatusConfigured({ checkCertificate: false });
    const credential = securityCredential ?? this.securityCredentialProvider();
    const response = await this.postJson(
      "/mpesa/transactionstatus/v1/query",
      {
        Initiator: this.configuration.MPESA_INITIATOR_NAME,
        SecurityCredential: credential,
        CommandID: "TransactionStatusQuery",
        TransactionID: transactionId,
        PartyA: this.configuration.MPESA_SHORTCODE,
        IdentifierType: "4",
        ResultURL: this.getTransactionStatusCallbackUrl(
          this.configuration.MPESA_TRANSACTION_STATUS_RESULT_URL,
          schoolId,
          occasion,
          callbackToken,
        ),
        QueueTimeOutURL: this.getTransactionStatusCallbackUrl(
          this.configuration.MPESA_TRANSACTION_STATUS_TIMEOUT_URL,
          schoolId,
          occasion,
          callbackToken,
        ),
        Remarks: "Check school fee transaction status",
        Occasion: occasion,
      },
      { uncertainOutcome: true },
    );

    if (response.ResponseCode === undefined || response.ResponseCode === null) {
      throw new DarajaTransportError(
        "M-Pesa did not confirm whether the transaction status query was accepted.",
      );
    }
    if (String(response.ResponseCode) !== "0") {
      throw new ServiceUnavailableError(
        response.ResponseDescription ||
          "M-Pesa did not accept the transaction status query.",
      );
    }
    if (
      typeof response.ConversationID !== "string" ||
      typeof response.OriginatorConversationID !== "string"
    ) {
      throw new DarajaTransportError(
        "M-Pesa accepted the status query without returning tracking identifiers.",
      );
    }
    return {
      conversationId: response.ConversationID,
      originatorConversationId: response.OriginatorConversationID,
      responseDescription: response.ResponseDescription || "",
    };
  }

  getTransactionStatusCallbackUrl(baseUrl, schoolId, occasion, token) {
    return `${baseUrl.replace(/\/+$/, "")}/${schoolId}/${occasion}/${token}`;
  }
}
