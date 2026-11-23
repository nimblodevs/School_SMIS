import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockLibraryApi } from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";
const libraryBaseUrl = `${apiBaseUrl}/library`;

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
    response = await fetchWithSessionRefresh(`${libraryBaseUrl}${path}`, {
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
        `Library request failed with status ${response.status}.`,
    );
  }
  return result?.data;
}

export async function getLibrarySummary({ schoolId, branchId, signal } = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockLibraryApi.getSummary({ branchId });
  }
  try {
    return await request("/summary", {
      headers: scopeHeaders(schoolId, branchId),
      signal,
    });
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockLibraryApi.getSummary({ branchId });
    }
    throw error;
  }
}

export async function listLibraryCategories({
  schoolId,
  includeInactive = false,
  signal,
} = {}) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockLibraryApi.listCategories({ includeInactive });
  }
  const params = new URLSearchParams();
  if (includeInactive) params.set("includeInactive", "true");
  const query = params.toString();
  try {
    return await request(query ? `/categories?${query}` : "/categories", {
      headers: scopeHeaders(schoolId),
      signal,
    });
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockLibraryApi.listCategories({ includeInactive });
    }
    throw error;
  }
}

export function createLibraryCategory(body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.createCategory(body));
  }
  return request("/categories", {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateLibraryCategory(categoryId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.updateCategory(categoryId, body));
  }
  return request(`/categories/${encodeURIComponent(categoryId)}`, {
    method: "PATCH",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export async function listLibraryBooks(
  {
    schoolId,
    branchId,
    page = 1,
    pageSize = 12,
    search,
    searchBy = "all",
    categoryId,
    subjectArea,
    availability = "all",
    sort = "title_asc",
    includeInactive = false,
  } = {},
  { signal } = {},
) {
  // TODO(dev-mock): remove after development
  if (isDevMockSessionActive()) {
    return devMockLibraryApi.listBooks({
      branchId,
      page,
      pageSize,
      search,
      searchBy,
      categoryId,
      subjectArea,
      availability,
      sort,
    });
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    availability,
    searchBy,
    sort,
  });
  if (search?.trim()) params.set("search", search.trim());
  if (categoryId) params.set("categoryId", categoryId);
  if (subjectArea?.trim()) params.set("subjectArea", subjectArea.trim());
  if (includeInactive) params.set("includeInactive", "true");

  try {
    return await request(`/books?${params}`, {
      headers: scopeHeaders(schoolId, branchId),
      signal,
    });
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockLibraryApi.listBooks({
        branchId,
        page,
        pageSize,
        search,
        searchBy,
        categoryId,
        subjectArea,
        availability,
        sort,
      });
    }
    throw error;
  }
}

export function getLibraryBook(bookId, { schoolId, signal } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.getBook(bookId));
  }
  return request(`/books/${encodeURIComponent(bookId)}`, {
    headers: scopeHeaders(schoolId),
    signal,
  });
}

export function createLibraryBook(body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.createBook(body));
  }
  return request("/books", {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateLibraryBook(bookId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.updateBook(bookId, body));
  }
  return request(`/books/${encodeURIComponent(bookId)}`, {
    method: "PATCH",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function addLibraryBookCopies(bookId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.addCopies(bookId, body));
  }
  return request(`/books/${encodeURIComponent(bookId)}/copies`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateLibraryCopy(copyId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.updateCopy(copyId, body));
  }
  return request(`/copies/${encodeURIComponent(copyId)}`, {
    method: "PATCH",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function listLibraryBorrowers(
  { schoolId, type = "STUDENT", search = "", limit = 40 } = {},
  { signal } = {},
) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(
      devMockLibraryApi.listBorrowers({ type, search, limit }),
    );
  }
  const params = new URLSearchParams({
    type,
    limit: String(limit),
  });
  if (search?.trim()) params.set("search", search.trim());
  return request(`/borrowers?${params}`, {
    headers: scopeHeaders(schoolId),
    signal,
  });
}

export async function listLibraryLoans(
  {
    schoolId,
    branchId,
    page = 1,
    pageSize = 15,
    search = "",
    status = "ACTIVE",
    borrowerType = "all",
  } = {},
  { signal } = {},
) {
  if (isDevMockSessionActive()) {
    return devMockLibraryApi.listLoans({
      branchId,
      page,
      pageSize,
      search,
      status,
      borrowerType,
    });
  }
  const params = new URLSearchParams({
    page: String(page),
    pageSize: String(pageSize),
    status,
    borrowerType,
  });
  if (search?.trim()) params.set("search", search.trim());
  try {
    return await request(`/loans?${params}`, {
      headers: scopeHeaders(schoolId, branchId),
      signal,
    });
  } catch (error) {
    if (error?.name !== "AbortError" && isDevMockEnabled()) {
      return devMockLibraryApi.listLoans({
        branchId,
        page,
        pageSize,
        search,
        status,
        borrowerType,
      });
    }
    throw error;
  }
}

export function issueLibraryLoan(body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.issueLoan(body));
  }
  return request("/loans", {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function returnLibraryLoan(loanId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.returnLoan(loanId, body));
  }
  return request(`/loans/${encodeURIComponent(loanId)}/return`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function renewLibraryLoan(loanId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.renewLoan(loanId, body));
  }
  return request(`/loans/${encodeURIComponent(loanId)}/renew`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function markLibraryFinePaid(loanId, finePaid, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return Promise.resolve(devMockLibraryApi.markFinePaid(loanId, finePaid));
  }
  return request(`/loans/${encodeURIComponent(loanId)}/fine`, {
    method: "PATCH",
    body: { finePaid },
    headers: scopeHeaders(schoolId),
  });
}
