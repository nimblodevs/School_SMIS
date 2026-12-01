import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockSchoolApi } from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";
const accountStorageKey = "schoolSmisMockAccount";

async function request(path, options = {}) {
  let response;
  try {
    response = await fetchWithSessionRefresh(`${apiBaseUrl}${path}`, {
      credentials: "include",
      ...options,
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    throw new Error(
      "Cannot connect to the School SMIS API. Check that the API server is running and the web proxy is configured correctly.",
      {
        cause: error,
      },
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const result = contentType.includes("application/json")
    ? await response.json()
    : null;
  if (!response.ok) {
    throw new Error(
      result?.error?.message ||
        `School API request failed with status ${response.status}.`,
    );
  }
  return result;
}

export function listSchools({
  page = 1,
  pageSize = 10,
  search = "",
  schoolType = "all",
  ownershipType = "all",
  sort = "asc",
  isActive,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockSchoolApi.listSchools({
        page,
        pageSize,
        search,
        schoolType,
        ownershipType,
        sort,
        isActive,
      }),
    );
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    search,
    schoolType,
    ownershipType,
    sort,
  });
  if (typeof isActive === "boolean") params.set("isActive", String(isActive));
  return request(`/schools?${params}`, { signal });
}

export async function listSchoolBranches(schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.listBranches(schoolId);
  }
  const result = await request(
    `/schools/${encodeURIComponent(schoolId)}/branches`,
    { signal },
  );
  return result.data.branches;
}

export async function getSchool(schoolId, { signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.getSchool(schoolId);
  }
  const result = await request(`/schools/${encodeURIComponent(schoolId)}`, {
    signal,
  });
  return result.data;
}

export async function getCurrentSchool({ signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.getSchool();
  }
  const result = await request("/schools/current", { signal });
  return result.data;
}

export async function getCurrentSchoolOverview({ branchId, signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.getOverview({ branchId });
  }
  const params = new URLSearchParams();
  if (branchId && branchId !== "all") params.set("branchId", branchId);
  const query = params.toString();
  try {
    const result = await request(
      query ? `/schools/current/overview?${query}` : "/schools/current/overview",
      { signal },
    );
    return result.data;
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockSchoolApi.getOverview({ branchId });
    }
    throw error;
  }
}

export async function getSchoolOverview(schoolId, { branchId, signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.getOverview({ branchId });
  }
  const params = new URLSearchParams();
  if (branchId && branchId !== "all") params.set("branchId", branchId);
  const query = params.toString();
  try {
    const result = await request(
      query
        ? `/schools/${encodeURIComponent(schoolId)}/overview?${query}`
        : `/schools/${encodeURIComponent(schoolId)}/overview`,
      { signal },
    );
    return result.data;
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockSchoolApi.getOverview({ branchId });
    }
    throw error;
  }
}

function buildEventsQuery({ date, fromDate, toDate, limit } = {}) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (fromDate) params.set("fromDate", fromDate);
  if (toDate) params.set("toDate", toDate);
  if (limit) params.set("limit", String(limit));
  return params.toString();
}

export async function getCurrentSchoolEvents({
  date,
  fromDate,
  toDate,
  limit,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.getEvents({ date, fromDate, toDate, limit });
  }
  const query = buildEventsQuery({ date, fromDate, toDate, limit });
  try {
    const result = await request(
      query ? `/schools/current/events?${query}` : "/schools/current/events",
      { signal },
    );
    if (
      isDevMockEnabled() &&
      !date &&
      Array.isArray(result.data?.events) &&
      result.data.events.length === 0
    ) {
      return devMockSchoolApi.getEvents({ date, fromDate, toDate, limit });
    }
    return result.data;
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockSchoolApi.getEvents({ date, fromDate, toDate, limit });
    }
    throw error;
  }
}

export async function getSchoolEvents(
  schoolId,
  { date, fromDate, toDate, limit, signal } = {},
) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.getEvents({ date, fromDate, toDate, limit });
  }
  const query = buildEventsQuery({ date, fromDate, toDate, limit });
  try {
    const result = await request(
      query
        ? `/schools/${encodeURIComponent(schoolId)}/events?${query}`
        : `/schools/${encodeURIComponent(schoolId)}/events`,
      { signal },
    );
    if (
      isDevMockEnabled() &&
      !date &&
      Array.isArray(result.data?.events) &&
      result.data.events.length === 0
    ) {
      return devMockSchoolApi.getEvents({ date, fromDate, toDate, limit });
    }
    return result.data;
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockSchoolApi.getEvents({ date, fromDate, toDate, limit });
    }
    throw error;
  }
}

