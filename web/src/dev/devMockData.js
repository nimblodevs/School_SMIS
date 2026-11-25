// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Central barrel for all School SMIS development mock datasets and stateful API handlers.

export { DEV_MOCK_USER, resetDevMockStore } from "./devMockStore.js";
export {
  devMockAuthApi,
  devMockSchoolApi,
  devMockUserApi,
} from "./devMockSchoolAndUsers.js";
export {
  devMockAcademicsApi,
  devMockAdmissionsApi,
  devMockStorageApi,
} from "./devMockAcademicsAndAdmissions.js";
export { devMockStudentsApi } from "./devMockStudentsAndTransport.js";
export { devMockFeesApi } from "./devMockFees.js";
export {
  devMockAttendanceApi,
  devMockAuditApi,
  devMockLibraryApi,
} from "./devMockLibraryAndAudit.js";
export { devMockAttendanceV2Api } from "./devMockAttendance.js";
export { devMockCocurricularApi } from "./devMockCocurricular.js";
export { devMockVisitorsApi } from "./devMockVisitors.js";
export { devMockTransitionsApi } from "./devMockTransitions.js";
export { devMockTimetableApi } from "./devMockTimetable.js";
export { devMockStaffApi } from "./devMockStaff.js";

import { devMockAdmissionsApi } from "./devMockAcademicsAndAdmissions.js";
import { devMockFeesApi } from "./devMockFees.js";
import { devMockStudentsApi } from "./devMockStudentsAndTransport.js";

export const devMockSecondaryApis = {
  feeSummary: (params) => devMockFeesApi.feeSummary(params),
  feeInvoices: (params) => devMockFeesApi.feeInvoices(params),
  feePayments: (params) => devMockFeesApi.feePayments(params),
  studentsList: (params) => devMockStudentsApi.listStudents(params || {}),
  admissionsSummary: () => devMockAdmissionsApi.summary(),
};
