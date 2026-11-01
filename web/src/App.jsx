import { lazy, Suspense } from "react";
import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { useSearchParams } from "react-router-dom";
import { AppShell } from "./components/layout/AppShell.jsx";
import { Footer } from "./components/layout/footer.jsx";
import { Navbar } from "./components/layout/navbar.jsx";
import { Sidebar } from "./components/layout/sidebar.jsx";
import { RequireAuth } from "./components/Auth/RequireAuth.jsx";
import { LoadingState } from "./components/ui/LoadingState.jsx";
import { canAccessAllPagesInDevelopment } from "./lib/developmentPageAccess.js";
import { useAuth } from "./lib/useAuth.js";

const ChangePasswordPage = lazy(() =>
  import("./feature/auth/pages/ChangePasswordPage.jsx").then((module) => ({
    default: module.ChangePasswordPage,
  })),
);
const ForgotPasswordPage = lazy(() =>
  import("./feature/auth/pages/ForgotPasswordPage.jsx").then((module) => ({
    default: module.ForgotPasswordPage,
  })),
);
const LoginPage = lazy(() =>
  import("./feature/auth/pages/LoginPage.jsx").then((module) => ({
    default: module.LoginPage,
  })),
);
const ResendOtpPage = lazy(() =>
  import("./feature/auth/pages/ResendOtpPage.jsx").then((module) => ({
    default: module.ResendOtpPage,
  })),
);
const ResetPasswordPage = lazy(() =>
  import("./feature/auth/pages/ResetPasswordPage.jsx").then((module) => ({
    default: module.ResetPasswordPage,
  })),
);
const VerifyOtpPage = lazy(() =>
  import("./feature/auth/pages/VerifyOtpPage.jsx").then((module) => ({
    default: module.VerifyOtpPage,
  })),
);
const VerifyLoginOtpPage = lazy(() =>
  import("./feature/auth/pages/VerifyLoginOtpPage.jsx").then((module) => ({
    default: module.VerifyLoginOtpPage,
  })),
);
const SchoolOnboardingPage = lazy(() =>
  import("./feature/school/SchoolOnboardingPage.jsx").then((module) => ({
    default: module.SchoolOnboardingPage,
  })),
);
const NotFoundPage = lazy(() =>
  import("./pages/NotFoundPage.jsx").then((module) => ({
    default: module.NotFoundPage,
  })),
);
const LandingPage = lazy(() =>
  import("./pages/LandingPage.jsx").then((module) => ({
    default: module.LandingPage,
  })),
);
const DashboardOverviewPage = lazy(() =>
  import("./pages/DashboardOverviewPage.jsx").then((module) => ({
    default: module.DashboardOverviewPage,
  })),
);
const DocumentPreviewPage = lazy(() =>
  import("./pages/DocumentPreviewPage.jsx").then((module) => ({
    default: module.DocumentPreviewPage,
  })),
);
const SchoolProfilePage = lazy(() =>
  import("./feature/school/SchoolProfilePage.jsx").then((module) => ({
    default: module.SchoolProfilePage,
  })),
);
const SchoolProfileViewPage = lazy(() =>
  import("./feature/school/SchoolProfileViewPage.jsx").then((module) => ({
    default: module.SchoolProfileViewPage,
  })),
);
const SchoolDirectoryPage = lazy(() =>
  import("./feature/school/SchoolDirectoryPage.jsx").then((module) => ({
    default: module.SchoolDirectoryPage,
  })),
);
const UserProfilePage = lazy(() =>
  import("./feature/user/UserProfilePage.jsx").then((module) => ({
    default: module.UserProfilePage,
  })),
);
const UserDirectoryPage = lazy(() =>
  import("./feature/user/UserDirectoryPage.jsx").then((module) => ({
    default: module.UserDirectoryPage,
  })),
);
const UserDetailsPage = lazy(() =>
  import("./feature/user/UserDetailsPage.jsx").then((module) => ({
    default: module.UserDetailsPage,
  })),
);
const StudentParentDirectoryPage = lazy(() =>
  import("./feature/user/StudentParentDirectoryPage.jsx").then((module) => ({
    default: module.StudentParentDirectoryPage,
  })),
);
const AdmissionsPage = lazy(() =>
  import("./feature/admissions/AdmissionsPage.jsx").then((module) => ({
    default: module.AdmissionsPage,
  })),
);
const AcademicsPage = lazy(() =>
  import("./feature/admissions/AcademicsPage.jsx").then((module) => ({
    default: module.AcademicsPage,
  })),
);
const AuditLogsPage = lazy(() =>
  import("./feature/user/AuditLogsPage.jsx").then((module) => ({
    default: module.AuditLogsPage,
  })),
);
const StudentsPage = lazy(() =>
  import("./feature/student/StudentsPage.jsx").then((module) => ({
    default: module.StudentsPage,
  })),
);
const StudentDetailsPage = lazy(() =>
  import("./feature/student/StudentDetailsPage.jsx").then((module) => ({
    default: module.StudentDetailsPage,
  })),
);
const ParentDetailsPage = lazy(() =>
  import("./feature/user/ParentDetailsPage.jsx").then((module) => ({
    default: module.ParentDetailsPage,
  })),
);

