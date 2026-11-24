import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockStudentsApi } from "../dev/devMockData.js";
import { isDevMockSessionActive } from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";
const studentsBaseUrl = `${apiBaseUrl}/students`;

function schoolHeaders(schoolId) {
  return schoolId ? { "x-school-id": schoolId } : {};
}

async function request(
  path,
  { body, headers = {}, method = "GET", signal } = {},
) {
  let response;
  try {
    response = await fetchWithSessionRefresh(`${studentsBaseUrl}${path}`, {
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
        `Student request failed with status ${response.status}.`,
    );
  }
  return result;
}

export function listStudents(
  {
    schoolId,
    branchId,
    streamId,
    classLevelId,
    isActive = "all",
    lifecycleStatus = "all",
    search,
    page = 1,
    pageSize = 25,
  },
  { signal } = {},
) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockStudentsApi.listStudents({
        schoolId,
        branchId,
        streamId,
        classLevelId,
        isActive,
        lifecycleStatus,
        search,
        page,
        pageSize,
      }),
    );
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (branchId) params.set("branchId", branchId);
  if (streamId) params.set("streamId", streamId);
  if (classLevelId) params.set("classLevelId", classLevelId);
  if (isActive !== "all") params.set("isActive", isActive);
  if (lifecycleStatus !== "all") params.set("lifecycleStatus", lifecycleStatus);
  if (search?.trim()) params.set("search", search.trim());
  return request(`?${params}`, {
    headers: schoolHeaders(schoolId),
    signal,
  });
}

export function listTransportAssignments(
  { schoolId, page = 1, pageSize = 10, search, routeName, shift },
  { signal } = {},
) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockStudentsApi.listTransportAssignments({
        schoolId,
        page,
        pageSize,
        search,
        routeName,
        shift,
      }),
    );
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (search?.trim()) params.set("search", search.trim());
  if (routeName) params.set("routeName", routeName);
  if (shift) params.set("shift", shift);
  return request(`/transport?${params}`, {
    headers: schoolHeaders(schoolId),
    signal,
  });
}

export function assignStudentTransport(body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.assignStudentTransport(body, schoolId));
  }
  return request("/transport", {
    method: "POST",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function getTransportResources(schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.getTransportResources(schoolId));
  }
  return request("/transport/manage", {
    headers: schoolHeaders(schoolId),
    signal,
  });
}

export function createTransportResource(resource, body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.createTransportResource(resource, body, schoolId));
  }
  return request(`/transport/manage/${encodeURIComponent(resource)}`, {
    method: "POST",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function updateTransportResource(resource, resourceId, body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockStudentsApi.updateTransportResource(resource, resourceId, body, schoolId),
    );
  }
  return request(
    `/transport/manage/${encodeURIComponent(resource)}/${encodeURIComponent(resourceId)}`,
    {
      method: "PATCH",
      body,
      headers: schoolHeaders(schoolId),
    },
  );
}

export function createStudent(body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.createStudent(body, schoolId));
  }
  return request("", {
    method: "POST",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function getStudent(studentId, schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.getStudent(studentId, schoolId));
  }
  return request(`/${encodeURIComponent(studentId)}`, {
    headers: schoolHeaders(schoolId),
    signal,
  });
}

export function updateStudent(studentId, body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.updateStudent(studentId, body, schoolId));
  }
  return request(`/${encodeURIComponent(studentId)}`, {
    method: "PATCH",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentPlacement(studentId, body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.setStudentPlacement(studentId, body, schoolId));
  }
  return request(`/${encodeURIComponent(studentId)}/placement`, {
    method: "POST",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function promoteStudents(studentIds, placement, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.promoteStudents(studentIds, placement, schoolId));
  }
  return request("/promotions", {
    method: "POST",
    body: { studentIds, ...placement },
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentLifecycle(studentId, status, reason, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.setStudentLifecycle(studentId, status, reason, schoolId));
  }
  return request(`/${encodeURIComponent(studentId)}/lifecycle`, {
    method: "PATCH",
    body: { status, reason },
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentActive(studentId, isActive, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.setStudentActive(studentId, isActive, schoolId));
  }
  return request(`/${encodeURIComponent(studentId)}/status`, {
    method: "PATCH",
    body: { isActive },
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentSuspension(studentId, isSuspended, reason, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockStudentsApi.setStudentSuspension(studentId, isSuspended, reason, schoolId));
  }
  return request(`/${encodeURIComponent(studentId)}/suspension`, {
    method: "PATCH",
    body: { isSuspended, ...(reason === undefined ? {} : { reason }) },
    headers: schoolHeaders(schoolId),
  });
}
