import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { BookOpen, ChevronRight } from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { getMockSchoolAccount } from "../../lib/mockSchoolAccount.js";
import { mockSession } from "../../lib/mockSession.js";
import { authApi } from "../../lib/authApi.js";
import { listSchoolBranches, listSchools } from "../../lib/schoolApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { ProfileMenu } from "./ProfileMenu.jsx";
import { formatSchoolName } from "../../lib/formatSchoolName.js";
import { schoolQueryKeys } from "../../lib/schoolQueryKeys.js";

const scopeStorageKeys = {
  school: "schoolSmisSupportSchoolId",
  branch: "schoolSmisSupportBranchId",
};

const impersonationRoles = [
  ["ADMIN", "School admin"],
  ["BRANCH_ADMIN", "Branch admin"],
  ["TEACHER", "Teacher"],
  ["STAFF", "Staff"],
  ["MANAGER", "Manager"],
  ["BURSAR", "Bursar"],
  ["STUDENT", "Student"],
  ["PARENT", "Parent"],
];

const pageTitles = {
  "/": "School name",
  "/overview": "Overview",
  "/onboarding": "School onboarding",
  "/school/profile": "Update school",
  "/school/view": "School profile",
  "/school/directory": "School directory",
  "/users": "User directory",
  "/parents": "Parents",
  "/admissions": "Student applications",
  "/admissions/new": "New application",
  "/admissions/academics": "Academic years",
  "/admissions/academic-years": "Academic years",
  "/admissions/classes": "Classes and streams",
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

export function Navbar() {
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
  const [manualScopeError, setScopeError] = useState("");
  const [hasFocusedSchoolSelector, setHasFocusedSchoolSelector] =
    useState(false);
  const [hasFocusedBranchSelector, setHasFocusedBranchSelector] =
    useState(false);
  const [impersonationRole, setImpersonationRole] = useState("");
  const [impersonationTargetId, setImpersonationTargetId] = useState("");
  const isImpersonating = Boolean(user?.isImpersonated);
  const isSuperAdmin =
    !import.meta.env.PROD &&
    user?.role === "SUPER_ADMIN" &&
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
    enabled:
      isSupportContext &&
      (hasFocusedSchoolSelector ||
        (isSuperAdmin && Boolean(impersonationRole))),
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
  const impersonationUsersQuery = useQuery({
    queryKey: ["impersonation-users", schoolId, impersonationRole],
    queryFn: () => authApi.listImpersonationUsers(schoolId, "all"),
    enabled: isSuperAdmin && Boolean(schoolId && impersonationRole),
  });
  const impersonationTargets =
    impersonationUsersQuery.data?.data?.users?.filter(
      ({ isActive: active, role }) =>
        active && role === impersonationRole && role !== "SUPER_ADMIN",
    ) || [];
  const scopeError =
    schoolsQuery.error?.message ||
    branchesQuery.error?.message ||
    manualScopeError;

  useEffect(() => {
    if (schoolsQuery.error) {
      notifyError(schoolsQuery.error, { id: "support-schools-load" });
    }
  }, [schoolsQuery.error]);

  useEffect(() => {
    if (branchesQuery.error) {
      notifyError(branchesQuery.error, { id: "support-branches-load" });
    }
  }, [branchesQuery.error]);

  useEffect(() => {
    if (impersonationUsersQuery.error) {
      notifyError(impersonationUsersQuery.error, {
        id: "impersonation-users-load",
      });
    }
  }, [impersonationUsersQuery.error]);

  useEffect(() => {
    if (isSupportContext && schoolId) {
      window.sessionStorage.setItem(scopeStorageKeys.school, schoolId);
      window.sessionStorage.setItem(scopeStorageKeys.branch, branchId);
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
      setScopeError("");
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
        setScopeError(error.message);
        notifyError(error);
      } finally {
        setIsSwitching(false);
      }
    }
  };

  const changeBranch = (nextBranchId) => {
    setSelectedBranchId(nextBranchId);
    window.sessionStorage.setItem(scopeStorageKeys.branch, nextBranchId);
    window.dispatchEvent(new Event("schoolSmisSupportScopeChanged"));
  };

  const startImpersonation = async () => {
    if (!impersonationTargetId) return;
    setScopeError("");
    setIsSwitching(true);
    try {
      const impersonation = await authApi.impersonate(impersonationTargetId);
      setUser({
        ...impersonation.data.user,
        isImpersonated: true,
        actorId: impersonation.data.actorId,
      });
      const target = impersonationTargets.find(
        ({ id }) => id === impersonationTargetId,
      );
      notifySuccess(
        `You are now viewing ${target?.fullName || "the selected user's"} workspace.`,
      );
      setImpersonationRole("");
      setImpersonationTargetId("");
      navigate("/overview", { replace: true });
    } catch (error) {
      setScopeError(error.message);
      notifyError(error);
    } finally {
      setIsSwitching(false);
    }
  };

  const endImpersonation = async () => {
    setScopeError("");
    setIsSwitching(true);
    try {
      await stopImpersonation();
      notifySuccess("Returned to your platform administrator account.");
      navigate("/overview", { replace: true });
    } catch (error) {
      setScopeError(error.message);
      notifyError(error);
    } finally {
      setIsSwitching(false);
    }
  };

  const title =
    pageTitles[pathname] ||
    (pathname.startsWith("/users/") ? "User details" : "Page not found");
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

  return (
    <header className="sticky top-0 z-30 col-span-full border-b-0 bg-page">
      <div className="flex min-h-[4.5rem] items-stretch">
        <Link
          to="/"
          aria-label="School SMIS home"
          className="flex w-44 shrink-0 items-center gap-3 bg-sidebar px-4 text-white focus-visible:ring-4 focus-visible:ring-mint-strong/40 focus-visible:outline-none md:w-[17rem] md:px-6"
        >
          <span className="flex size-10 shrink-0 items-center justify-center rounded-[14px] bg-white text-forest shadow-[0_6px_14px_-7px_rgba(0,0,0,0.45)]">
            <BookOpen aria-hidden="true" className="size-5" />
          </span>
          <span className="min-w-0">
            <span className="block text-[15px] font-bold tracking-tight">
              School<span className="text-mint-strong">SMIS</span>
            </span>
            <span className="hidden text-[10px] font-medium tracking-wide text-white/50 sm:block">
              SCHOOL MANAGEMENT
            </span>
          </span>
        </Link>

        <div className="flex min-w-0 flex-1 items-center justify-between gap-3 px-3 sm:px-5 lg:px-8">
          <div className="hidden min-w-0 flex-1 items-center gap-2 lg:flex">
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

          <div className="ml-auto flex min-w-0 flex-wrap items-center justify-end gap-2 text-sm">
            {isSuperAdmin ? (
              <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:w-auto">
                <span
                  className="max-w-36 truncate text-[11px] text-muted"
                  title={
                    selectedSchool
                      ? `Accounts from ${formatSchoolName(selectedSchool.schoolName)}`
                      : "No school selected"
                  }
                >
                  {selectedSchool
                    ? formatSchoolName(selectedSchool.schoolName)
                    : schoolsQuery.isPending
                      ? "Loading schools…"
                      : "No school selected"}
                </span>
                <label className="sr-only" htmlFor="impersonation-role">
                  Role to impersonate
                </label>
                <select
                  id="impersonation-role"
                  aria-label="Role to impersonate"
                  value={impersonationRole}
                  onChange={(event) => {
                    setImpersonationRole(event.target.value);
                    setImpersonationTargetId("");
                  }}
                  disabled={isSwitching}
                  className="max-w-40 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50"
                >
                  <option value="">Impersonate role…</option>
                  {impersonationRoles.map(([role, label]) => (
                    <option key={role} value={role}>
                      {label}
                    </option>
                  ))}
                </select>
                {impersonationRole ? (
                  <>
                    <label className="sr-only" htmlFor="impersonation-user">
                      Account to impersonate
                    </label>
                    <select
                      id="impersonation-user"
                      aria-label="Account to impersonate"
                      value={impersonationTargetId}
                      onChange={(event) =>
                        setImpersonationTargetId(event.target.value)
                      }
                      disabled={
                        isSwitching ||
                        impersonationUsersQuery.isPending ||
                        impersonationTargets.length === 0
                      }
                      className="max-w-52 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50"
                    >
                      <option value="">
                        {impersonationUsersQuery.isPending
                          ? "Loading accounts…"
                          : impersonationTargets.length
                            ? `Select ${impersonationTargets.length} account${impersonationTargets.length === 1 ? "" : "s"}…`
                            : `No active ${impersonationRole.replaceAll("_", " ").toLowerCase()} accounts`}
                      </option>
                      {impersonationTargets.map((target) => (
                        <option key={target.id} value={target.id}>
                          {target.fullName} · {target.email}
                        </option>
                      ))}
                    </select>
                    <button
                      type="button"
                      onClick={() => void startImpersonation()}
                      disabled={!impersonationTargetId || isSwitching}
                      className="rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-white transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {isSwitching ? "Switching…" : "Switch"}
                    </button>
                  </>
                ) : null}
              </div>
            ) : null}
            {isDevelopmentSupportSession ? (
              <div className="flex w-full flex-wrap items-center justify-end gap-2 lg:w-auto">
                <label className="sr-only" htmlFor="support-school">
                  School context
                </label>
                <select
                  id="support-school"
                  aria-label="School context"
                  onFocus={() => setHasFocusedSchoolSelector(true)}
                  value={schoolId}
                  onChange={(event) => changeSchool(event.target.value)}
                  disabled={
                    isLoadingSchools || schools.length === 0 || isSwitching
                  }
                  className="max-w-52 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                >
                  {schools.map((school) => (
                    <option key={school.id} value={school.id}>
                      {formatSchoolName(school.schoolName)}
                    </option>
                  ))}
                </select>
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
                  className="max-w-44 rounded-xl border border-line bg-white px-3 py-2 text-xs font-medium text-deep focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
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
              <div className="flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3 py-2">
                <span className="text-xs font-semibold text-amber-950">
                  Impersonating {user.fullName || user.email}
                </span>
                <button
                  type="button"
                  onClick={() => void endImpersonation()}
                  disabled={isSwitching}
                  className="rounded-lg bg-amber-900 px-2.5 py-1.5 text-xs font-semibold text-white hover:bg-amber-950 disabled:opacity-50"
                >
                  {isSwitching ? "Returning…" : "Stop"}
                </button>
              </div>
            ) : null}
            {signedIn ? (
              <ProfileMenu signedIn={signedIn} />
            ) : pathname.startsWith("/auth") ? (
              <Link
                to="/onboarding"
                className="inline-flex items-center gap-1.5 rounded-xl bg-deep px-3 py-2.5 text-xs font-semibold text-white shadow-sm transition hover:bg-forest focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:px-4 sm:text-sm"
              >
                Create school profile
              </Link>
            ) : pathname === "/onboarding" ? (
              <Link
                to="/auth/login"
                className="inline-flex rounded-xl px-2 py-2.5 text-xs font-semibold text-accent transition-colors hover:bg-page hover:text-accent-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:px-3.5 sm:text-sm"
              >
                Sign in
              </Link>
            ) : (
              <>
                <Link
                  to="/auth/login"
                  className="inline-flex rounded-xl px-2 py-2.5 text-xs font-semibold text-accent transition-colors hover:bg-page hover:text-accent-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:px-3.5 sm:text-sm"
                >
                  Sign in
                </Link>
                <Link
                  to="/onboarding"
                  className="inline-flex items-center gap-1.5 rounded-xl bg-deep px-2.5 py-2.5 text-[11px] font-semibold text-white shadow-sm transition-all hover:bg-forest focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:gap-2 sm:px-4 sm:text-sm"
                >
                  Get started
                </Link>
              </>
            )}
          </div>
        </div>
      </div>
      {scopeError ? (
        <p
          role="alert"
          className="px-4 pb-2 text-right text-xs text-error sm:px-6 lg:px-8"
        >
          {scopeError}
        </p>
      ) : null}
    </header>
  );
}
