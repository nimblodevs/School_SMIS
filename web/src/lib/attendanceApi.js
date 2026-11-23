import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockAttendanceApi } from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

export async function getRecentAttendanceSummary({
  schoolId,
  branchId,
  date,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockAttendanceApi.getRecentSummary({ branchId, date });
  }

  const params = new URLSearchParams();
  if (branchId && branchId !== "all") params.set("branchId", branchId);
  if (date) params.set("date", date);
  const query = params.toString();
  const url = query
    ? `${apiBaseUrl}/attendance/recent?${query}`
    : `${apiBaseUrl}/attendance/recent`;

  let response;
  try {
    response = await fetchWithSessionRefresh(url, {
      credentials: "include",
      headers: schoolId ? { "x-school-id": schoolId } : {},
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (isDevMockEnabled()) {
      return devMockAttendanceApi.getRecentSummary({ branchId, date });
    }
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
    if (isDevMockEnabled()) {
      return devMockAttendanceApi.getRecentSummary({ branchId, date });
    }
    throw new Error(
      result?.error?.message ||
        `Attendance request failed with status ${response.status}.`,
    );
  }
  if (
    isDevMockEnabled() &&
    Number(result?.data?.totals?.totalMarked ?? 0) === 0
  ) {
    return devMockAttendanceApi.getRecentSummary({ branchId, date });
  }
  return result?.data;
}
