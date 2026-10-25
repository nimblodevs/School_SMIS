import { fetchWithSessionRefresh } from "./apiRequest.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export async function listAuditLogs(filters, schoolId, { signal } = {}) {
  const params = new URLSearchParams({
    page: String(filters.page || 1),
    pageSize: String(filters.pageSize || 50),
  });
  for (const key of ["action", "search", "from", "to"]) {
    if (filters[key]) params.set(key, filters[key]);
  }

  let response;
  try {
    response = await fetchWithSessionRefresh(
      `${apiBaseUrl}/v1/audit-logs?${params}`,
      {
        credentials: "include",
        headers: schoolId ? { "x-school-id": schoolId } : {},
        ...(signal ? { signal } : {}),
      },
    );
  } catch (error) {
    if (error?.name === "AbortError") throw error;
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
    throw new Error(
      result?.error?.message ||
        `Audit log request failed with status ${response.status}.`,
    );
  }
  return result;
}
