import { Navigate, Route, Routes } from "react-router-dom";
import { useSearchParams } from "react-router-dom";
import {
  ChangePasswordPage,
  ForgotPasswordPage,
  LoginPage,
  ResendOtpPage,
  ResetPasswordPage,
  VerifyOtpPage,
  VerifyLoginOtpPage,
} from "./feature/auth/index.js";
import { SchoolOnboardingPage } from "./feature/school/SchoolOnboardingPage.jsx";
import { NotFoundPage } from "./pages/NotFoundPage.jsx";
import { LandingPage } from "./pages/LandingPage.jsx";
import { DashboardOverviewPage } from "./pages/DashboardOverviewPage.jsx";
import { SchoolProfilePage } from "./pages/SchoolProfilePage.jsx";
import { SchoolProfileViewPage } from "./pages/SchoolProfileViewPage.jsx";
import { SchoolDirectoryPage } from "./pages/SchoolDirectoryPage.jsx";
import { UserProfilePage } from "./pages/UserProfilePage.jsx";
import { AppShell } from "./components/layout/AppShell.jsx";
import { Footer } from "./components/layout/footer.jsx";
import { Navbar } from "./components/layout/navbar.jsx";
import { Sidebar } from "./components/layout/sidebar.jsx";
import { RequireAuth } from "./components/Auth/RequireAuth.jsx";
import { useAuth } from "./lib/useAuth.js";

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
    return (
      <div
        className="grid min-h-svh place-items-center text-sm font-medium text-muted"
        role="status"
      >
        Checking your session…
      </div>
    );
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

  if (user && user.role !== "SUPER_ADMIN") {
    return <Navigate to="/overview" replace />;
  }

  return <OnboardingShell />;
}

function SchoolDirectoryRoute() {
  const user = useAuth((state) => state.user);
  const canViewDirectory =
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
  return user?.role === "ADMIN" && user.schoolId ? (
    <SchoolProfileViewPage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function SchoolUpdateRoute() {
  const user = useAuth((state) => state.user);
  const [searchParams] = useSearchParams();
  const canUpdateSchool =
    (user?.role === "ADMIN" && Boolean(user.schoolId)) ||
    (user?.role === "SUPER_ADMIN" && Boolean(searchParams.get("schoolId")));

  return canUpdateSchool ? (
    <SchoolProfilePage />
  ) : (
    <Navigate to="/overview" replace />
  );
}

function App() {
  return (
    <Routes>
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
        <Route path="/school/view" element={<SchoolProfileViewRoute />} />
        <Route path="/school/profile" element={<SchoolUpdateRoute />} />
        <Route path="/school/directory" element={<SchoolDirectoryRoute />} />
        <Route path="/profile" element={<UserProfilePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}

export default App;
