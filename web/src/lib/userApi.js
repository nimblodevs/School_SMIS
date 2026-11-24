import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockUserApi } from "../dev/devMockData.js";
import { isDevMockSessionActive } from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api";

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
        `User request failed with status ${response.status}.`,
    );
  }
  return result;
}

export function listUsers(
  {
    schoolId,
    branchId,
    role,
    relation,
    isActive = "all",
    search,
    page = 1,
    pageSize = 25,
  },
  { signal } = {},
) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockUserApi.listUsers({
        schoolId,
        branchId,
        role,
        relation,
        isActive,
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
  if (role && role !== "all") params.set("role", role);
  if (relation) params.set("relation", relation);
  if (isActive !== "all") params.set("isActive", isActive);
  if (search?.trim()) params.set("search", search.trim());
  return request(`/auth/users?${params}`, {
    headers: schoolId ? { "x-school-id": schoolId } : {},
    signal,
  });
}

export function createUser(role, body) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.createUser(role, body));
  }
  const endpoint =
    role === "BRANCH_ADMIN"
      ? "branch-admins"
      : role === "TEACHER"
        ? "teachers"
        : "staff";
  return request(`/users/${endpoint}`, { method: "POST", body });
}

export function getUserDetails(userId, schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.getUserDetails(userId, schoolId));
  }
  return request(`/users/${encodeURIComponent(userId)}`, {
    headers: schoolId ? { "x-school-id": schoolId } : {},
    signal,
  });
}

export function createStudent(body) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.createStudent(body));
  }
  return request("/users/students", { method: "POST", body });
}

export function createParent(body) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.createParent(body));
  }
  return request("/users/parents", { method: "POST", body });
}

export function listParents(
  {
    schoolId,
    search,
    relation,
    isActive = "all",
    branchId,
    page = 1,
    pageSize = 25,
  },
  { signal } = {},
) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockUserApi.listParents({
        schoolId,
        search,
        relation,
        isActive,
        branchId,
        page,
        pageSize,
      }),
    );
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
  });
  if (search?.trim()) params.set("search", search.trim());
  if (relation) params.set("relation", relation);
  if (isActive !== "all") params.set("isActive", isActive);
  if (branchId) params.set("branchId", branchId);
  return request(`/users/parents?${params}`, {
    headers: schoolId ? { "x-school-id": schoolId } : {},
    signal,
  });
}

export function getParent(parentId, schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.getParent(parentId, schoolId));
  }
  return request(`/users/parents/${encodeURIComponent(parentId)}`, {
    headers: schoolId ? { "x-school-id": schoolId } : {},
    signal,
  });
}

export function updateParent(parentId, body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.updateParent(parentId, body, schoolId));
  }
  return request(`/users/parents/${encodeURIComponent(parentId)}`, {
    method: "PATCH",
    body,
    headers: schoolId ? { "x-school-id": schoolId } : {},
  });
}

export function updateUser(userId, body, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.updateUser(userId, body, schoolId));
  }
  return request(`/users/${encodeURIComponent(userId)}`, {
    method: "PATCH",
    body,
    headers: schoolId ? { "x-school-id": schoolId } : {},
  });
}

export function setUserActive(userId, isActive, schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockUserApi.setUserActive(userId, isActive, schoolId));
  }
  return request(`/users/${encodeURIComponent(userId)}/status`, {
    method: "PATCH",
    body: { isActive },
    headers: schoolHeadersOrEmpty(schoolId),
  });
}

function schoolHeadersOrEmpty(schoolId) {
  return schoolId ? { "x-school-id": schoolId } : {};
}
