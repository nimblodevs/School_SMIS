import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockSecondaryApis } from "../dev/devMockData.js";
import { isDevMockSessionActive } from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";
const admissionsBaseUrl = `${apiBaseUrl}/admissions`;

function getValidationMessages(details, path = []) {
  if (!details || typeof details !== "object") return [];
  const fieldPath = path
    .map((segment) =>
      segment
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replaceAll("_", " ")
        .replace(/^\w/, (letter) => letter.toUpperCase()),
    )
    .join(" › ");
  const messages = Array.isArray(details._errors)
    ? details._errors.map((message) =>
        fieldPath ? `${fieldPath}: ${message}` : message,
      )
    : [];
  return [
    ...messages,
    ...Object.entries(details)
      .filter(([key]) => key !== "_errors")
      .flatMap(([key, value]) =>
        getValidationMessages(value, [...path, key]),
      ),
  ];
}

async function request(path, { body, headers = {}, method = "GET", signal } = {}) {
  let response;
  try {
    response = await fetchWithSessionRefresh(`${admissionsBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body !== undefined && !(body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
        ...headers,
      },
      ...(body === undefined
        ? {}
        : { body: body instanceof FormData ? body : JSON.stringify(body) }),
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
    const message = result?.error?.message;
    const validationMessages = getValidationMessages(
      result?.error?.details,
    ).slice(0, 5);
    throw new Error(
      message && validationMessages.length
        ? `${message}: ${validationMessages.join("; ")}`
        : message ||
        `Admission request failed with status ${response.status}.`,
    );
  }
  return result;
}

function schoolHeaders(schoolId) {
  return schoolId ? { "x-school-id": schoolId } : {};
}

export const admissionsApi = {
  summary(schoolId, { signal } = {}) {
    // TODO(dev-mock): remove after development
    if (isDevMockSessionActive()) {
      return Promise.resolve(devMockSecondaryApis.admissionsSummary());
    }
    return request("/applications/summary", {
      headers: schoolHeaders(schoolId),
      signal,
    });
  },
  list({
    schoolId,
    page = 1,
    pageSize = 5,
    status,
    search,
    academicYearId,
    classLevelId,
    streamId,
    fromDate,
    toDate,
    signal,
  }) {
    const params = new URLSearchParams({
      page: String(page),
      pageSize: String(pageSize),
    });
    if (status) params.set("status", status);
    if (search?.trim()) params.set("search", search.trim());
    if (academicYearId) params.set("academicYearId", academicYearId);
    if (classLevelId) params.set("classLevelId", classLevelId);
    if (streamId) params.set("streamId", streamId);
    if (fromDate) params.set("fromDate", fromDate);
    if (toDate) params.set("toDate", toDate);
    return request(`/applications?${params}`, {
      headers: schoolHeaders(schoolId),
      signal,
    });
  },
  create(body, schoolId) {
    return request("/applications", {
      method: "POST",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  review(applicationId, body, schoolId) {
    return request(`/applications/${encodeURIComponent(applicationId)}/review`, {
      method: "PATCH",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  resubmit(applicationId, body, schoolId) {
    return request(
      `/applications/${encodeURIComponent(applicationId)}/resubmit`,
      {
        method: "POST",
        body,
        headers: schoolHeaders(schoolId),
      },
    );
  },
  enroll(applicationId, schoolId) {
    return request(`/applications/${encodeURIComponent(applicationId)}/enroll`, {
      method: "POST",
      headers: schoolHeaders(schoolId),
    });
  },
};

export const academicsApi = {
  listYears(schoolId, { signal } = {}) {
    return request("/academic-years", {
      headers: schoolHeaders(schoolId),
      signal,
    });
  },
  createYear(body, schoolId) {
    return request("/academic-years", {
      method: "POST",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  updateYear(academicYearId, body, schoolId) {
    return request(`/academic-years/${encodeURIComponent(academicYearId)}`, {
      method: "PATCH",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  deleteYear(academicYearId, schoolId) {
    return request(`/academic-years/${encodeURIComponent(academicYearId)}`, {
      method: "DELETE",
      headers: schoolHeaders(schoolId),
    });
  },
  listClasses(schoolId, { signal } = {}) {
    return request("/classes", {
      headers: schoolHeaders(schoolId),
      signal,
    });
  },
  createClass(body, schoolId) {
    return request("/classes", {
      method: "POST",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  updateClass(classLevelId, body, schoolId) {
    return request(`/classes/${encodeURIComponent(classLevelId)}`, {
      method: "PATCH",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  deleteClass(classLevelId, schoolId) {
    return request(`/classes/${encodeURIComponent(classLevelId)}`, {
      method: "DELETE",
      headers: schoolHeaders(schoolId),
    });
  },
  createStream(body, schoolId) {
    return request("/streams", {
      method: "POST",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  updateStream(streamId, body, schoolId) {
    return request(`/streams/${encodeURIComponent(streamId)}`, {
      method: "PATCH",
      body,
      headers: schoolHeaders(schoolId),
    });
  },
  deleteStream(streamId, schoolId) {
    return request(`/streams/${encodeURIComponent(streamId)}`, {
      method: "DELETE",
      headers: schoolHeaders(schoolId),
    });
  },
};

export const storageApi = {
  getEntityFiles(_relatedType, applicationId, schoolId, { signal } = {}) {
    return request(
      `/applications/${encodeURIComponent(applicationId)}/documents`,
      {
        headers: schoolHeaders(schoolId),
        signal,
      },
    );
  },
  uploadEntityFiles(applicationId, documents, schoolId) {
    const body = new FormData();
    body.append(
      "documentNames",
      JSON.stringify(documents.map(({ name }) => name)),
    );
    documents.forEach(({ file }) => body.append("files", file));
    return request(
      `/applications/${encodeURIComponent(applicationId)}/documents`,
      {
        method: "POST",
        body,
        headers: schoolHeaders(schoolId),
      },
    );
  },
  async downloadDocument(applicationId, documentId, schoolId, { signal } = {}) {
    const result = await request(
      `/applications/${encodeURIComponent(applicationId)}/documents/${encodeURIComponent(documentId)}/download`,
      { headers: schoolHeaders(schoolId), signal },
    );
    return result.data.url;
  },
};
