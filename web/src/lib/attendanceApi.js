import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import {
  devMockAttendanceApi,
  devMockAttendanceV2Api,
} from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

async function requestAttendance(path, { method = "GET", schoolId, body, signal, mockFallback } = {}) {
  if (isDevMockSessionActive() && mockFallback) {
    return mockFallback();
  }

  let response;
  try {
    response = await fetchWithSessionRefresh(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(schoolId ? { "x-school-id": schoolId } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (isDevMockEnabled() && mockFallback) {
      return mockFallback();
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
    if (isDevMockEnabled() && response.status >= 500 && mockFallback) {
      return mockFallback();
    }
    throw new Error(
      result?.error?.message ||
        `Attendance request failed with status ${response.status}.`,
    );
  }

  return result?.data;
}

export async function getRecentAttendanceSummary({
  schoolId,
  branchId,
  date,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    const v2Summary = devMockAttendanceV2Api.getRecentSummary({ branchId, date });
    return v2Summary.totals.totalMarked > 0
      ? v2Summary
      : devMockAttendanceApi.getRecentSummary({ branchId, date });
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

export function getAttendanceMeta({ schoolId, actor } = {}) {
  return requestAttendance("/attendance/meta", {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.meta({ actor }),
  });
}

export function listAttendanceSessions({ schoolId, date, streamId, type, status } = {}) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (streamId) params.set("streamId", streamId);
  if (type) params.set("type", type);
  if (status) params.set("status", status);
  const query = params.toString();
  return requestAttendance(`/attendance/sessions${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockAttendanceV2Api.listSessions({ date, streamId, type, status }),
  });
}

export function openAttendanceSession(payload, { schoolId, actor } = {}) {
  return requestAttendance("/attendance/sessions/open", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.openSession(payload, { actor }),
  });
}

export function getAttendanceSession(sessionId, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/sessions/${sessionId}`, {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.getSession(sessionId, { actor }),
  });
}

export function saveAttendanceRecords(sessionId, payload, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/sessions/${sessionId}/records`, {
    method: "PUT",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.upsertSessionRecords(sessionId, payload, { actor }),
  });
}

export function submitAttendanceSession(sessionId, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/sessions/${sessionId}/submit`, {
    method: "POST",
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.submitSession(sessionId, { actor }),
  });
}

export function lockAttendanceSession(sessionId, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/sessions/${sessionId}/lock`, {
    method: "POST",
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.lockSession(sessionId, { actor }),
  });
}

export function requestAttendanceCorrection(recordId, payload, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/records/${recordId}/corrections`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.requestCorrection(recordId, payload, { actor }),
  });
}

export function listAttendanceCorrections({ schoolId, status } = {}) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return requestAttendance(`/attendance/corrections${query}`, {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.listCorrections({ status }),
  });
}

export function reviewAttendanceCorrection(correctionId, payload, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/corrections/${correctionId}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.reviewCorrection(correctionId, payload, { actor }),
  });
}

export function listAbsenceReasons({ schoolId, includeInactive = false } = {}) {
  const query = includeInactive ? "?includeInactive=true" : "";
  return requestAttendance(`/attendance/absence-reasons${query}`, {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.listReasons({ includeInactive }),
  });
}

export function createAbsenceReason(payload, { schoolId } = {}) {
  return requestAttendance("/attendance/absence-reasons", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.createReason(payload),
  });
}

export function updateAbsenceReason(reasonId, payload, { schoolId } = {}) {
  return requestAttendance(`/attendance/absence-reasons/${reasonId}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.updateReason(reasonId, payload),
  });
}

export function listAbsenceRequests({ schoolId, status, studentId } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (studentId) params.set("studentId", studentId);
  const query = params.toString();
  return requestAttendance(`/attendance/absence-requests${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockAttendanceV2Api.listAbsenceRequests({ status, studentId }),
  });
}

export function createAbsenceRequest(payload, { schoolId, actor } = {}) {
  return requestAttendance("/attendance/absence-requests", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.createAbsenceRequest(payload, { actor }),
  });
}