export async function previewSchoolCode(schoolName, { signal } = {}) {
  const params = new URLSearchParams({ name: schoolName });
  const result = await request(`/onboarding/school-code?${params}`, { signal });
  return result.data.schoolCode;
}

export async function createSchool(school, documents = {}) {
  const formData = new FormData();
  formData.append(
    "school",
    JSON.stringify({
      schoolCode: school.schoolCode,
      schoolName: school.schoolName,
      schoolSlug: school.schoolSlug,
      schoolNemisNo: school.schoolNemisNo,
      schoolKraPin: school.schoolKraPin,
      schoolMotto: school.schoolMotto,
      visionStatement: school.visionStatement,
      missionStatement: school.missionStatement,
      schoolType: school.schoolType,
      schoolLocation: school.schoolLocation,
      branches: school.branches,
      officialPhone: school.officialPhone,
      schoolEmail: school.schoolEmail,
      ownerPassword: school.ownerPassword,
      confirmOwnerPassword: school.confirmOwnerPassword,
      website: school.website,
      headOfficeAddress: school.headOfficeAddress,
      ownerships: school.ownerships,
      confirmedAccurate: school.confirmedAccurate,
    }),
  );
  Object.entries(documents).forEach(([documentType, file]) => {
    if (file) formData.append(documentType, file);
  });
  const result = await request("/onboarding/school/wizard", {
    method: "POST",
    body: formData,
  });
  return result.data;
}

export async function ensureSchoolApiRecord() {
  const storedValue = window.sessionStorage.getItem(accountStorageKey);
  const account = storedValue ? JSON.parse(storedValue) : null;
  if (!account?.school) return null;

  const schoolId = account.schoolId || account.school.id;
  if (schoolId) {
    const school = await getSchool(schoolId);
    const updatedAccount = {
      ...account,
      schoolId,
      school,
      primaryAdmin: school.primaryAdmin,
    };
    window.sessionStorage.setItem(
      accountStorageKey,
      JSON.stringify(updatedAccount),
    );
    return updatedAccount;
  }

  const match = await listSchools({
    page: 1,
    pageSize: 100,
    search: account.school.schoolCode,
  });
  const existing = match.data.find(
    ({ schoolCode }) =>
      schoolCode.toLowerCase() === account.school.schoolCode.toLowerCase(),
  );
  if (!existing) {
    throw new Error(
      "This school profile is only saved in this browser. Complete onboarding with the required documents to register it in the API.",
    );
  }
  const school = existing;
  const updatedAccount = {
    ...account,
    schoolId: school.id,
    school,
    primaryAdmin: school.primaryAdmin || account.primaryAdmin,
  };
  window.sessionStorage.setItem(
    accountStorageKey,
    JSON.stringify(updatedAccount),
  );
  return updatedAccount;
}

export async function updateSchool(schoolId, school) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.updateSchool(schoolId, school);
  }
  const result = await request(`/schools/${encodeURIComponent(schoolId)}`, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(school),
  });
  return result.data;
}

export async function addSchoolBranch(schoolId, branch, documents = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.addSchoolBranch(schoolId, branch, documents);
  }
  const formData = new FormData();
  formData.append("branch", JSON.stringify(branch));
  Object.entries(documents).forEach(([documentType, file]) => {
    if (file) formData.append(documentType, file);
  });
  const result = await request(
    `/schools/${encodeURIComponent(schoolId)}/branches`,
    {
      method: "POST",
      body: formData,
    },
  );
  return result.data;
}

export async function uploadSchoolLogo(schoolId, file) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.uploadSchoolLogo(schoolId, file);
  }
  const formData = new FormData();
  formData.append("logo", file);
  const result = await request(
    `/schools/${encodeURIComponent(schoolId)}/logo`,
    {
      method: "POST",
      body: formData,
    },
  );
  return result.data;
}

export async function removeSchoolLogo(schoolId) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockSchoolApi.removeSchoolLogo(schoolId);
  }
  const result = await request(
    `/schools/${encodeURIComponent(schoolId)}/logo`,
    {
      method: "DELETE",
    },
  );
  return result.data;
}
