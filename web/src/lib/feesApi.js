import { fetchWithSessionRefresh } from "./apiRequest.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

async function request(path, { method = "GET", body, signal } = {}) {
  let response;
  try {
    response = await fetchWithSessionRefresh(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers:
        body === undefined
          ? undefined
          : {
              "Content-Type": "application/json",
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
  const result = contentType.includes("application/json") ? await response.json() : null;

  if (!response.ok) {
    throw new Error(
      result?.error?.message || `Fees request failed with status ${response.status}.`,
    );
  }

  return result;
}

export async function listFeeSummary({ signal } = {}) {
  const result = await request("/fees/summary", { signal });
  return result.data;
}

export async function listFeeInvoices({ page = 1, pageSize = 10, signal } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  const result = await request(`/fees/invoices?${params}`, { signal });
  return result.data;
}

export async function listFeePayments({ page = 1, pageSize = 10, signal } = {}) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  const result = await request(`/fees/payments?${params}`, { signal });
  return result.data;
}
