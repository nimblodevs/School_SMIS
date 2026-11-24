import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockFeesApi } from "../dev/devMockData.js";
import { isDevMockSessionActive } from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

async function request(
  path,
  { method = "GET", body, headers: requestHeaders, signal } = {},
) {
  let response;
  try {
    response = await fetchWithSessionRefresh(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body === undefined
          ? {}
          : {
              "Content-Type": "application/json",
            }),
        ...requestHeaders,
      },
      ...(body === undefined ? {} : { body: JSON.stringify(body) }),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new Error(
      "Cannot connect to the School SMIS API. Check that the API server is running.",
      { cause: error },
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const result = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    throw new Error(
      result?.error?.message ||
        `Fees request failed with status ${response.status}.`,
    );
  }

  return result;
}

export async function listFeeSummary({ signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) return devMockFeesApi.feeSummary();
  const result = await request("/fees/summary", { signal });
  return result.data;
}

export async function listFeeInvoices({
  page = 1,
  pageSize = 10,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockFeesApi.feeInvoices({ page, pageSize });
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  const result = await request(`/fees/invoices?${params}`, { signal });
  return result.data;
}

export async function listFeePayments({
  page = 1,
  pageSize = 10,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockFeesApi.feePayments({ page, pageSize });
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  const result = await request(`/fees/payments?${params}`, { signal });
  return result.data;
}

export async function createFeePayment({
  invoiceId,
  amount,
  method,
  reference,
  idempotencyKey,
  signal,
}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockFeesApi.createFeePayment({
      invoiceId,
      amount,
      method,
      reference,
      idempotencyKey,
    });
  }
  const result = await request("/fees/payments", {
    method: "POST",
    body: {
      invoiceId,
      amount,
      method,
      ...(reference ? { reference } : {}),
    },
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
    ...(signal ? { signal } : {}),
  });
  return result.data;
}

export async function initiateMpesaStkPush({
  invoiceId,
  amount,
  phoneNumber,
  idempotencyKey,
  signal,
}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockFeesApi.initiateMpesaStkPush({
      invoiceId,
      amount,
      phoneNumber,
      idempotencyKey,
    });
  }
  const result = await request("/fees/mpesa/stk-push", {
    method: "POST",
    body: { invoiceId, amount, phoneNumber },
    headers: {
      "Idempotency-Key": idempotencyKey,
    },
    ...(signal ? { signal } : {}),
  });
  return result.data;
}

export async function getMpesaStkStatus({ requestId, signal }) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockFeesApi.getMpesaStkStatus({ requestId });
  }
  const result = await request(
    `/fees/mpesa/requests/${encodeURIComponent(requestId)}`,
    { signal },
  );
  return result.data;
}

export async function getActiveMpesaStkRequest({ invoiceId, signal }) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockFeesApi.getActiveMpesaStkRequest({ invoiceId });
  }
  const result = await request(
    `/fees/mpesa/invoices/${encodeURIComponent(invoiceId)}/active-request`,
    { signal },
  );
  return result.data;
}
