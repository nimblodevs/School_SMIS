export const schoolQueryKeys = {
  all: ["schools"],
  directoryPrefix: ["schools", "directory"],
  directory: (scope, filters) => ["schools", "directory", scope, filters],
  detail: (schoolId) => ["schools", "detail", schoolId],
  current: (schoolId) => ["schools", "current", schoolId],
  overview: (schoolId, branchId = "all") => [
    "schools",
    "overview",
    schoolId,
    branchId || "all",
  ],
  events: (schoolId, filters = {}) => [
    "schools",
    "events",
    schoolId,
    filters,
  ],
  branches: (schoolId) => ["schools", schoolId, "branches"],
};