function OnboardingShell() {
  return (
    <div className="mx-auto grid min-h-screen w-full max-w-screen-2xl grid-cols-1 grid-rows-[auto_auto_1fr_auto] bg-page md:grid-cols-[17rem_minmax(0,1fr)] md:grid-rows-[auto_1fr_auto]">
      <Navbar />
      <Sidebar onboardingOnly />
      <main className="min-w-0 px-4 py-6 sm:px-6 sm:py-8 lg:px-10">
        <SchoolOnboardingPage />
      </main>
      <div
        aria-hidden="true"
        className="hidden bg-sidebar md:col-start-1 md:row-start-3 md:block"
      />
      <Footer className="md:col-start-2 md:row-start-3" />
    </div>
  );
}

function OnboardingRoute() {
  const user = useAuth((state) => state.user);
  const isLoading = useAuth((state) => state.isLoading);
  const initializationError = useAuth((state) => state.initializationError);

  if (isLoading) {
    return <LoadingState label="Checking your session…" fullScreen />;
  }

  if (initializationError) {
    return (
      <div className="grid min-h-svh place-items-center px-5">
        <p
          role="alert"
          className="max-w-lg rounded-2xl border border-error-border bg-error-soft p-5 text-sm text-error"
        >
          {initializationError}
        </p>
      </div>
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
  const isPlatformAdmin =
    user?.role === "SUPER_ADMIN" && !user.isImpersonated;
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

  return canReadAuditLogs ? <AuditLogsPage /> : <Navigate to="/overview" replace />;
}

function AdmissionsRoute() {
  const user = useAuth((state) => state.user);
  const canReadApplications =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER"].includes(
      user?.role,
    ) ||
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STUDENTS"));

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
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STUDENTS"));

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
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STUDENTS"));

  return canManageStudents ? (
    <StudentsPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function StudentDetailsRoute() {
  const user = useAuth((state) => state.user);
  const canManageStudents =
    canAccessAllPagesInDevelopment(user) ||
    ["ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "SUPER_ADMIN" && !user.isImpersonated) ||
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("STUDENTS"));

  return canManageStudents ? (
    <StudentDetailsPage />
  ) : (
    <Navigate to="/students" replace />
  );
}

function App() {
  const location = useLocation();
  const backgroundLocation = location.state?.backgroundLocation;

  return (
    <Suspense fallback={null}>
      <Routes location={backgroundLocation || location}>
        <Route path="/" element={<LandingPage />} />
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
          <Route
            path="/documents/preview"
            element={<DocumentPreviewPage />}
          />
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
  );
}

export default App;
