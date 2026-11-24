import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockVisitorsApi } from "../dev/devMockData.js";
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
        `Visitor request failed with status ${response.status}.`,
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

export function getVisitorsMetadata({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockVisitorsApi.getMetadata(),
    () =>
      request("/visitors/meta", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function searchVisitors(
  { schoolId, search, idNumber, page, pageSize } = {},
  { signal } = {},
) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set("search", search.trim());
  if (idNumber?.trim()) params.set("idNumber", idNumber.trim());
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockVisitorsApi.searchVisitors({ search, idNumber, page, pageSize }),
    () =>
      request(`/visitors${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createVisitor({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.createVisitor(body),
    () =>
      request("/visitors", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateVisitor({ schoolId, visitorId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.updateVisitor(visitorId, body),
    () =>
      request(`/visitors/${visitorId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listVisits(
  {
    schoolId,
    date,
    fromDate,
    toDate,
    status,
    hostStaffId,
    purposeId,
    search,
    flaggedOnly,
    page,
    pageSize,
  } = {},
  { signal } = {},
) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if (status) params.set("status", status);
  if (hostStaffId) params.set("hostStaffId", hostStaffId);
  if (purposeId) params.set("purposeId", purposeId);
  if (search?.trim()) params.set("search", search.trim());
  if (flaggedOnly) params.set("flaggedOnly", "true");
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () =>
      devMockVisitorsApi.listVisits({
        date,
        fromDate,
        toDate,
        status,
        hostStaffId,
        purposeId,
        search,
        flaggedOnly,
        page,
        pageSize,
      }),
    () =>
      request(`/visits${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function listOnSiteVisits({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockVisitorsApi.listOnSiteVisits(),
    () =>
      request("/visits/on-site", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function preRegisterVisit({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.preRegisterVisit(body),
    () =>
      request("/visits/pre-register", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function walkInCheckIn({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.walkInCheckIn(body),
    () =>
      request("/visits/walk-in", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function checkInVisit({ schoolId, visitId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.checkInVisit(visitId, body),
    () =>
      request(`/visits/${visitId}/check-in`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function checkOutVisit({ schoolId, visitId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.checkOutVisit(visitId, body),
    () =>
      request(`/visits/${visitId}/check-out`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function denyVisit({ schoolId, visitId, reason }) {
  return withFallback(
    () => devMockVisitorsApi.denyVisit(visitId, { reason }),
    () =>
      request(`/visits/${visitId}/deny`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body: { reason },
      }),
  );
}

export function cancelVisit({ schoolId, visitId }) {
  return withFallback(
    () => devMockVisitorsApi.cancelVisit(visitId),
    () =>
      request(`/visits/${visitId}/cancel`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function runVisitorLifecycleJobs({ schoolId, runRetention = false }) {
  return withFallback(
    () => devMockVisitorsApi.runLifecycleJobs({ runRetention }),
    () =>
      request("/visits/jobs/run", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body: { runRetention },
      }),
  );
}

export function listVisitPurposes({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockVisitorsApi.listPurposes(),
    () =>
      request("/visit-purposes", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createVisitPurpose({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.createPurpose(body),
    () =>
      request("/visit-purposes", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateVisitPurpose({ schoolId, purposeId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.updatePurpose(purposeId, body),
    () =>
      request(`/visit-purposes/${purposeId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteVisitPurpose({ schoolId, purposeId }) {
  return withFallback(
    () => devMockVisitorsApi.deletePurpose(purposeId),
    () =>
      request(`/visit-purposes/${purposeId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function listBlacklist({ schoolId, includeRemoved = false, signal } = {}) {
  const qs = includeRemoved ? "?includeRemoved=true" : "";
  return withFallback(
    () => devMockVisitorsApi.listBlacklist({ includeRemoved }),
    () =>
      request(`/blacklist${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function addToBlacklist({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.addToBlacklist(body),
    () =>
      request("/blacklist", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function removeFromBlacklist({ schoolId, entryId }) {
  return withFallback(
    () => devMockVisitorsApi.removeFromBlacklist(entryId),
    () =>
      request(`/blacklist/${entryId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function listStudentGuardians({ schoolId, studentId, isParent = false, signal } = {}) {
  const endpoint = isParent
    ? `/parent/children/${studentId}/guardians`
    : `/students/${studentId}/authorized-guardians`;
  return withFallback(
    () => devMockVisitorsApi.listStudentGuardians(studentId),
    () =>
      request(endpoint, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createStudentGuardian({ schoolId, studentId, isParent = false, ...body }) {
  const endpoint = isParent
    ? `/parent/children/${studentId}/guardians`
    : `/students/${studentId}/authorized-guardians`;
  return withFallback(
    () => devMockVisitorsApi.createStudentGuardian(studentId, body),
    () =>
      request(endpoint, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateStudentGuardian({
  schoolId,
  studentId,
  guardianId,
  isParent = false,
  ...body
}) {
  const endpoint = isParent
    ? `/parent/children/${studentId}/guardians/${guardianId}`
    : `/students/${studentId}/authorized-guardians/${guardianId}`;
  return withFallback(
    () => devMockVisitorsApi.updateStudentGuardian(studentId, guardianId, body),
    () =>
      request(endpoint, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteStudentGuardian({
  schoolId,
  studentId,
  guardianId,
  isParent = false,
}) {
  const endpoint = isParent
    ? `/parent/children/${studentId}/guardians/${guardianId}`
    : `/students/${studentId}/authorized-guardians/${guardianId}`;
  return withFallback(
    () => devMockVisitorsApi.deleteStudentGuardian(studentId, guardianId),
    () =>
      request(endpoint, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function listVisitorParentChildren({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockVisitorsApi.listParentChildren(),
    () =>
      request("/parent/visitor-children", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function listPickups({ schoolId, studentId, date, isParent = false, signal } = {}) {
  const params = new URLSearchParams();
  if (studentId && !isParent) params.set("studentId", studentId);
  if (date) params.set("date", date);
  const qs = params.toString() ? `?${params}` : "";
  const path = isParent
    ? `/parent/children/${studentId}/pickups${qs}`
    : `/pickups${qs}`;
  return withFallback(
    () => devMockVisitorsApi.listPickups({ studentId, date }),
    () =>
      request(path, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createPickup({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.createPickup(body),
    () =>
      request("/pickups", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function getVisitorSettings({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockVisitorsApi.getSettings(),
    () =>
      request("/visitors/settings", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function updateVisitorSettings({ schoolId, ...body }) {
  return withFallback(
    () => devMockVisitorsApi.updateSettings(body),
    () =>
      request("/visitors/settings", {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function getVisitorReports({ schoolId, fromDate, toDate, date, purposeId, signal } = {}) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if (purposeId) params.set("purposeId", purposeId);
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockVisitorsApi.getReports({ fromDate, toDate, date, purposeId }),
    () =>
      request(`/reports/visitors${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}
