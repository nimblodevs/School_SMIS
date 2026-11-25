import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockStaffApi } from "../dev/devMockData.js";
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
        `Staff request failed with status ${response.status}.`,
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

export function getStaffMetadata({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.getMetadata(),
    () =>
      request("/staff/meta", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function listStaff(
  {
    schoolId,
    search,
    category,
    status,
    departmentId,
    employerType,
    branchId,
    includeExited,
    page,
    pageSize,
  } = {},
  { signal } = {},
) {
  const params = new URLSearchParams();
  if (search?.trim()) params.set("search", search.trim());
  if (category) params.set("category", category);
  if (status) params.set("status", status);
  if (departmentId) params.set("departmentId", departmentId);
  if (employerType) params.set("employerType", employerType);
  if (branchId && branchId !== "all") params.set("branchId", branchId);
  if (includeExited) params.set("includeExited", "true");
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () =>
      devMockStaffApi.listStaff({
        search,
        category,
        status,
        departmentId,
        employerType,
        branchId,
        includeExited,
        page,
        pageSize,
      }),
    () =>
      request(`/staff${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getPublicStaffDirectory({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.getPublicDirectory(),
    () =>
      request("/staff/directory", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getStaffProfile({ schoolId, staffId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.getStaffProfile(staffId),
    () =>
      request(`/staff/${staffId}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createStaff({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.createStaff(body),
    () =>
      request("/staff", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateStaffProfile({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateStaffProfile(staffId, body),
    () =>
      request(`/staff/${staffId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function addStaffEmployment({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.addEmployment(staffId, body),
    () =>
      request(`/staff/${staffId}/employment`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateStaffEmployment({ schoolId, staffId, employmentId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateEmployment(staffId, employmentId, body),
    () =>
      request(`/staff/${staffId}/employment/${employmentId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function addStaffQualification({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.addQualification(staffId, body),
    () =>
      request(`/staff/${staffId}/qualifications`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteStaffQualification({ schoolId, staffId, qualId }) {
  return withFallback(
    () => devMockStaffApi.deleteQualification(staffId, qualId),
    () =>
      request(`/staff/${staffId}/qualifications/${qualId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function upsertStaffSpecialization({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.upsertSpecialization(staffId, body),
    () =>
      request(`/staff/${staffId}/specializations`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteStaffSpecialization({ schoolId, staffId, specId }) {
  return withFallback(
    () => devMockStaffApi.deleteSpecialization(staffId, specId),
    () =>
      request(`/staff/${staffId}/specializations/${specId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function listStaffRoleAssignments(
  { schoolId, academicYearId, role, staffId, activeOnly } = {},
  { signal } = {},
) {
  const params = new URLSearchParams();
  if (academicYearId) params.set("academicYearId", academicYearId);
  if (role) params.set("role", role);
  if (staffId) params.set("staffId", staffId);
  if (activeOnly) params.set("activeOnly", "true");
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () =>
      devMockStaffApi.listRoleAssignments({
        academicYearId,
        role,
        staffId,
        activeOnly,
      }),
    () =>
      request(`/staff/role-assignments${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createStaffRoleAssignment({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.createRoleAssignment(staffId, body),
    () =>
      request(`/staff/${staffId}/role-assignments`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteStaffRoleAssignment({ schoolId, staffId, assignmentId }) {
  return withFallback(
    () => devMockStaffApi.deleteRoleAssignment(staffId, assignmentId),
    () =>
      request(`/staff/${staffId}/role-assignments/${assignmentId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function rollForwardStaffRoles({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.rollForwardRoles(body),
    () =>
      request("/staff/role-assignments/roll-forward", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function addStaffDocument({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.addDocument(staffId, body),
    () =>
      request(`/staff/${staffId}/documents`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteStaffDocument({ schoolId, staffId, docId }) {
  return withFallback(
    () => devMockStaffApi.deleteDocument(staffId, docId),
    () =>
      request(`/staff/${staffId}/documents/${docId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function addStaffEmergencyContact({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.addEmergencyContact(staffId, body),
    () =>
      request(`/staff/${staffId}/emergency-contacts`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function deleteStaffEmergencyContact({ schoolId, staffId, contactId }) {
  return withFallback(
    () => devMockStaffApi.deleteEmergencyContact(staffId, contactId),
    () =>
      request(`/staff/${staffId}/emergency-contacts/${contactId}`, {
        method: "DELETE",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function getStaffStatutory({ schoolId, staffId, reveal = false, signal } = {}) {
  const qs = reveal ? "?reveal=true" : "";
  return withFallback(
    () => devMockStaffApi.getStatutory(staffId, { reveal }),
    () =>
      request(`/staff/${staffId}/statutory${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function updateStaffStatutory({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateStatutory(staffId, body),
    () =>
      request(`/staff/${staffId}/statutory`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function approveStaffStatutory({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.approveStatutory(staffId, body),
    () =>
      request(`/staff/${staffId}/statutory/approve`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function changeStaffStatus({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.changeStatus(staffId, body),
    () =>
      request(`/staff/${staffId}/status`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function approveStaffStatusChange({ schoolId, staffId, changeId, ...body }) {
  return withFallback(
    () => devMockStaffApi.approveStatusChange(staffId, changeId, body),
    () =>
      request(`/staff/${staffId}/status/${changeId}/approve`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateStaffChecklist({ schoolId, staffId, checklistType, items }) {
  return withFallback(
    () => devMockStaffApi.updateChecklist(staffId, { checklistType, items }),
    () =>
      request(`/staff/${staffId}/checklist`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body: { checklistType, items },
      }),
  );
}

export function manageStaffAccount({ schoolId, staffId, ...body }) {
  return withFallback(
    () => devMockStaffApi.manageAccount(staffId, body),
    () =>
      request(`/staff/${staffId}/account`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listDepartments({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.listDepartments(),
    () =>
      request("/departments", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createDepartment({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.createDepartment(body),
    () =>
      request("/departments", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateDepartment({ schoolId, deptId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateDepartment(deptId, body),
    () =>
      request(`/departments/${deptId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listLeaveTypes({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.listLeaveTypes(),
    () =>
      request("/leave/types", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createLeaveType({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.createLeaveType(body),
    () =>
      request("/leave/types", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function updateLeaveType({ schoolId, leaveTypeId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateLeaveType(leaveTypeId, body),
    () =>
      request(`/leave/types/${leaveTypeId}`, {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listLeaveBalances({ schoolId, year, staffId, signal } = {}) {
  const params = new URLSearchParams();
  if (year) params.set("year", String(year));
  if (staffId) params.set("staffId", staffId);
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockStaffApi.listLeaveBalances({ year, staffId }),
    () =>
      request(`/leave/balances${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function adjustLeaveBalance({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.adjustLeaveBalance(body),
    () =>
      request("/leave/balances/adjust", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function listLeaveRequests({ schoolId, status, staffId, mine, signal } = {}) {
  const params = new URLSearchParams();
  if (status) params.set("status", status);
  if (staffId) params.set("staffId", staffId);
  if (mine) params.set("mine", "true");
  const qs = params.toString() ? `?${params}` : "";
  return withFallback(
    () => devMockStaffApi.listLeaveRequests({ status, staffId, mine }),
    () =>
      request(`/leave/requests${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function createLeaveRequest({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.createLeaveRequest(body),
    () =>
      request("/leave/requests", {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function approveLeaveRequest({ schoolId, requestId, ...body }) {
  return withFallback(
    () => devMockStaffApi.approveLeaveRequest(requestId, body),
    () =>
      request(`/leave/requests/${requestId}/approve`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function rejectLeaveRequest({ schoolId, requestId, ...body }) {
  return withFallback(
    () => devMockStaffApi.rejectLeaveRequest(requestId, body),
    () =>
      request(`/leave/requests/${requestId}/reject`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function cancelLeaveRequest({ schoolId, requestId }) {
  return withFallback(
    () => devMockStaffApi.cancelLeaveRequest(requestId),
    () =>
      request(`/leave/requests/${requestId}/cancel`, {
        method: "POST",
        headers: scopeHeaders(schoolId),
      }),
  );
}

export function getStaffSelfService({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.getSelfService(),
    () =>
      request("/staff/me", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function updateStaffSelfService({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateSelfService(body),
    () =>
      request("/staff/me", {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function getStaffHrSettings({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.getSettings(),
    () =>
      request("/staff/settings", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function updateStaffHrSettings({ schoolId, ...body }) {
  return withFallback(
    () => devMockStaffApi.updateSettings(body),
    () =>
      request("/staff/settings", {
        method: "PATCH",
        headers: scopeHeaders(schoolId),
        body,
      }),
  );
}

export function getStaffAlerts({ schoolId, notify = false, signal } = {}) {
  const qs = notify ? "?notify=true" : "";
  return withFallback(
    () => devMockStaffApi.getAlerts({ notify }),
    () =>
      request(`/staff/alerts${qs}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getStaffReports({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockStaffApi.getReports(),
    () =>
      request("/reports/staff", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}
