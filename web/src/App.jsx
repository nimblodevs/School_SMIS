import { Component, Suspense } from "react";
import {
  Navigate,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell.jsx";
import { RequireAuth } from "./components/Auth/RequireAuth.jsx";
import { AuthServiceError } from "./components/Auth/AuthServiceError.jsx";
import { LoadingState } from "./components/ui/LoadingState.jsx";
import { canAccessAllPagesInDevelopment } from "./lib/developmentPageAccess.js";
import { lazyWithRetry } from "./lib/lazyWithRetry.js";
import { useAuth } from "./lib/useAuth.js";

class RouteErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false };
  }

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="grid min-h-screen place-items-center bg-page px-4 py-10">
          <div className="w-full max-w-md rounded-3xl border border-line bg-white p-6 text-center shadow-sm sm:p-8">
            <h1 className="text-lg font-semibold text-deep">
              Unable to load this page
            </h1>
            <p className="mt-2 text-sm leading-6 text-muted">
              A newer version of the app may be available or your connection was
              interrupted. Reload the page to continue.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-5 inline-flex min-h-11 items-center justify-center rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition-colors hover:bg-forest-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none"
            >
              Reload page
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}

const ChangePasswordPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/ChangePasswordPage.jsx").then((module) => ({
      default: module.ChangePasswordPage,
    })),
  "ChangePasswordPage",
);
const ForgotPasswordPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/ForgotPasswordPage.jsx").then((module) => ({
      default: module.ForgotPasswordPage,
    })),
  "ForgotPasswordPage",
);
const LoginPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/LoginPage.jsx").then((module) => ({
      default: module.LoginPage,
    })),
  "LoginPage",
);
const ResendOtpPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/ResendOtpPage.jsx").then((module) => ({
      default: module.ResendOtpPage,
    })),
  "ResendOtpPage",
);
const ResetPasswordPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/ResetPasswordPage.jsx").then((module) => ({
      default: module.ResetPasswordPage,
    })),
  "ResetPasswordPage",
);
const VerifyOtpPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/VerifyOtpPage.jsx").then((module) => ({
      default: module.VerifyOtpPage,
    })),
  "VerifyOtpPage",
);
const VerifyLoginOtpPage = lazyWithRetry(
  () =>
    import("./feature/auth/pages/VerifyLoginOtpPage.jsx").then((module) => ({
      default: module.VerifyLoginOtpPage,
    })),
  "VerifyLoginOtpPage",
);
const SchoolOnboardingPage = lazyWithRetry(
  () =>
    import("./feature/school/SchoolOnboardingPage.jsx").then((module) => ({
      default: module.SchoolOnboardingPage,
    })),
  "SchoolOnboardingPage",
);
const NotFoundPage = lazyWithRetry(
  () =>
    import("./pages/NotFoundPage.jsx").then((module) => ({
      default: module.NotFoundPage,
    })),
  "NotFoundPage",
);
const LandingPage = lazyWithRetry(
  () =>
    import("./pages/LandingPage.jsx").then((module) => ({
      default: module.LandingPage,
    })),
  "LandingPage",
);
const DashboardOverviewPage = lazyWithRetry(
  () =>
    import("./pages/DashboardOverviewPage.jsx").then((module) => ({
      default: module.DashboardOverviewPage,
    })),
  "DashboardOverviewPage",
);
const SystemUserDashboardPage = lazyWithRetry(
  () =>
    import("./pages/SystemUserDashboardPages.jsx").then((module) => ({
      default: module.SystemUserDashboardPage,
    })),
  "SystemUserDashboardPage",
);
const SchoolCalendarPage = lazyWithRetry(
  () =>
    import("./feature/calendar/SchoolCalendarPage.jsx").then((module) => ({
      default: module.SchoolCalendarPage,
    })),
  "SchoolCalendarPage",
);
const DocumentPreviewPage = lazyWithRetry(
  () =>
    import("./pages/DocumentPreviewPage.jsx").then((module) => ({
      default: module.DocumentPreviewPage,
    })),
  "DocumentPreviewPage",
);
const FeesPaymentsPage = lazyWithRetry(
  () =>
    import("./feature/finance/FeesPaymentsPage.jsx").then((module) => ({
      default: module.FeesPaymentsPage,
    })),
  "FeesPaymentsPage",
);
const FeesPaymentsHistoryPage = lazyWithRetry(
  () =>
    import("./feature/finance/FeesPaymentsPage.jsx").then((module) => ({
      default: module.FeesPaymentsHistoryPage,
    })),
  "FeesPaymentsHistoryPage",
);
const SchoolProfilePage = lazyWithRetry(
  () =>
    import("./feature/school/SchoolProfilePage.jsx").then((module) => ({
      default: module.SchoolProfilePage,
    })),
  "SchoolProfilePage",
);
const SchoolProfileViewPage = lazyWithRetry(
  () =>
    import("./feature/school/SchoolProfileViewPage.jsx").then((module) => ({
      default: module.SchoolProfileViewPage,
    })),
  "SchoolProfileViewPage",
);
const SchoolDirectoryPage = lazyWithRetry(
  () =>
    import("./feature/school/SchoolDirectoryPage.jsx").then((module) => ({
      default: module.SchoolDirectoryPage,
    })),
  "SchoolDirectoryPage",
);
const UserProfilePage = lazyWithRetry(
  () =>
    import("./feature/user/UserProfilePage.jsx").then((module) => ({
      default: module.UserProfilePage,
    })),
  "UserProfilePage",
);
const UserDirectoryPage = lazyWithRetry(
  () =>
    import("./feature/user/UserDirectoryPage.jsx").then((module) => ({
      default: module.UserDirectoryPage,
    })),
  "UserDirectoryPage",
);
const UserDetailsPage = lazyWithRetry(
  () =>
    import("./feature/user/UserDetailsPage.jsx").then((module) => ({
      default: module.UserDetailsPage,
    })),
  "UserDetailsPage",
);
const StudentParentDirectoryPage = lazyWithRetry(
  () =>
    import("./feature/user/StudentParentDirectoryPage.jsx").then((module) => ({
      default: module.StudentParentDirectoryPage,
    })),
  "StudentParentDirectoryPage",
);
const AdmissionsPage = lazyWithRetry(
  () =>
    import("./feature/admissions/AdmissionsPage.jsx").then((module) => ({
      default: module.AdmissionsPage,
    })),
  "AdmissionsPage",
);
const AcademicsPage = lazyWithRetry(
  () =>
    import("./feature/admissions/AcademicsPage.jsx").then((module) => ({
      default: module.AcademicsPage,
    })),
  "AcademicsPage",
);
const AuditLogsPage = lazyWithRetry(
  () =>
    import("./feature/user/AuditLogsPage.jsx").then((module) => ({
      default: module.AuditLogsPage,
    })),
  "AuditLogsPage",
);
const StudentsPage = lazyWithRetry(
  () =>
    import("./feature/student/StudentsPage.jsx").then((module) => ({
      default: module.StudentsPage,
    })),
  "StudentsPage",
);
const TransportPage = lazyWithRetry(
  () =>
    import("./feature/student/TransportPage.jsx").then((module) => ({
      default: module.TransportPage,
    })),
  "TransportPage",
);
const TransportManagePage = lazyWithRetry(
  () =>
    import("./feature/student/TransportManagePage.jsx").then((module) => ({
      default: module.TransportManagePage,
    })),
  "TransportManagePage",
);
const StudentDetailsPage = lazyWithRetry(
  () =>
    import("./feature/student/StudentDetailsPage.jsx").then((module) => ({
      default: module.StudentDetailsPage,
    })),
  "StudentDetailsPage",
);
const ParentDetailsPage = lazyWithRetry(
  () =>
    import("./feature/user/ParentDetailsPage.jsx").then((module) => ({
      default: module.ParentDetailsPage,
    })),
  "ParentDetailsPage",
);
const LibraryPage = lazyWithRetry(
  () =>
    import("./feature/library/LibraryPage.jsx").then((module) => ({
      default: module.LibraryPage,
    })),
  "LibraryPage",
);
const LibraryBookFormPage = lazyWithRetry(
  () =>
    import("./feature/library/LibraryBookFormPage.jsx").then((module) => ({
      default: module.LibraryBookFormPage,
    })),
  "LibraryBookFormPage",
);
const LibraryIssueBookPage = lazyWithRetry(
  () =>
    import("./feature/library/LibraryIssueBookPage.jsx").then((module) => ({
      default: module.LibraryIssueBookPage,
    })),
  "LibraryIssueBookPage",
);
const CocurricularPage = lazyWithRetry(
  () =>
    import("./feature/cocurricular/CocurricularPage.jsx").then((module) => ({
      default: module.CocurricularPage,
    })),
  "CocurricularPage",
);
const CocurricularPatronPage = lazyWithRetry(
  () =>
    import("./feature/cocurricular/CocurricularPatronPage.jsx").then(
      (module) => ({
        default: module.CocurricularPatronPage,
      }),
    ),
  "CocurricularPatronPage",
);
const CocurricularReportsPage = lazyWithRetry(
  () =>
    import("./feature/cocurricular/CocurricularReportsPage.jsx").then(
      (module) => ({
        default: module.CocurricularReportsPage,
      }),
    ),
  "CocurricularReportsPage",
);
const ActivityDetailPage = lazyWithRetry(
  () =>
    import("./feature/cocurricular/ActivityDetailPage.jsx").then((module) => ({
      default: module.ActivityDetailPage,
    })),
  "ActivityDetailPage",
);
const VisitorsPage = lazyWithRetry(
  () =>
    import("./feature/visitors/VisitorsPage.jsx").then((module) => ({
      default: module.VisitorsPage,
    })),
  "VisitorsPage",
);
const TransitionsPage = lazyWithRetry(
  () =>
    import("./feature/transitions/TransitionsPage.jsx").then((module) => ({
      default: module.TransitionsPage,
    })),
  "TransitionsPage",
);
const DocumentVerifyPage = lazyWithRetry(
  () =>
    import("./feature/transitions/DocumentVerifyPage.jsx").then((module) => ({
      default: module.DocumentVerifyPage,
    })),
  "DocumentVerifyPage",
);
const AttendancePage = lazyWithRetry(
  () =>
    import("./feature/attendance/AttendancePage.jsx").then((module) => ({
      default: module.AttendancePage,
    })),
  "AttendancePage",
);
const TimetablePage = lazyWithRetry(
  () =>
    import("./feature/timetable/TimetablePage.jsx").then((module) => ({
      default: module.TimetablePage,
    })),
  "TimetablePage",
);
const StaffPage = lazyWithRetry(
  () =>
    import("./feature/staff/StaffPage.jsx").then((module) => ({
      default: module.StaffPage,
    })),
  "StaffPage",
);
const StaffProfilePage = lazyWithRetry(
  () =>
    import("./feature/staff/StaffProfilePage.jsx").then((module) => ({
      default: module.StaffProfilePage,
    })),
  "StaffProfilePage",
);

