import { fetchWithSessionRefresh } from "./apiRequest.js";
// TODO(dev-mock): remove after development
import { devMockTimetableApi } from "../dev/devMockData.js";
import {
  isDevMockEnabled,
  isDevMockSessionActive,
} from "../dev/devMockState.js";

const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || "/api/v1";

function buildApiError(result, status) {
  const err = new Error(
    result?.error?.message || `Timetable request failed with status ${status}.`,
  );
  err.status = status;
  err.code = result?.error?.code || null;
  err.details = result?.error?.details || null;
  return err;
}

async function requestTimetable(
  path,
  { method = "GET", schoolId, body, signal, mockFallback } = {},
) {
  if (isDevMockSessionActive() && mockFallback) {
    return mockFallback();
  }

  let response;
  try {
    response = await fetchWithSessionRefresh(`${apiBaseUrl}${path}`, {
      method,
      credentials: "include",
      headers: {
        ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(schoolId ? { "x-school-id": schoolId } : {}),
      },
      ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
      ...(signal ? { signal } : {}),
    });
  } catch (error) {
    if (error?.name === "AbortError") throw error;
    if (isDevMockEnabled() && mockFallback) {
      return mockFallback();
    }
    throw new Error(
      "Cannot connect to the School SMIS API. Check that the API server is running.",
      { cause: error },
    );
  }

  const contentType = response.headers.get("content-type") || "";
  const result = contentType.includes("application/json")
    ? await response.json()
    : null;

  if (!response.ok) {
    if (isDevMockEnabled() && response.status >= 500 && mockFallback) {
      return mockFallback();
    }
    throw buildApiError(result, response.status);
  }

  return result?.data;
}

export function getTimetableMeta({ schoolId, actor } = {}) {
  return requestTimetable("/timetable/meta", {
    schoolId,
    mockFallback: () => devMockTimetableApi.getMeta({ actor }),
  });
}

export function updateTimetableSettings(payload, { schoolId } = {}) {
  return requestTimetable("/timetable/settings", {
    method: "PUT",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.updateSettings(payload),
  });
}

export function listTimetablePeriods({ schoolId } = {}) {
  return requestTimetable("/timetable/periods", {
    schoolId,
    mockFallback: () => devMockTimetableApi.listPeriods(),
  });
}

export function createTimetablePeriod(payload, { schoolId } = {}) {
  return requestTimetable("/timetable/periods", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.createPeriod(payload),
  });
}

export function updateTimetablePeriod(id, payload, { schoolId } = {}) {
  return requestTimetable(`/timetable/periods/${id}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.updatePeriod(id, payload),
  });
}

export function deleteTimetablePeriod(id, { schoolId } = {}) {
  return requestTimetable(`/timetable/periods/${id}`, {
    method: "DELETE",
    schoolId,
    mockFallback: () => devMockTimetableApi.deletePeriod(id),
  });
}

export function listTimetableRooms({ schoolId } = {}) {
  return requestTimetable("/timetable/rooms", {
    schoolId,
    mockFallback: () => devMockTimetableApi.listRooms(),
  });
}

export function createTimetableRoom(payload, { schoolId } = {}) {
  return requestTimetable("/timetable/rooms", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.createRoom(payload),
  });
}

export function updateTimetableRoom(id, payload, { schoolId } = {}) {
  return requestTimetable(`/timetable/rooms/${id}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.updateRoom(id, payload),
  });
}

export function deleteTimetableRoom(id, { schoolId } = {}) {
  return requestTimetable(`/timetable/rooms/${id}`, {
    method: "DELETE",
    schoolId,
    mockFallback: () => devMockTimetableApi.deleteRoom(id),
  });
}

export function listSubjectAllocations({ schoolId, termId, streamId, teacherId, versionId } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (streamId) params.set("streamId", streamId);
  if (teacherId) params.set("teacherId", teacherId);
  if (versionId) params.set("versionId", versionId);
  const query = params.toString();
  return requestTimetable(`/timetable/allocations${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockTimetableApi.listAllocations({ termId, streamId, teacherId, versionId }),
  });
}

export function createSubjectAllocation(payload, { schoolId } = {}) {
  return requestTimetable("/timetable/allocations", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.createAllocation(payload),
  });
}

export function updateSubjectAllocation(id, payload, { schoolId } = {}) {
  return requestTimetable(`/timetable/allocations/${id}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.updateAllocation(id, payload),
  });
}

