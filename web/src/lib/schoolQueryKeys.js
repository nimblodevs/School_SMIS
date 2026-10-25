export const schoolQueryKeys = {
  all: ["schools"],
  directoryPrefix: ["schools", "directory"],
  directory: (scope, filters) => ["schools", "directory", scope, filters],
  detail: (schoolId) => ["schools", "detail", schoolId],
  current: (schoolId) => ["schools", "current", schoolId],
  overview: (schoolId) => ["schools", "overview", schoolId],
  branches: (schoolId) => ["schools", schoolId, "branches"],
};
