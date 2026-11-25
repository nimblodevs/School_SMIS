import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BookOpen,
  ChevronDown,
  ChevronRight,
  Eye,
  Menu,
  School,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { cn } from "../../lib/cn.js";
import { getMockSchoolAccount } from "../../lib/mockSchoolAccount.js";
import { mockSession } from "../../lib/mockSession.js";
import { authApi } from "../../lib/authApi.js";
import { listSchoolBranches, listSchools } from "../../lib/schoolApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { NotificationBell } from "./NotificationBell.jsx";
import { ProfileMenu } from "./ProfileMenu.jsx";
import { ThemeControl } from "./ThemeControl.jsx";
import { formatSchoolName } from "../../lib/formatSchoolName.js";
import { schoolQueryKeys } from "../../lib/schoolQueryKeys.js";

const scopeStorageKeys = {
  school: "schoolSmisSupportSchoolId",
  branch: "schoolSmisSupportBranchId",
};

const rolePreviewOptions = [
  ["SUPER_ADMIN", "Super admin"],
  ["ADMIN", "School admin"],
  ["BRANCH_ADMIN", "Branch admin"],
  ["MANAGER", "Manager"],
  ["TEACHER", "Teacher"],
  ["STAFF", "Staff"],
  ["BURSAR", "Bursar"],
  ["STUDENT", "Student"],
  ["PARENT", "Parent"],
];

const pageTitles = {
  "/": "School name",
  "/overview": "Overview",
  "/documents/preview": "Document preview",
  "/onboarding": "School onboarding",
  "/school/profile": "Update school",
  "/school/view": "School profile",
  "/school/directory": "School directory",
  "/users": "User directory",
  "/students": "Students",
  "/parents": "Parents",
  "/admissions": "Admissions",
  "/admissions/new": "New application",
  "/admissions/academics": "Academic years",
  "/admissions/academic-years": "Academic years",
  "/admissions/classes": "Classes and streams",
  "/library": "Library",
  "/library/new": "Add book",
  "/library/issue": "Issue book",
  "/transport": "Transport",
  "/transport/fleet": "Manage fleet",
  "/fees": "Fees",
  "/fees/payments": "Payments",
  "/attendance": "Attendance",
  "/timetable": "Timetable",
  "/calendar": "School calendar",
  "/visitors": "Visitors",
  "/transitions": "Transitions",
  "/audit-logs": "Audit trail",
  "/profile": "My profile",
  "/auth": "Sign in",
  "/auth/login": "Sign in",
  "/auth/register": "School onboarding",
  "/auth/forgot-password": "Recover account",
  "/auth/verify-otp": "Verify email",
  "/auth/verify-login-otp": "Verify login",
  "/auth/reset-password": "Reset password",
  "/auth/change-password": "Change password",
  "/auth/resend-otp": "Request a new code",
};