export function deleteSubjectAllocation(id, { schoolId } = {}) {
  return requestTimetable(`/timetable/allocations/${id}`, {
    method: "DELETE",
    schoolId,
    mockFallback: () => devMockTimetableApi.deleteAllocation(id),
  });
}

export function copySubjectAllocationsFromTerm(payload, { schoolId } = {}) {
  return requestTimetable("/timetable/allocations/copy-from-term", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.copyAllocations(payload),
  });
}

export function listTeacherAvailabilities({ schoolId, actor, termId, teacherId } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (teacherId) params.set("teacherId", teacherId);
  const query = params.toString();
  return requestTimetable(`/timetable/availability${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockTimetableApi.listAvailabilities({ actor, termId, teacherId }),
  });
}

export function saveTeacherAvailability(payload, { schoolId, actor } = {}) {
  return requestTimetable("/timetable/availability", {
    method: "PUT",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.upsertAvailability(payload, { actor }),
  });
}

export function reviewTeacherAvailability(id, payload, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/availability/${id}/approve`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockTimetableApi.reviewAvailability(id, payload, { actor }),
  });
}

export function listTimetableVersions({ schoolId, termId } = {}) {
  const query = termId ? `?termId=${encodeURIComponent(termId)}` : "";
  return requestTimetable(`/timetable/versions${query}`, {
    schoolId,
    mockFallback: () => devMockTimetableApi.listVersions({ termId }),
  });
}

export function createTimetableVersion(payload, { schoolId, actor } = {}) {
  return requestTimetable("/timetable/versions", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.createVersion(payload, { actor }),
  });
}

export function cloneTimetableVersion(versionId, payload = {}, { schoolId } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/clone`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.cloneVersion(versionId, payload),
  });
}

export function archiveTimetableVersion(versionId, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/archive`, {
    method: "POST",
    schoolId,
    body: {},
    mockFallback: () => devMockTimetableApi.archiveVersion(versionId, { actor }),
  });
}

export function validateTimetableVersionApi(versionId, { schoolId } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/validate`, {
    method: "POST",
    schoolId,
    body: {},
    mockFallback: () => devMockTimetableApi.validateVersion(versionId),
  });
}

export function publishTimetableVersion(versionId, payload = {}, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/publish`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockTimetableApi.publishVersion(versionId, payload, { actor }),
  });
}

export function listTimetableEntries(versionId, { schoolId, streamId, teacherId, roomId } = {}) {
  const params = new URLSearchParams();
  if (streamId) params.set("streamId", streamId);
  if (teacherId) params.set("teacherId", teacherId);
  if (roomId) params.set("roomId", roomId);
  const query = params.toString();
  return requestTimetable(
    `/timetable/versions/${versionId}/entries${query ? `?${query}` : ""}`,
    {
      schoolId,
      mockFallback: () =>
        devMockTimetableApi.listEntries(versionId, { streamId, teacherId, roomId }),
    },
  );
}

export function checkTimetablePlacement(versionId, payload, { schoolId } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/entries/check`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.checkPlacement(versionId, payload),
  });
}

export function createTimetableEntry(versionId, payload, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/entries`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.createEntry(versionId, payload, { actor }),
  });
}

export function updateTimetableEntry(versionId, entryId, payload, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/entries/${entryId}`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockTimetableApi.updateEntry(versionId, entryId, payload, { actor }),
  });
}

export function swapTimetableEntries(versionId, payload, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/entries/swap`, {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.swapEntries(versionId, payload, { actor }),
  });
}

export function lockTimetableEntry(versionId, entryId, payload, { schoolId, actor } = {}) {
  return requestTimetable(`/timetable/versions/${versionId}/entries/${entryId}/lock`, {
    method: "PATCH",
    schoolId,
    body: payload,
    mockFallback: () =>
      devMockTimetableApi.lockEntry(versionId, entryId, payload, { actor }),
  });
}

export function deleteTimetableEntry(versionId, entryId, { schoolId, reason, actor } = {}) {
  const query = reason ? `?reason=${encodeURIComponent(reason)}` : "";
  return requestTimetable(`/timetable/versions/${versionId}/entries/${entryId}${query}`, {
    method: "DELETE",
    schoolId,
    body: reason ? { reason } : undefined,
    mockFallback: () =>
      devMockTimetableApi.deleteEntry(versionId, entryId, { reason }, { actor }),
  });
}

