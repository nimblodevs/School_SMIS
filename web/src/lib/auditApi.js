import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockAuditApi } from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export async function listAuditLogs(filters, schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockAuditApi.listAuditLogs(filters);
  }

  const params = new URLSearchParams({
    page: String(filters.page || 1),
    pageSize: String(filters.pageSize || 50),
  });
  for (const key of ["action", "category", "search", "from", "to"]) {
    if (filters[key] && filters[key] !== "all") params.set(key, filters[key]);
  }

  let response;
  try {
    response = await fetchWithSessionRefresh(
      `${apiBaseUrl}/audit-logs?${params}`,
      {
        credentials: "include",
        headers: schoolId ? { "x-school-id": schoolId } : {},
        ...(signal ? { signal } : {}),
      },
    );
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (isDevMockEnabled()) {
      return devMockAuditApi.listAuditLogs(filters);
    }
    throw new Error(
      "Cannot connect to the School SMIS API. Check that the API server is running.",
      { cause: error },
    );
  }

  const result = (response.headers.get("content-type") || "").includes(
    "application/json",
  )
    ? await response.json()
    : null;
  if (!response.ok) {
    if (isDevMockEnabled()) {
      return devMockAuditApi.listAuditLogs(filters);
    }
    throw new Error(
      result?.error?.message ||
        `Audit log request failed with status ${response.status}.`,
    );
  }
  if (
    isDevMockEnabled() &&
    (!filters?.category || filters.category === "all") &&
    !filters?.search &&
    Number(result?.data?.total ?? 0) === 0
  ) {
    return devMockAuditApi.listAuditLogs(filters);
  }
  return result;
}
