import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockTransitionsApi } from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

function scopeHeaders(schoolId, branchId) {
  const headers = {};
  if (schoolId) headers["x-school-id"] = schoolId;
  if (branchId && branchId !== "all") headers["x-branch-id"] = branchId;
  return headers;
}

async function request(
  path,
  { body, headers = {}, method = "GET", signal } = {},
) {
  let response;
  try {
    response = await fetchWithSessionRefresh(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
        ...headers,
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

  const result = (response.headers.get("content-type") || "").includes(
    "application/json",
  )
    ? await response.json()
    : null;
  if (!response.ok) {
    throw new Error(
      result?.error?.message ||
        `Student transitions request failed with status ${response.status}.`,
    );
  }
  return result?.data;
}

async function withFallback(mockCall, apiCall) {
  if (isDevMockSessionActive()) {
    return mockCall();
  }
  try {
    return await apiCall();
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return mockCall();
    }
    throw error;
  }
}

export function getTransitionsMetadata({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockTransitionsApi.getMetadata(),
    () =>
      request("/transitions/meta", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getTransitionTemplates({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockTransitionsApi.getDocumentTemplates(),
    () =>
      request("/transitions/templates", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function updateTransitionSettings({ schoolId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.updateSettings(body),
    () =>
      request("/transitions/settings", {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function syncExpiredSuspensions({ schoolId } = {}) {
  return withFallback(
    () => devMockTransitionsApi.syncExpiredSuspensions(),
    () =>
      request("/transitions/suspensions/sync", {
        method: "POST",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function listPromotionRules({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockTransitionsApi.listPromotionRules(),
    () =>
      request("/promotion-rules", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function upsertPromotionRule({ schoolId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.upsertPromotionRule(body),
    () =>
      request("/promotion-rules", {
        method: "PUT",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deletePromotionRule({ schoolId, ruleId }) {
  return withFallback(
    () => devMockTransitionsApi.deletePromotionRule(ruleId),
    () =>
      request(`/promotion-rules/${ruleId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function listPromotionRuns({ schoolId, status, page, pageSize } = {}, { signal } = {}) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockTransitionsApi.listPromotionRuns({ status, page, pageSize }),
    () =>
      request(`/promotion-runs${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createPromotionRun({ schoolId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.createPromotionRun(body),
    () =>
      request("/promotion-runs", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function getPromotionRun({ schoolId, runId, signal } = {}) {
  return withFallback(
    () => devMockTransitionsApi.getPromotionRun(runId),
    () =>
      request(`/promotion-runs/${runId}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function overridePromotionRunItem({ schoolId, runId, itemId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.overrideRunItem(runId, itemId, body),
    () =>
      request(`/promotion-runs/${runId}/items/${itemId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function allocatePromotionRunStreams({ schoolId, runId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.allocateRunStreams(runId, body),
    () =>
      request(`/promotion-runs/${runId}/streams`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function approvePromotionRun({ schoolId, runId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.approvePromotionRun(runId, body),
    () =>
      request(`/promotion-runs/${runId}/approve`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function executePromotionRun({ schoolId, runId }) {
  return withFallback(
    () => devMockTransitionsApi.executePromotionRun(runId),
    () =>
      request(`/promotion-runs/${runId}/execute`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function rollbackPromotionRun({ schoolId, runId, reason }) {
  return withFallback(
    () => devMockTransitionsApi.rollbackPromotionRun(runId, { reason }),
    () =>
      request(`/promotion-runs/${runId}/rollback`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body: { reason },
      }),
  );
}

export function getStudentStatusHistory({ schoolId, studentId, signal } = {}) {
  return withFallback(
    () => devMockTransitionsApi.getStudentStatusHistory(studentId),
    () =>
      request(`/students/${studentId}/status-history`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function suspendStudent({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.suspendStudent(studentId, body),
    () =>
      request(`/students/${studentId}/suspensions`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function reinstateStudent({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.reinstateStudent(studentId, body),
    () =>
      request(`/students/${studentId}/reinstate`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function withdrawStudent({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.withdrawStudent(studentId, body),
    () =>
      request(`/students/${studentId}/withdraw`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function expelStudent({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.expelStudent(studentId, body),
    () =>
      request(`/students/${studentId}/expel`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listTransfersOut({ schoolId, status, search, page, pageSize } = {}, { signal } = {}) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  if (search?.trim()) params.set("search", search.trim());
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockTransitionsApi.listTransfersOut({ status, search, page, pageSize }),
    () =>
      request(`/transfers-out${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function startTransferOut({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.startTransferOut(studentId, body),
    () =>
      request(`/students/${studentId}/transfer-out`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function approveTransferOut({ schoolId, studentId }) {
  return withFallback(
    () => devMockTransitionsApi.approveTransferOut(studentId),
    () =>
      request(`/students/${studentId}/transfer-out/approve`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function completeTransferOut({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.completeTransferOut(studentId, body),
    () =>
      request(`/students/${studentId}/transfer-out/complete`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listExitClearances({ schoolId, status, search, page, pageSize } = {}, { signal } = {}) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  if (search?.trim()) params.set("search", search.trim());
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockTransitionsApi.listExitClearances({ status, search, page, pageSize }),
    () =>
      request(`/exit-clearances${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function updateExitClearanceItem({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.updateExitClearanceItem(studentId, body),
    () =>
      request(`/students/${studentId}/exit-clearance`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function waiveExitClearance({ schoolId, studentId, reason }) {
  return withFallback(
    () => devMockTransitionsApi.waiveExitClearance(studentId, { reason }),
    () =>
      request(`/students/${studentId}/exit-clearance/waive`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body: { reason },
      }),
  );
}

export function listGraduations({ schoolId, academicYearId, search, page, pageSize } = {}, { signal } = {}) {
  const params = new URLSearchParams();
  if (academicYearId) params.set("academicYearId", academicYearId);
  if (search?.trim()) params.set("search", search.trim());
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockTransitionsApi.listGraduations({ academicYearId, search, page, pageSize }),
    () =>
      request(`/graduations${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function graduateStudent({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.graduateStudent(studentId, body),
    () =>
      request(`/students/${studentId}/graduate`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function readmitStudent({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.readmitStudent(studentId, body),
    () =>
      request(`/students/${studentId}/readmit`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function reverseStudentStatus({ schoolId, studentId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.reverseStatus(studentId, body),
    () =>
      request(`/students/${studentId}/reverse-status`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listTransfersIn({ schoolId, status, search, page, pageSize } = {}, { signal } = {}) {
  const params = new URLSearchParams();
  if (status && status !== "all") params.set("status", status);
  if (search?.trim()) params.set("search", search.trim());
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockTransitionsApi.listTransfersIn({ status, search, page, pageSize }),
    () =>
      request(`/transfers-in${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createTransferIn({ schoolId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.createTransferIn(body),
    () =>
      request("/transfers-in", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function approveTransferIn({ schoolId, transferInId, ...body }) {
  return withFallback(
    () => devMockTransitionsApi.approveTransferIn(transferInId, body),
    () =>
      request(`/transfers-in/${transferInId}/approve`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function getTransitionsReport({ schoolId, academicYearId, termId, fromDate, toDate, signal } = {}) {
  const params = new URLSearchParams();
  if (academicYearId) params.set("academicYearId", academicYearId);
  if (termId) params.set("termId", termId);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockTransitionsApi.getReports({ academicYearId, termId, fromDate, toDate }),
    () =>
      request(`/reports/transitions${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getParentTransitions({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockTransitionsApi.getParentTransitions(),
    () =>
      request("/parent/transitions", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export async function verifyTransitionDocument({
  code,
  type,
  school,
  sig,
  signal,
} = {}) {
  const cleanCode = String(code || "").trim();
  const params = new URLSearchParams();
  if (cleanCode) params.set("code", cleanCode);
  if (type) params.set("type", String(type).trim());
  if (school) params.set("school", String(school).trim());
  if (sig) params.set("sig", String(sig).trim());

  if (isDevMockSessionActive()) {
    return devMockTransitionsApi.verifyDocument({
      code: cleanCode,
      type,
      school,
      sig,
    });
  }

  let response;
  try {
    response = await fetch(`${apiBaseUrl}/transitions/verify?${params.toString()}`, {
      method: "GET",
      headers: { Accept: "application/json" },
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (isDevMockEnabled()) {
      return devMockTransitionsApi.verifyDocument({
        code: cleanCode,
        type,
        school,
        sig,
      });
    }
    throw new Error(
      "Unable to reach the document verification service. Please check your connection.",
      { cause: error },
    );
  }

  const result = (response.headers.get("content-type") || "").includes(
    "application/json",
  )
    ? await response.json()
    : null;

  if (!response.ok) {
    if (isDevMockEnabled() && response.status >= 500) {
      return devMockTransitionsApi.verifyDocument({
        code: cleanCode,
        type,
        school,
        sig,
      });
    }
    throw new Error(
      result?.error?.message ||
        `Document verification failed with status ${response.status}.`,
    );
  }

  return result?.data;
}