export function getTimetableEntityView(viewType, targetId, { schoolId, termId, versionId } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (versionId) params.set("versionId", versionId);
  const query = params.toString();
  return requestTimetable(`/timetable/views/${viewType}/${targetId}${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () =>
      devMockTimetableApi.getEntityView(viewType, targetId, { termId, versionId }),
  });
}

export function getMyTimetable({ schoolId, actor, termId } = {}) {
  const query = termId ? `?termId=${encodeURIComponent(termId)}` : "";
  return requestTimetable(`/timetable/my-timetable${query}`, {
    schoolId,
    mockFallback: () => devMockTimetableApi.getMyTimetable({ actor, termId }),
  });
}

export function getParentChildTimetable(studentId, { schoolId, actor, termId } = {}) {
  const query = termId ? `?termId=${encodeURIComponent(termId)}` : "";
  return requestTimetable(`/parent/children/${studentId}/timetable${query}`, {
    schoolId,
    mockFallback: () =>
      devMockTimetableApi.getParentChildTimetable(studentId, { actor, termId }),
  });
}

export function listTimetableSubstitutions({ schoolId, date, versionId } = {}) {
  const params = new URLSearchParams();
  if (date) params.set("date", date);
  if (versionId) params.set("versionId", versionId);
  const query = params.toString();
  return requestTimetable(`/timetable/substitutions${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () => devMockTimetableApi.listSubstitutions({ date, versionId }),
  });
}

export function assignTimetableSubstitution(payload, { schoolId, actor } = {}) {
  return requestTimetable("/timetable/substitutions", {
    method: "POST",
    schoolId,
    body: payload,
    mockFallback: () => devMockTimetableApi.assignSubstitution(payload, { actor }),
  });
}

export function listTimetableChangeLogs({ schoolId, versionId } = {}) {
  const query = versionId ? `?versionId=${encodeURIComponent(versionId)}` : "";
  return requestTimetable(`/timetable/changes${query}`, {
    schoolId,
    mockFallback: () => devMockTimetableApi.listChangeLogs({ versionId }),
  });
}

export function getTimetableReports({ schoolId, termId, versionId } = {}) {
  const params = new URLSearchParams();
  if (termId) params.set("termId", termId);
  if (versionId) params.set("versionId", versionId);
  const query = params.toString();
  return requestTimetable(`/reports/timetable${query ? `?${query}` : ""}`, {
    schoolId,
    mockFallback: () => devMockTimetableApi.getReports({ termId, versionId }),
  });
}

export async function exportTimetableFile(
  versionId,
  { format = "csv", streamId, teacherId, roomId, schoolId } = {},
) {
  if (isDevMockSessionActive()) {
    const content =
      format === "html"
        ? devMockTimetableApi.exportVersionHtml(versionId, { streamId, teacherId, roomId })
        : devMockTimetableApi.exportVersionCsv(versionId, { streamId, teacherId, roomId });
    return {
      content,
      filename: `timetable-${versionId}.${format === "html" ? "html" : "csv"}`,
      mimeType: format === "html" ? "text/html;charset=utf-8" : "text/csv;charset=utf-8",
    };
  }

  const params = new URLSearchParams({ format });
  if (streamId) params.set("streamId", streamId);
  if (teacherId) params.set("teacherId", teacherId);
  if (roomId) params.set("roomId", roomId);

  try {
    const response = await fetchWithSessionRefresh(
      `${apiBaseUrl}/timetable/versions/${versionId}/export?${params.toString()}`,
      {
        credentials: "include",
        headers: schoolId ? { "x-school-id": schoolId } : {},
      },
    );
    if (!response.ok) {
      throw new Error(`Export failed with status ${response.status}.`);
    }
    const content = await response.text();
    return {
      content,
      filename: `timetable-${versionId}.${format === "html" ? "html" : "csv"}`,
      mimeType: format === "html" ? "text/html;charset=utf-8" : "text/csv;charset=utf-8",
    };
  } catch (error) {
    if (isDevMockEnabled()) {
      const content =
        format === "html"
          ? devMockTimetableApi.exportVersionHtml(versionId, { streamId, teacherId, roomId })
          : devMockTimetableApi.exportVersionCsv(versionId, { streamId, teacherId, roomId });
      return {
        content,
        filename: `timetable-${versionId}.${format === "html" ? "html" : "csv"}`,
        mimeType: format === "html" ? "text/html;charset=utf-8" : "text/csv;charset=utf-8",
      };
    }
    throw error;
  }
}