export function Navbar({
  isMobileOpen = false,
  onOpenMobile,
  isCollapsed = false,
}) {
  const { pathname, state } = useLocation();
  const navigate = useNavigate();
  const user = useAuth((state) => state.user);
  const setUser = useAuth((state) => state.setUser);
  const stopImpersonation = useAuth((state) => state.stopImpersonation);
  const [selectedSchoolId, setSelectedSchoolId] = useState(
    () => window.sessionStorage.getItem(scopeStorageKeys.school) || "",
  );
  const [selectedBranchId, setSelectedBranchId] = useState(
    () => window.sessionStorage.getItem(scopeStorageKeys.branch) || "all",
  );
  const [hasFocusedSchoolSelector, setHasFocusedSchoolSelector] =
    useState(false);
  const [hasFocusedBranchSelector, setHasFocusedBranchSelector] =
    useState(false);
  const isImpersonating = Boolean(user?.isImpersonated);
  const isSuperAdmin =
    !import.meta.env.PROD &&
    (user?.role === "SUPER_ADMIN" ||
      user?.roleBeforePreview === "SUPER_ADMIN") &&
    !isImpersonating;
  const isDevelopmentSupportSession =
    !import.meta.env.PROD &&
    isImpersonating &&
    user?.role === "ADMIN" &&
    Boolean(user.actorId);
  const isSupportContext = isSuperAdmin || isDevelopmentSupportSession;
  const schoolsQuery = useQuery({
    queryKey: [...schoolQueryKeys.all, "support-scope", user?.id],
    queryFn: () => listSchools({ page: 1, pageSize: 100, isActive: true }),
    enabled: isSupportContext && (isSuperAdmin || hasFocusedSchoolSelector),
  });
  const schools = schoolsQuery.data?.data?.schools || [];
  const schoolId = schools.some(({ id }) => id === selectedSchoolId)
    ? selectedSchoolId
    : schools[0]?.id || "";
  const branchesQuery = useQuery({
    queryKey: schoolQueryKeys.branches(schoolId),
    queryFn: () => listSchoolBranches(schoolId),
    enabled:
      isSupportContext && hasFocusedBranchSelector && Boolean(schoolId),
  });
  const branches = branchesQuery.data || [];
  const branchId =
    selectedBranchId === "all" ||
    selectedBranchId === "unassigned" ||
    branches.some(({ id }) => id === selectedBranchId)
      ? selectedBranchId
      : "all";
  const isLoadingSchools = schoolsQuery.isPending;
  const isLoadingBranches = branchesQuery.isPending;
  const [isSwitching, setIsSwitching] = useState(false);

  useEffect(() => {
    if (isSupportContext && schoolId) {
      const previousSchoolId = window.sessionStorage.getItem(
        scopeStorageKeys.school,
      );
      window.sessionStorage.setItem(scopeStorageKeys.school, schoolId);
      window.sessionStorage.setItem(scopeStorageKeys.branch, branchId);
      if (previousSchoolId !== schoolId) {
        window.dispatchEvent(new Event("schoolSmisSupportScopeChanged"));
      }
    }
  }, [branchId, isSupportContext, schoolId]);

  const changeSchool = async (nextSchoolId) => {
    setSelectedSchoolId(nextSchoolId);
    setSelectedBranchId("all");
    window.sessionStorage.setItem(scopeStorageKeys.school, nextSchoolId);
    window.sessionStorage.setItem(scopeStorageKeys.branch, "all");
    window.dispatchEvent(new Event("schoolSmisSupportScopeChanged"));
    if (pathname === "/school/view") {
      navigate(`/school/view?schoolId=${encodeURIComponent(nextSchoolId)}`, {
        replace: true,
      });
    }
    if (isSuperAdmin && nextSchoolId) {
      setIsSwitching(true);
      try {
        const selectedSchool = schools.find(({ id }) => id === nextSchoolId);
        const primaryAdminEmail = selectedSchool?.primaryAdmin?.email?.trim();
        if (!primaryAdminEmail) {
          throw new Error(
            "The selected school does not have a primary admin contact.",
          );
        }
        const result = await authApi.listImpersonationUsers(
          nextSchoolId,
          "all",
          primaryAdminEmail,
        );
        const targetUser = result.data.users.find(
          ({ email, isActive, role }) =>
            isActive &&
            role === "ADMIN" &&
            email?.toLowerCase() === primaryAdminEmail.toLowerCase(),
        );
        if (!targetUser) {
          throw new Error(
            "No active school admin account matches the primary admin contact.",
          );
        }
        const impersonation = await authApi.impersonate(targetUser.id);
        setUser({
          ...impersonation.data.user,
          isImpersonated: true,
          actorId: impersonation.data.actorId,
        });
        notifySuccess("You are now viewing the school admin's workspace.");
        navigate("/overview", { replace: true });
      } catch (error) {
        notifyError(error);
      } finally {
        setIsSwitching(false);
      }
    }
  };

  const changeSuperAdminSchool = (nextSchoolId) => {
    setSelectedSchoolId(nextSchoolId);
    setSelectedBranchId("all");
    window.sessionStorage.setItem(scopeStorageKeys.school, nextSchoolId);
    window.sessionStorage.setItem(scopeStorageKeys.branch, "all");
    window.dispatchEvent(new Event("schoolSmisSupportScopeChanged"));
    if (pathname === "/school/view" && nextSchoolId) {
      navigate(`/school/view?schoolId=${encodeURIComponent(nextSchoolId)}`, {
        replace: true,
      });
    }
  };

  const changeBranch = (nextBranchId) => {
    setSelectedBranchId(nextBranchId);
    window.sessionStorage.setItem(scopeStorageKeys.branch, nextBranchId);
    window.dispatchEvent(new Event("schoolSmisSupportScopeChanged"));
  };

  const previewRole = (nextRole) => {
    const originalRole = user?.roleBeforePreview || user?.role;
    setUser({
      ...user,
      role: nextRole || originalRole,
      roleBeforePreview: nextRole ? originalRole : undefined,
    });
  };

  const endImpersonation = async () => {
    setIsSwitching(true);
    try {
      await stopImpersonation();
      notifySuccess("Returned to your platform administrator account.");
      navigate("/overview", { replace: true });
    } catch (error) {
      notifyError(error);
    } finally {
      setIsSwitching(false);
    }
  };

  const title =
    pageTitles[pathname] ||
    (pathname.startsWith("/users/")
      ? "User details"
      : pathname.startsWith("/students/")
        ? "Student details"
        : pathname.startsWith("/parents/")
          ? "Parent details"
          : pathname.startsWith("/library/books/")
            ? "Edit book"
            : "Page not found");
  const account = getMockSchoolAccount();
  const signedIn = user
    ? {
        user: { ...user, name: user.fullName },
        isSchoolAdmin: user.role === "ADMIN",
      }
    : null;
  const selectedSchool = schools.find(({ id }) => id === schoolId);
  const selectedBranch = branches.find(({ id }) => id === branchId);
  const schoolName =
    (isSupportContext && selectedSchool?.schoolName) ||
    user?.school?.name ||
    state?.school?.schoolName ||
    (user?.schoolId && account?.schoolId === user.schoolId
      ? account.school?.schoolName
      : "") ||
    (user
      ? user.role === "SUPER_ADMIN"
        ? "School SMIS"
        : user.schoolId
          ? "School unavailable"
          : "No school registered"
      : account?.school?.schoolName || mockSession.school.name);
  const scopeLabel =
    selectedBranch?.name ||
    (branchId === "unassigned" ? "Unassigned people" : "");

  const hasSupportBar = isSuperAdmin || isDevelopmentSupportSession || isImpersonating;

  return (
    <header className="sticky top-0 z-30 col-span-full border-b-0 bg-page">
      <div className="flex flex-wrap items-stretch lg:min-h-[4.5rem] lg:flex-nowrap">
        <div
          className={cn(
            "order-1 flex min-h-[3.75rem] shrink-0 items-center gap-1.5 bg-sidebar px-2 text-white transition-[width,padding] duration-200 motion-reduce:transition-none sm:min-h-[4.5rem] sm:gap-2 sm:px-3.5",
            isCollapsed
              ? "w-auto md:w-[4.5rem] md:justify-center md:px-0"
              : "w-auto md:w-[17rem] md:px-5",
          )}
        >
          {onOpenMobile ? (
            <button
              type="button"
              onClick={onOpenMobile}
              aria-expanded={isMobileOpen}
              aria-controls="mobile-sidebar-drawer"
              aria-label="Open navigation menu"
              className="grid size-11 shrink-0 place-items-center rounded-xl text-white/85 transition-colors hover:bg-white/10 hover:text-white focus-visible:ring-2 focus-visible:ring-mint-strong focus-visible:outline-none md:hidden"
            >
              <Menu aria-hidden="true" className="size-5" />
            </button>
          ) : null}
          <Link
            to="/"
            aria-label="School SMIS home"
            className={cn(
              "flex min-w-0 items-center gap-2.5 rounded-xl py-1 pr-1 focus-visible:ring-4 focus-visible:ring-mint-strong/40 focus-visible:outline-none sm:gap-3",
              isCollapsed && "md:pr-0",
            )}
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-[13px] bg-white text-forest shadow-[0_6px_14px_-7px_rgba(0,0,0,0.45)] sm:size-10 sm:rounded-[14px]">
              <BookOpen aria-hidden="true" className="size-4 sm:size-5" />
            </span>
            <span className={cn("min-w-0", isCollapsed && "md:hidden")}>
              <span className="block text-[14px] font-bold tracking-tight sm:text-[15px]">
                School<span className="text-mint-strong">SMIS</span>
              </span>
              <span className="hidden text-[10px] font-medium tracking-wide text-white/50 sm:block">
                SCHOOL MANAGEMENT
              </span>
            </span>
          </Link>
        </div>

        <div className="order-2 hidden min-w-0 flex-1 items-center gap-2 pl-5 pr-3 lg:flex lg:pl-8">
          <span className="truncate text-xs font-medium text-muted">
            {formatSchoolName(schoolName)}
          </span>
          {isDevelopmentSupportSession && scopeLabel ? (
            <>
              <ChevronRight
                aria-hidden="true"
                className="size-3.5 shrink-0 text-line"
              />
              <span className="truncate text-xs font-medium text-muted">
                {scopeLabel}
              </span>
            </>
          ) : null}
          <ChevronRight
            aria-hidden="true"
            className="size-3.5 shrink-0 text-line"
          />
          <span className="truncate text-sm font-semibold text-deep">
            {title}
          </span>
        </div>

        <div className="order-3 ml-auto flex shrink-0 items-center justify-end gap-1.5 px-3 py-2 text-sm sm:gap-2 sm:px-5 lg:order-4 lg:ml-0 lg:px-0 lg:pr-8">
          <ThemeControl />
          {signedIn ? (
            <>
              <NotificationBell />
              <ProfileMenu signedIn={signedIn} />
            </>
          ) : pathname.startsWith("/auth") ? (
            <Link
              to="/onboarding"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-on-forest shadow-sm transition hover:bg-forest-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:px-4 sm:text-sm"
            >
              Create school profile
            </Link>
          ) : pathname === "/onboarding" ? (
            <Link
              to="/auth/login"
              className="inline-flex min-h-10 items-center rounded-xl px-2.5 py-2 text-xs font-semibold text-accent transition-colors hover:bg-page hover:text-accent-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:px-3.5 sm:text-sm"
            >
              Sign in
            </Link>
          ) : (
            <>
              <Link
                to="/auth/login"
                className="inline-flex min-h-10 items-center rounded-xl px-2 py-2 text-xs font-semibold text-accent transition-colors hover:bg-page hover:text-accent-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:px-3.5 sm:text-sm"
              >
                Sign in
              </Link>
              <Link
                to="/onboarding"
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl bg-forest px-2.5 py-2 text-[11px] font-semibold text-on-forest shadow-sm transition-all hover:bg-forest-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:gap-2 sm:px-4 sm:text-sm"
              >
                Get started
              </Link>
            </>
          )}
        </div>

        {hasSupportBar ? (
          <div className="order-4 flex basis-full flex-wrap items-center justify-end gap-2 border-t border-line/70 bg-page/95 px-3 py-2 text-sm sm:px-5 lg:order-3 lg:ml-auto lg:basis-auto lg:flex-nowrap lg:border-t-0 lg:bg-transparent lg:px-0 lg:pr-2 lg:py-0">
            {isSuperAdmin ? (
              <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:w-auto lg:flex-nowrap">
                <label className="relative flex min-h-10 min-w-[10rem] flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 focus-within:border-forest focus-within:ring-4 focus-within:ring-mint/30 sm:max-w-[260px] sm:flex-initial">
                  <School
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted"
                  />
                  <span className="sr-only">Selected school</span>
                  <select
                    id="support-school"
                    aria-label="Selected school"
                    onFocus={() => setHasFocusedSchoolSelector(true)}
                    value={schoolId}
                    onChange={(event) =>
                      changeSuperAdminSchool(event.target.value)
                    }
                    disabled={isLoadingSchools || schools.length === 0 || isSwitching}
                    className="w-full min-w-0 appearance-none bg-transparent pr-5 text-xs font-semibold text-deep outline-none disabled:opacity-50"
                  >
                    {!schools.length ? (
                      <option value="">
                        {isLoadingSchools ? "Loading schools…" : "No active schools"}
                      </option>
                    ) : null}
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {formatSchoolName(school.schoolName)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2 size-4 text-muted"
                  />
                </label>
                <label className="sr-only" htmlFor="role-preview">
                  Preview role for UI
                </label>
                <label className="relative flex min-h-10 min-w-[8.5rem] flex-1 items-center gap-2 rounded-xl border border-line bg-page px-2.5 py-2 focus-within:border-forest focus-within:ring-4 focus-within:ring-mint/30 sm:max-w-[190px] sm:flex-initial">
                  <Eye
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted"
                  />
                  <select
                    id="role-preview"
                    aria-label="Preview role for UI"
                    value={user?.roleBeforePreview ? user.role : ""}
                    onChange={(event) => previewRole(event.target.value)}
                    disabled={isSwitching || !schoolId}
                    className="w-full min-w-0 appearance-none bg-transparent pr-4 text-xs font-semibold text-deep outline-none disabled:opacity-50"
                  >
                    <option value="">Actual role</option>
                    {rolePreviewOptions.map(([role, label]) => (
                      <option key={role} value={role}>
                        {label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2 size-4 text-muted"
                  />
                </label>
              </div>
            ) : null}
            {isDevelopmentSupportSession ? (
              <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:w-auto lg:flex-nowrap">
                <label className="sr-only" htmlFor="support-school">
                  School context
                </label>
                <label className="relative flex min-h-10 min-w-[10rem] flex-1 items-center gap-2 rounded-xl border border-line bg-white px-3 py-2 focus-within:border-forest focus-within:ring-4 focus-within:ring-mint/30 sm:max-w-[260px] sm:flex-initial">
                  <School
                    aria-hidden="true"
                    className="size-4 shrink-0 text-muted"
                  />
                  <select
                    id="support-school"
                    aria-label="School context"
                    onFocus={() => setHasFocusedSchoolSelector(true)}
                    value={schoolId}
                    onChange={(event) => changeSchool(event.target.value)}
                    disabled={
                      isLoadingSchools || schools.length === 0 || isSwitching
                    }
                    className="w-full min-w-0 appearance-none bg-transparent pr-5 text-xs font-semibold text-deep outline-none disabled:opacity-50"
                  >
                    {schools.map((school) => (
                      <option key={school.id} value={school.id}>
                        {formatSchoolName(school.schoolName)}
                      </option>
                    ))}
                  </select>
                  <ChevronDown
                    aria-hidden="true"
                    className="pointer-events-none absolute right-2 size-4 text-muted"
                  />
                </label>
                <label className="sr-only" htmlFor="support-branch">
                  Branch context
                </label>
                <select
                  id="support-branch"
                  aria-label="Branch context"
                  onFocus={() => setHasFocusedBranchSelector(true)}
                  value={branchId}
                  onChange={(event) => changeBranch(event.target.value)}
                  disabled={isLoadingBranches || !schoolId || isSwitching}
                  className="min-h-10 flex-1 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:max-w-44 sm:flex-initial"
                >
                  <option value="all">All branches</option>
                  <option value="unassigned">Unassigned people</option>
                  {branches.map((branch) => (
                    <option key={branch.id} value={branch.id}>
                      {branch.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : null}
            {isImpersonating ? (
              <div className="flex w-full items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-1.5 sm:w-auto sm:justify-start">
                <span className="min-w-0 truncate text-xs font-semibold text-amber-950">
                  Impersonating {user.fullName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void endImpersonation()}
                  disabled={isSwitching}
                  className="min-h-8 shrink-0 rounded-lg bg-amber-900 px-3 py-1 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-50"
                >
                  {isSwitching ? "Returning…" : "Stop"}
                </button>
              </div>
            ) : null}
          </div>
        ) : null}
      </div>
    </header>
  );
}
