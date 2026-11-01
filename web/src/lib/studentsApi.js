import { fetchWithSessionRefresh } from "./apiRequest.js";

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
    search,
    page = 1,
    pageSize = 25,
  },
  { signal } = {},
) {
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (branchId) params.set("branchId", branchId);
  if (streamId) params.set("streamId", streamId);
  if (classLevelId) params.set("classLevelId", classLevelId);
  if (isActive !== "all") params.set("isActive", isActive);
  if (search?.trim()) params.set("search", search.trim());
  return request(`?${params}`, {
    headers: schoolHeaders(schoolId),
    signal,
  });
}

export function createStudent(body, schoolId) {
  return request("", {
    method: "POST",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function getStudent(studentId, schoolId, { signal } = {}) {
  return request(`/${encodeURIComponent(studentId)}`, {
    headers: schoolHeaders(schoolId),
    signal,
  });
}

export function updateStudent(studentId, body, schoolId) {
  return request(`/${encodeURIComponent(studentId)}`, {
    method: "PATCH",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentPlacement(studentId, body, schoolId) {
  return request(`/${encodeURIComponent(studentId)}/placement`, {
    method: "POST",
    body,
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentActive(studentId, isActive, schoolId) {
  return request(`/${encodeURIComponent(studentId)}/status`, {
    method: "PATCH",
    body: { isActive },
    headers: schoolHeaders(schoolId),
  });
}

export function setStudentSuspension(studentId, isSuspended, reason, schoolId) {
  return request(`/${encodeURIComponent(studentId)}/suspension`, {
    method: "PATCH",
    body: { isSuspended, ...(reason === undefined ? {} : { reason }) },
    headers: schoolHeaders(schoolId),
  });
}