export function reviewAbsenceRequest(requestId, payload, { schoolId, actor } = {}) {
  return requestAttendance(`/attendance/absence-requests/${requestId}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.reviewAbsenceRequest(requestId, payload, { actor }),
  });
}

export function getAttendancePolicy({ schoolId } = {}) {
  return requestAttendance("/attendance/policy", {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.getPolicy(),
  });
}

export function updateAttendancePolicy(payload, { schoolId } = {}) {
  return requestAttendance("/attendance/policy", {
    method: "PUT",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.updatePolicy(payload),
  });
}

export function listSchoolClosures({ schoolId } = {}) {
  return requestAttendance("/attendance/closures", {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.listClosures(),
  });
}

export function createSchoolClosure(payload, { schoolId } = {}) {
  return requestAttendance("/attendance/closures", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.createClosure(payload),
  });
}

export function deleteSchoolClosure(closureId, { schoolId } = {}) {
  return requestAttendance(`/attendance/closures/${closureId}`, {
    method: "DELETE",
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.deleteClosure(closureId),
  });
}

export function getDailyStaffAttendance({ schoolId, date } = {}) {
  const query = date ? `?date=${encodeURIComponent(date)}` : "";
  return requestAttendance(`/attendance/staff${query}`, {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.getStaffAttendance({ date }),
  });
}

export function saveStaffAttendance(payload, { schoolId } = {}) {
  return requestAttendance("/attendance/staff", {
    method: "PUT",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.upsertStaffAttendance(payload),
  });
}

export function listAttendanceAlerts({ schoolId, status } = {}) {
  const query = status ? `?status=${encodeURIComponent(status)}` : "";
  return requestAttendance(`/attendance/alerts${query}`, {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.listAlerts({ status }),
  });
}

export function runAttendanceFollowUpAlerts(payload = {}, { schoolId } = {}) {
  return requestAttendance("/attendance/alerts/run", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockAttendanceV2Api.runFollowUpAlerts(payload),
  });
}

export function updateAttendanceAlertStatus(alertId, payload, { schoolId } = {}) {
  return requestAttendance(`/attendance/alerts/${alertId}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.updateAlertStatus(alertId, payload),
  });
}

export function getStudentAttendanceHistory(studentId, { schoolId, termId, fromDate, toDate } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const query = params.toString();
  return requestAttendance(`/attendance/students/${studentId}${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockAttendanceV2Api.getStudentHistory(studentId, { termId, fromDate, toDate }),
  });
}

export function getStudentOwnAttendance({ schoolId, termId, fromDate, toDate } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const query = params.toString();
  return requestAttendance(`/attendance/my-attendance${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockAttendanceV2Api.getStudentHistory("dev-stu-1", { termId, fromDate, toDate }),
  });
}

export function getAttendanceReports({ schoolId, termId, streamId, fromDate, toDate } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (streamId) params.set("streamId", streamId);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const query = params.toString();
  return requestAttendance(`/reports/attendance${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockAttendanceV2Api.getReports({ termId, streamId, fromDate, toDate }),
  });
}

export function getParentAttendanceOverview({ schoolId, actor } = {}) {
  return requestAttendance("/parent/attendance/overview", {
    schoolId,
    mockFallback: () => devMockAttendanceV2Api.getParentOverview({ actor }),
  });
}

export function getParentChildAttendance(studentId, { schoolId, termId, fromDate, toDate } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const query = params.toString();
  return requestAttendance(
    `/parent/children/${studentId}/attendance${query ? `?${query}` : ""}`,
    {
      schoolId,
      mockFallback: () =>
        devMockAttendanceV2Api.getStudentHistory(studentId, { termId, fromDate, toDate }),
    },
  );
}

export function listParentChildAbsenceRequests(studentId, { schoolId } = {}) {
  return requestAttendance(`/parent/children/${studentId}/absence-requests`, {
    schoolId,
    mockFallback: () =>
      devMockAttendanceV2Api.listAbsenceRequests({ studentId }),
  });
}

export function createParentChildAbsenceRequest(studentId, payload, { schoolId, actor } = {}) {
  return requestAttendance(`/parent/children/${studentId}/absence-requests`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockAttendanceV2Api.createAbsenceRequest(
        { ...payload, studentId },
        { actor },
      ),
  });
}

export function buildAttendanceReportCsvUrl({ termId, streamId, fromDate, toDate } = {}) {
  const params = new URLSearchParams({ format: "csv" });
  if (termId) params.set("termId", termId);
  if (streamId) params.set("streamId", streamId);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  return `${apiBaseUrl}/reports/attendance?${params.toString()}`;
}
