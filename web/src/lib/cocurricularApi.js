import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockCocurricularApi } from "../dev/devMockData.js";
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
        `Co-curricular request failed with status ${response.status}.`,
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

export function getCocurricularMetadata({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.getMetadata(),
    () =>
      request("/cocurricular/meta", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getPatronDashboard({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.getPatronDashboard(),
    () =>
      request("/cocurricular/patron-dashboard", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function listActivities(
  { schoolId, type, termId, status, search, assignedToMe, page, pageSize } = {},
  { signal } = {},
) {
  const params = new URLSearchParams();
  if (type) params.set("type", type);
  if (termId) params.set("termId", termId);
  if (status) params.set("status", status);
  if (search?.trim()) params.set("search", search.trim());
  if (assignedToMe) params.set("assignedToMe", "true");
  if (page) params.set("page", String(page));
  if (pageSize) params.set("pageSize", String(pageSize));
  const query = params.toString();

  return withFallback(
    () =>
      devMockCocurricularApi.listActivities({
        type,
        termId,
        status,
        search,
        assignedToMe,
        page,
        pageSize,
      }),
    () =>
      request(query ? `/activities?${query}` : "/activities", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getActivity(activityId, { schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.getActivity(activityId),
    () =>
      request(`/activities/${encodeURIComponent(activityId)}`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

const mockAsync = (fn) => Promise.resolve().then(fn);

export function createActivity(body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() => devMockCocurricularApi.createActivity(body));
  }
  return request("/activities", {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateActivity(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() => devMockCocurricularApi.updateActivity(activityId, body));
  }
  return request(`/activities/${encodeURIComponent(activityId)}`, {
    method: "PATCH",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function deleteActivity(activityId, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() => devMockCocurricularApi.deleteActivity(activityId));
  }
  return request(`/activities/${encodeURIComponent(activityId)}`, {
    method: "DELETE",
    headers: scopeHeaders(schoolId),
  });
}

export function assignActivityStaff(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() => devMockCocurricularApi.assignStaff(activityId, body));
  }
  return request(`/activities/${encodeURIComponent(activityId)}/staff`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function removeActivityStaff(activityId, staffAssignmentId, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.removeStaff(activityId, staffAssignmentId),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/staff/${encodeURIComponent(staffAssignmentId)}`,
    {
      method: "DELETE",
      headers: scopeHeaders(schoolId),
    },
  );
}

export function addActivityMember(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() => devMockCocurricularApi.addMember(activityId, body));
  }
  return request(`/activities/${encodeURIComponent(activityId)}/members`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function bulkAddActivityMembers(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.bulkAddMembers(activityId, body),
    );
  }
  return request(`/activities/${encodeURIComponent(activityId)}/members/bulk`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateActivityMember(
  activityId,
  membershipId,
  body,
  { schoolId } = {},
) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.updateMember(activityId, membershipId, body),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/members/${encodeURIComponent(membershipId)}`,
    {
      method: "PATCH",
      body,
      headers: scopeHeaders(schoolId),
    },
  );
}

export function withdrawActivityMember(
  activityId,
  membershipId,
  { schoolId } = {},
) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.withdrawMember(activityId, membershipId),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/members/${encodeURIComponent(membershipId)}`,
    {
      method: "DELETE",
      headers: scopeHeaders(schoolId),
    },
  );
}

export function createActivitySession(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.createSession(activityId, body),
    );
  }
  return request(`/activities/${encodeURIComponent(activityId)}/sessions`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function deleteActivitySession(activityId, sessionId, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.deleteSession(activityId, sessionId),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/sessions/${encodeURIComponent(sessionId)}`,
    {
      method: "DELETE",
      headers: scopeHeaders(schoolId),
    },
  );
}

export function getSessionAttendance(sessionId, { schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.getSessionAttendance(sessionId),
    () =>
      request(`/sessions/${encodeURIComponent(sessionId)}/attendance`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function recordSessionAttendance(sessionId, records, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.recordSessionAttendance(sessionId, { records }),
    );
  }
  return request(`/sessions/${encodeURIComponent(sessionId)}/attendance`, {
    method: "PUT",
    body: { records },
    headers: scopeHeaders(schoolId),
  });
}

export function createActivityEvent(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.createEvent(activityId, body),
    );
  }
  return request(`/activities/${encodeURIComponent(activityId)}/events`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateActivityEvent(
  activityId,
  eventId,
  body,
  { schoolId } = {},
) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.updateEvent(activityId, eventId, body),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: "PATCH",
      body,
      headers: scopeHeaders(schoolId),
    },
  );
}

export function deleteActivityEvent(activityId, eventId, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.deleteEvent(activityId, eventId),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/events/${encodeURIComponent(eventId)}`,
    {
      method: "DELETE",
      headers: scopeHeaders(schoolId),
    },
  );
}

export function notifyActivityEvent(activityId, eventId, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.notifyEvent(activityId, eventId),
    );
  }
  return request(
    `/activities/${encodeURIComponent(activityId)}/events/${encodeURIComponent(eventId)}/notify`,
    {
      method: "POST",
      headers: scopeHeaders(schoolId),
    },
  );
}

export function listEventParticipants(eventId, { schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.listEventParticipants(eventId),
    () =>
      request(`/events/${encodeURIComponent(eventId)}/participants`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function addEventParticipant(eventId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.addEventParticipant(eventId, body),
    );
  }
  return request(`/events/${encodeURIComponent(eventId)}/participants`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function updateEventParticipant(
  eventId,
  participantId,
  body,
  { schoolId } = {},
) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.updateEventParticipant(
        eventId,
        participantId,
        body,
      ),
    );
  }
  return request(
    `/events/${encodeURIComponent(eventId)}/participants/${encodeURIComponent(participantId)}`,
    {
      method: "PATCH",
      body,
      headers: scopeHeaders(schoolId),
    },
  );
}

export function removeEventParticipant(
  eventId,
  participantId,
  { schoolId } = {},
) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.removeEventParticipant(eventId, participantId),
    );
  }
  return request(
    `/events/${encodeURIComponent(eventId)}/participants/${encodeURIComponent(participantId)}`,
    {
      method: "DELETE",
      headers: scopeHeaders(schoolId),
    },
  );
}

export function createActivityAchievement(activityId, body, { schoolId } = {}) {
  if (isDevMockSessionActive()) {
    return mockAsync(() =>
      devMockCocurricularApi.createActivityAchievement(activityId, body),
    );
  }
  return request(`/activities/${encodeURIComponent(activityId)}/achievements`, {
    method: "POST",
    body,
    headers: scopeHeaders(schoolId),
  });
}

export function getStudentActivities(studentId, { schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.getStudentActivities(studentId),
    () =>
      request(`/students/${encodeURIComponent(studentId)}/activities`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function listParentChildren({ schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.listParentChildren(),
    () =>
      request("/parent/children", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getParentChildActivities(studentId, { schoolId, signal } = {}) {
  return withFallback(
    () => devMockCocurricularApi.getParentChildActivities(studentId),
    () =>
      request(`/parent/children/${encodeURIComponent(studentId)}/activities`, {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}

export function getCocurricularReports(
  { schoolId, termId, activityId, classLevelId } = {},
  { signal } = {},
) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (activityId) params.set("activityId", activityId);
  if (classLevelId) params.set("classLevelId", classLevelId);
  const query = params.toString();

  return withFallback(
    () =>
      devMockCocurricularApi.getReports({ termId, activityId, classLevelId }),
    () =>
      request(query ? `/reports/cocurricular?${query}` : "/reports/cocurricular", {
        headers: scopeHeaders(schoolId),
        signal,
      }),
  );
}