function OnboardingShell() {
  return (
    <AppShell onboardingOnly>
      <SchoolOnboardingPage />
    </AppShell>
  );
}

function OnboardingRoute() {
  const user = useAuth((state) => state.user);
  const isLoading = useAuth((state) => state.isLoading);
  const initializationError = useAuth((state) => state.initializationError);
  const retryInitialization = useAuth((state) => state.retryInitialization);

  if (isLoading) {
    return <LoadingState label="Checking your session…" fullScreen />;
  }

  if (initializationError) {
    return (
      <AuthServiceError
        message={initializationError}
        onRetry={() => void retryInitialization()}
      />
    );
  }

  if (
    user &&
    user.role !== "SUPER_ADMIN" &&
    !canAccessAllPagesInDevelopment(user)
  ) {
    return <Navigate to="/overview" replace />;
  }

  return <OnboardingShell />;
}

function RoleDashboardRoute() {
  const { role } = useParams();
  const user = useAuth((state) => state.user);
  const normalizedRole = String(role || user?.role || "ADMIN").toUpperCase();
  const supportedRoles = [
    "SUPER_ADMIN",
    "ADMIN",
    "BRANCH_ADMIN",
    "MANAGER",
    "TEACHER",
    "STAFF",
    "BURSAR",
    "PARENT",
    "STUDENT",
  ];

  return supportedRoles.includes(normalizedRole) ? (
    <SystemUserDashboardPage role={normalizedRole} />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function SchoolDirectoryRoute() {
  const user = useAuth((state) => state.user);
  const canViewDirectory =
    canAccessAllPagesInDevelopment(user) ||
    user?.role === "SUPER_ADMIN" ||
    (user?.role === "ADMIN" && Boolean(user.schoolId));

  return canViewDirectory ? (
    <SchoolDirectoryPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function SchoolProfileViewRoute() {
  const user = useAuth((state) => state.user);
  const [searchParams] = useSearchParams();
  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const hasDevelopmentPageAccess = canAccessAllPagesInDevelopment(user);
  const selectedSchoolId = isPlatformAdmin
    ? searchParams.get("schoolId") ||
      window.sessionStorage.getItem("schoolSmisSupportSchoolId")
    : user?.schoolId;

  if (user?.role === "ADMIN" && user.schoolId) {
    return <SchoolProfileViewPage />;
  }
  if ((isPlatformAdmin || hasDevelopmentPageAccess) && selectedSchoolId) {
    return <SchoolProfileViewPage schoolId={selectedSchoolId} />;
  }
  return <Navigate to="/school/directory" replace />;
}

function SchoolUpdateRoute() {
  const user = useAuth((state) => state.user);
  const [searchParams] = useSearchParams();
  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const selectedSchoolId =
    searchParams.get("schoolId") ||
    user?.schoolId ||
    (isPlatformAdmin
      ? window.sessionStorage.getItem("schoolSmisSupportSchoolId")
      : null);
  const canUpdateSchool =
    (canAccessAllPagesInDevelopment(user) && Boolean(selectedSchoolId)) ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (isPlatformAdmin && Boolean(selectedSchoolId));

  return canUpdateSchool ? (
    <SchoolProfilePage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function UserDirectoryRoute() {
  const user = useAuth((state) => state.user);
  const canManageUsers =
    canAccessAllPagesInDevelopment(user) ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (user?.role === "BRANCH_ADMIN" &&
      Boolean(user.schoolId && user.branchId)) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated);

  return canManageUsers ? (
    <UserDirectoryPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function UserDetailsRoute() {
  const user = useAuth((state) => state.user);
  const [searchParams] = useSearchParams();
  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const canManageUsers =
    canAccessAllPagesInDevelopment(user) ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (user?.role === "BRANCH_ADMIN" &&
      Boolean(user.schoolId && user.branchId)) ||
    isPlatformAdmin;
  const schoolId = isPlatformAdmin
    ? searchParams.get("schoolId") ||
      window.sessionStorage.getItem("schoolSmisSupportSchoolId")
    : user?.schoolId;

  return canManageUsers && schoolId ? (
    <UserDetailsPage schoolId={schoolId} />
  ) : (
    <Navigate to="/users" replace />
  );
}

function PeopleDirectoryRoute({ type }) {
  const user = useAuth((state) => state.user);
  const canManageUsers =
    canAccessAllPagesInDevelopment(user) ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (type === "STUDENT" &&
      user?.role === "BRANCH_ADMIN" &&
      Boolean(user.schoolId && user.branchId)) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated);

  return canManageUsers ? (
    <StudentParentDirectoryPage type={type} />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function ParentDetailsRoute() {
  const user = useAuth((state) => state.user);
  const canViewParents =
    canAccessAllPagesInDevelopment(user) ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated);

  return canViewParents ? (
    <ParentDetailsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function AuditLogsRoute() {
  const user = useAuth((state) => state.user);
  const canReadAuditLogs =
    canAccessAllPagesInDevelopment(user) ||
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated);

  return canReadAuditLogs ? (
    <AuditLogsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function AdmissionsRoute() {
  const user = useAuth((state) => state.user);
  const canReadApplications =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER"].includes(
      user?.role,
    ) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));

  return canReadApplications ? (
    <AdmissionsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function AcademicsRoute({ section }) {
  const user = useAuth((state) => state.user);
  const canManageAcademics =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));

  return canManageAcademics ? (
    <AcademicsPage section={section} />
  ) : (
    <Navigate to="/admissions" replace />
  );
}

function StudentsRoute() {
  const user = useAuth((state) => state.user);
  const canManageStudents =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));

  return canManageStudents ? (
    <StudentsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function FeesRoute({ payments = false }) {
  const user = useAuth((state) => state.user);
  const canAccessFees =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "SUPER_ADMIN", "MANAGER", "BURSAR"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("FEES"));

  if (!canAccessFees) return <Navigate to="/overview" replace />;
  return payments ? <FeesPaymentsHistoryPage /> : <FeesPaymentsPage />;
}

function StudentDetailsRoute() {
  const user = useAuth((state) => state.user);
  const canManageStudents =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));

  return canManageStudents ? (
    <StudentDetailsPage />
  ) : (
    <Navigate to="/students" replace />
  );
}

function TransportRoute() {
  const user = useAuth((state) => state.user);
  const canManageStudents =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));

  return canManageStudents ? (
    <TransportPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function TransportManageRoute() {
  const user = useAuth((state) => state.user);
  const canManageStudents =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS"));

  return canManageStudents ? (
    <TransportManagePage />
  ) : (
    <Navigate to="/transport" replace />
  );
}

function LibraryRoute() {
  const user = useAuth((state) => state.user);
  const canAccessLibrary =
    canAccessAllPagesInDevelopment(user) ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "STUDENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("LIBRARY"));

  return canAccessLibrary ? (
    <LibraryPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function LibraryManageRoute({ children }) {
  const user = useAuth((state) => state.user);
  const canManageLibrary =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("LIBRARY"));

  return canManageLibrary ? (
    children || <LibraryBookFormPage />
  ) : (
    <Navigate to="/library" replace />
  );
}

function CocurricularRoute({ section = "activities", detail = false }) {
  const user = useAuth((state) => state.user);
  const canAccessCocurricular =
    canAccessAllPagesInDevelopment(user) ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "STUDENT",
      "PARENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("COCURRICULAR"));

  if (!canAccessCocurricular) {
    return <Navigate to="/overview" replace />;
  }
  if (detail) {
    return <ActivityDetailPage />;
  }
  const isPortalRole =
    !canAccessAllPagesInDevelopment(user) &&
    ["STUDENT", "PARENT"].includes(user?.role);
  if (isPortalRole && section !== "activities") {
    return <Navigate to="/cocurricular" replace />;
  }
  if (section === "patron") {
    return <CocurricularPatronPage />;
  }
  if (section === "reports") {
    return <CocurricularReportsPage />;
  }
  return <CocurricularPage />;
}

function VisitorsRoute() {
  const user = useAuth((state) => state.user);
  const canAccessVisitors =
    canAccessAllPagesInDevelopment(user) ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "PARENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("VISITORS"));

  return canAccessVisitors ? (
    <VisitorsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function TransitionsRoute() {
  const user = useAuth((state) => state.user);
  const canAccessTransitions =
    canAccessAllPagesInDevelopment(user) ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "BURSAR",
      "PARENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STUDENT_TRANSITIONS"));

  return canAccessTransitions ? (
    <TransitionsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function AttendanceRoute() {
  const user = useAuth((state) => state.user);
  const canAccessAttendance =
    canAccessAllPagesInDevelopment(user) ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "PARENT",
      "STUDENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));

  return canAccessAttendance ? (
    <AttendancePage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function TimetableRoute() {
  const user = useAuth((state) => state.user);
  const canAccessTimetable =
    canAccessAllPagesInDevelopment(user) ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "TEACHER",
      "PARENT",
      "STUDENT",
    ].includes(user?.role) ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("TIMETABLE"));

  return canAccessTimetable ? (
    <TimetablePage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function StaffRoute({ view = "hub", detail = false }) {
  const user = useAuth((state) => state.user);
  const hasDevAccess = canAccessAllPagesInDevelopment(user);
  const isPortalRole =
    !hasDevAccess && ["STUDENT", "PARENT"].includes(user?.role);

  const canAccessStaff =
    hasDevAccess ||
    [
      "ADMIN",
      "SUPER_ADMIN",
      "BRANCH_ADMIN",
      "MANAGER",
      "BURSAR",
      "TEACHER",
      "STAFF",
      "PARENT",
      "STUDENT",
    ].includes(user?.role);

  if (!canAccessStaff) {
    return <Navigate to="/overview" replace />;
  }
  if (detail) {
    return isPortalRole ? (
      <Navigate to="/staff/directory" replace />
    ) : (
      <StaffProfilePage />
    );
  }
  if (view === "me" && isPortalRole) {
    return <Navigate to="/staff/directory" replace />;
  }
  return <StaffPage view={view} />;
}

function App() {
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;

  return (
    <RouteErrorBoundary>
      <Suspense fallback={null}>
        <Routes location={backgroundLocation || location}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/verify-document" element={<DocumentVerifyPage />} />
          <Route path="/auth">
            <Route index element={<Navigate to="login" replace />} />
            <Route path="login" element={<LoginPage />} />
            <Route
              path="register"
              element={<Navigate to="/onboarding" replace />}
            />
            <Route path="forgot-password" element={<ForgotPasswordPage />} />
            <Route path="verify-otp" element={<VerifyOtpPage />} />
            <Route path="verify-login-otp" element={<VerifyLoginOtpPage />} />
            <Route path="reset-password" element={<ResetPasswordPage />} />
            <Route
              path="change-password"
              element={
                <RequireAuth>
                  <ChangePasswordPage />
                </RequireAuth>
              }
            />
            <Route path="resend-otp" element={<ResendOtpPage />} />
          </Route>
          <Route path="/onboarding" element={<OnboardingRoute />} />
          <Route
            element={
              <RequireAuth>
                <AppShell />
              </RequireAuth>
            }
          >
            <Route path="/overview" element={<DashboardOverviewPage />} />
            <Route path="/calendar" element={<SchoolCalendarPage />} />
            <Route path="/dashboard/:role" element={<RoleDashboardRoute />} />
            <Route
              path="/documents/preview"
              element={<DocumentPreviewPage />}
            />
            <Route path="/fees" element={<FeesRoute />} />
            <Route path="/fees/payments" element={<FeesRoute payments />} />
            <Route path="/school/view" element={<SchoolProfileViewRoute />} />
            <Route path="/school/profile" element={<SchoolUpdateRoute />} />
            <Route path="/school/directory" element={<SchoolDirectoryRoute />} />
            <Route path="/users" element={<UserDirectoryRoute />} />
            <Route path="/users/:userId" element={<UserDetailsRoute />} />
            <Route
              path="/parents"
              element={<PeopleDirectoryRoute type="PARENT" />}
            />
            <Route
              path="/parents/details"
              element={<Navigate to="/parents" replace />}
            />
            <Route
              path="/parents/:parentId"
              element={<ParentDetailsRoute />}
            />
            <Route path="/students" element={<StudentsRoute />} />
            <Route
              path="/students/details"
              element={<Navigate to="/students" replace />}
            />
            <Route
              path="/students/:studentId"
              element={<StudentDetailsRoute />}
            />
            <Route path="/transport" element={<TransportRoute />} />
            <Route
              path="/transport/fleet"
              element={<TransportManageRoute />}
            />
            <Route
              path="/transport/manage"
              element={<Navigate to="/transport/fleet" replace />}
            />
            <Route path="/library" element={<LibraryRoute />} />
            <Route path="/library/new" element={<LibraryManageRoute />} />
            <Route
              path="/library/issue"
              element={
                <LibraryManageRoute>
                  <LibraryIssueBookPage />
                </LibraryManageRoute>
              }
            />
            <Route
              path="/library/books/:bookId/edit"
              element={<LibraryManageRoute />}
            />
            <Route
              path="/cocurricular"
              element={<CocurricularRoute section="activities" />}
            />
            <Route
              path="/cocurricular/patron"
              element={<CocurricularRoute section="patron" />}
            />
            <Route
              path="/cocurricular/reports"
              element={<CocurricularRoute section="reports" />}
            />
            <Route
              path="/cocurricular/:activityId"
              element={<CocurricularRoute detail />}
            />
            <Route path="/admissions" element={<AdmissionsRoute />} />
            <Route path="/admissions/new" element={<AdmissionsRoute />} />
            <Route
              path="/admissions/academics"
              element={<Navigate to="/admissions/academic-years" replace />}
            />
            <Route
              path="/admissions/academic-years"
              element={<AcademicsRoute section="years" />}
            />
            <Route
              path="/admissions/classes"
              element={<AcademicsRoute section="classes" />}
            />
            <Route path="/visitors" element={<VisitorsRoute />} />
            <Route path="/transitions" element={<TransitionsRoute />} />
            <Route path="/attendance" element={<AttendanceRoute />} />
            <Route path="/timetable" element={<TimetableRoute />} />
            <Route path="/staff" element={<StaffRoute view="hub" />} />
            <Route path="/staff/me" element={<StaffRoute view="me" />} />
            <Route
              path="/staff/directory"
              element={<StaffRoute view="directory" />}
            />
            <Route path="/staff/:staffId" element={<StaffRoute detail />} />
            <Route path="/audit-logs" element={<AuditLogsRoute />} />
            <Route path="/profile" element={<UserProfilePage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Route>
        </Routes>
        {backgroundLocation ? (
          <Routes>
            <Route
              path="/documents/preview"
              element={<DocumentPreviewPage />}
            />
          </Routes>
        ) : null}
      </Suspense>
    </RouteErrorBoundary>
  );
}

export default App;
