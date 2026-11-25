import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowRight,
  Building2,
  MapPin,
  Plus,
  School,
} from "lucide-react";
import { Link, useLocation } from "react-router-dom";
import {
  getMockSchoolAccount,
  saveMockSchoolAccount,
} from "../lib/mockSchoolAccount.js";
import { AddBranchForm } from "../components/dashboard/AddBranchForm.jsx";
import { DashboardSummary } from "../components/dashboard/DashboardSummary.jsx";
import { RecentActivities } from "../components/dashboard/RecentActivities.jsx";
import { RecentAttendance } from "../components/dashboard/RecentAttendance.jsx";
import { SchoolCalendarSection } from "../components/dashboard/SchoolCalendarSection.jsx";
import { UpcomingEvents } from "../components/dashboard/UpcomingEvents.jsx";
import { PageContainer } from "../components/layout/PageContainer.jsx";
import { admissionsApi } from "../lib/admissionsApi.js";
import { getRecentAttendanceSummary } from "../lib/attendanceApi.js";
import { listAuditLogs } from "../lib/auditApi.js";
import { listFeeSummary } from "../lib/feesApi.js";
import { getLibrarySummary } from "../lib/libraryApi.js";
import {
  addSchoolBranch,
  getCurrentSchoolEvents,
  getCurrentSchoolOverview,
  getSchoolEvents,
  getSchoolOverview,
} from "../lib/schoolApi.js";
import { listStudents } from "../lib/studentsApi.js";
import { useAuth } from "../lib/useAuth.js";
import { notifyError, notifySuccess } from "../lib/notifications.js";
import { formatSchoolName } from "../lib/formatSchoolName.js";
import { schoolQueryKeys } from "../lib/schoolQueryKeys.js";

export function DashboardOverviewPage() {
  const { state } = useLocation();
  const user = useAuth((auth) => auth.user);
  const queryClient = useQueryClient();
  const mockAccount = getMockSchoolAccount();
  const [schoolState, setSchool] = useState(
    mockAccount?.school || state?.school,
  );
  const [primaryAdmin, setPrimaryAdmin] = useState(
    mockAccount?.primaryAdmin || state?.primaryAdmin,
  );
  const [isAddingBranch, setIsAddingBranch] = useState(false);
  const [eventDateFilter, setEventDateFilter] = useState("");
  const [eventRangeWindow, setEventRangeWindow] = useState("all");
  const [activityCategory, setActivityCategory] = useState("all");
  const [branchScope, setBranchScope] = useState(
    () => window.sessionStorage.getItem("schoolSmisSupportBranchId") || "all",
  );
  const isSuperAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const isBranchAdmin = user?.role === "BRANCH_ADMIN";
  const [supportSchoolId, setSupportSchoolId] = useState(
    () => window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
  );
  const selectedSchoolId = isSuperAdmin ? supportSchoolId : user?.schoolId;
  const canQuerySchoolOverview = Boolean(
    selectedSchoolId &&
    (isSuperAdmin ||
      isBranchAdmin ||
      user?.role === "ADMIN" ||
      user?.isImpersonated),
  );
  const schoolQuery = useQuery({
    queryKey: schoolQueryKeys.overview(selectedSchoolId, branchScope),
    queryFn: ({ signal }) =>
      isSuperAdmin
        ? getSchoolOverview(selectedSchoolId, {
            branchId: branchScope,
            signal,
          })
        : getCurrentSchoolOverview({ branchId: branchScope, signal }),
    enabled: canQuerySchoolOverview,
  });

  const canQueryModuleFallback = Boolean(
    selectedSchoolId && !canQuerySchoolOverview,
  );
  const canReadFeesFallback =
    canQueryModuleFallback &&
    (["MANAGER", "BURSAR"].includes(user?.role) ||
      (user?.role === "STAFF" && user?.modulePermissions?.includes("FEES")));
  const canReadStudentsFallback =
    canQueryModuleFallback &&
    (user?.role === "MANAGER" ||
      (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS")));
  const canReadAdmissionsFallback =
    canQueryModuleFallback &&
    (["MANAGER", "TEACHER"].includes(user?.role) ||
      (user?.role === "STAFF" && user?.modulePermissions?.includes("STUDENTS")));
  const canReadLibraryFallback =
    canQueryModuleFallback &&
    (["MANAGER", "TEACHER", "STUDENT"].includes(user?.role) ||
      (user?.role === "STAFF" && user?.modulePermissions?.includes("LIBRARY")));

  const moduleSummaryQuery = useQuery({
    queryKey: [
      "dashboard-module-summary",
      selectedSchoolId,
      branchScope,
      user?.role,
      canReadFeesFallback,
      canReadStudentsFallback,
      canReadAdmissionsFallback,
      canReadLibraryFallback,
    ],
    queryFn: async ({ signal }) => {
      const [feeResult, studentsResult, admissionsResult, libraryResult] =
        await Promise.all([
          canReadFeesFallback
            ? listFeeSummary({ signal }).catch(() => null)
            : Promise.resolve(null),
          canReadStudentsFallback
            ? listStudents(
                { schoolId: selectedSchoolId, page: 1, pageSize: 1 },
                { signal },
              ).catch(() => null)
            : Promise.resolve(null),
          canReadAdmissionsFallback
            ? admissionsApi
                .summary(selectedSchoolId, { signal })
                .catch(() => null)
            : Promise.resolve(null),
          canReadLibraryFallback
            ? getLibrarySummary({
                schoolId: selectedSchoolId,
                branchId: branchScope,
                signal,
              }).catch(() => null)
            : Promise.resolve(null),
        ]);
      const feeSummary = feeResult?.summary;
      const admissionsCounts = admissionsResult?.data?.counts || {};
      const pendingAdmissionsCount =
        admissionsResult?.data
          ? Number(admissionsCounts.SUBMITTED || 0) +
            Number(admissionsCounts.RESUBMITTED || 0) +
            Number(admissionsCounts.UNDER_REVIEW || 0)
          : undefined;
      return {
        totalStudents: studentsResult?.data?.pagination?.total,
        pendingAdmissions: pendingAdmissionsCount,
        totalAdmissions: admissionsResult?.data?.total,
        library: libraryResult
          ? {
              totalTitles: Number(libraryResult.totalTitles ?? 0),
              totalCopies: Number(libraryResult.totalCopies ?? 0),
              availableCopies: Number(libraryResult.availableCopies ?? 0),
              booksIssued: Number(libraryResult.activeLoans ?? 0),
              overdueReturns: Number(libraryResult.overdueLoans ?? 0),
              scopedToBorrower: Boolean(libraryResult.scopedToBorrower),
            }
          : undefined,
        pendingFeePayments: feeSummary
          ? {
              pendingCount:
                Number(feeSummary.dueSoonInvoices ?? 0) +
                Number(feeSummary.overdueInvoices ?? 0),
              overdueCount: Number(feeSummary.overdueInvoices ?? 0),
              outstandingAmount: Number(feeSummary.totalOutstanding ?? 0),
              collectedAmount: Number(feeSummary.totalCollected ?? 0),
              trend: feeSummary.outstandingTrend,
            }
          : undefined,
      };
    },
    enabled:
      canReadFeesFallback ||
      canReadStudentsFallback ||
      canReadAdmissionsFallback ||
      canReadLibraryFallback,
  });

  const school =
    isSuperAdmin || isBranchAdmin || user?.isImpersonated
      ? selectedSchoolId
        ? schoolQuery.data ||
          (schoolState?.id === selectedSchoolId ? schoolState : undefined)
        : undefined
      : schoolQuery.data || schoolState;

  useEffect(() => {
    const onScopeChanged = () => {
      setSupportSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
      setBranchScope(
        window.sessionStorage.getItem("schoolSmisSupportBranchId") || "all",
      );
    };
    window.addEventListener("schoolSmisSupportScopeChanged", onScopeChanged);
    return () =>
      window.removeEventListener(
        "schoolSmisSupportScopeChanged",
        onScopeChanged,
      );
  }, []);

  const schoolName = formatSchoolName(school?.schoolName) || "Your school";
  const branches =
    school?.schoolType === "multi-branch"
      ? school.branches || []
      : school?.schoolLocation
        ? [{ name: schoolName, ...school.schoolLocation }]
        : [];
  const selectedBranch = isBranchAdmin
    ? branches.find((branch) => branch.id === user.branchId) || branches[0]
    : branchScope === "all"
      ? null
      : branches.find((branch) => branch.id === branchScope) ||
        branches[Number(branchScope)] ||
        null;
  const displayedBranches = selectedBranch ? [selectedBranch] : branches;
  const schoolLocation =
    school?.schoolType === "standalone" && school?.schoolLocation
      ? school.schoolLocation
      : null;

  const canViewAttendance =
    ["ADMIN", "BRANCH_ADMIN", "MANAGER", "TEACHER"].includes(user?.role) ||
    isSuperAdmin ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));
  const attendanceBranchId = isBranchAdmin
    ? user?.branchId
    : branchScope !== "all"
      ? selectedBranch?.id
      : undefined;

  const recentAttendanceQuery = useQuery({
    queryKey: [
      "attendance-recent",
      selectedSchoolId,
      attendanceBranchId || "all",
    ],
    queryFn: ({ signal }) =>
      getRecentAttendanceSummary({
        schoolId: isSuperAdmin ? selectedSchoolId : undefined,
        branchId: attendanceBranchId,
        signal,
      }),
    enabled: Boolean(selectedSchoolId) && canViewAttendance,
  });

  const [todayIso] = useState(() => new Date().toISOString().slice(0, 10));
  const eventToDate =
    !eventDateFilter && eventRangeWindow !== "all"
      ? new Date(
          new Date(`${todayIso}T00:00:00.000Z`).getTime() +
            (eventRangeWindow === "7d" ? 7 : 30) * 86_400_000,
        )
          .toISOString()
          .slice(0, 10)
      : undefined;

  const upcomingEventsQuery = useQuery({
    queryKey: schoolQueryKeys.events(selectedSchoolId, {
      date: eventDateFilter || null,
      range: eventDateFilter ? "date" : eventRangeWindow,
    }),
    queryFn: ({ signal }) => {
      const params = eventDateFilter
        ? { date: eventDateFilter, signal }
        : { fromDate: todayIso, toDate: eventToDate, signal };
      return isSuperAdmin
        ? getSchoolEvents(selectedSchoolId, params)
        : getCurrentSchoolEvents(params);
    },
    enabled: Boolean(selectedSchoolId),
  });

  const canViewRecentActivities =
    user?.role === "ADMIN" || user?.role === "SUPER_ADMIN";
  const recentActivitiesQuery = useQuery({
    queryKey: [
      "dashboard-recent-activities",
      selectedSchoolId,
      activityCategory,
    ],
    queryFn: ({ signal }) =>
      listAuditLogs(
        {
          page: 1,
          pageSize: 8,
          category: activityCategory,
        },
        selectedSchoolId,
        { signal },
      ),
    enabled: Boolean(selectedSchoolId) && canViewRecentActivities,
  });
  const firstName =
    user?.fullName?.trim().split(/\s+/)[0] ||
    user?.email?.split("@")[0] ||
    "there";

  const activeSummary = canQuerySchoolOverview
    ? schoolQuery.data?.summary
    : moduleSummaryQuery.data;
  const isSummaryLoading = canQuerySchoolOverview
    ? schoolQuery.isLoading
    : moduleSummaryQuery.isLoading;
  const isSummaryError = canQuerySchoolOverview
    ? schoolQuery.isError
    : moduleSummaryQuery.isError;
  const summaryErrorMessage = canQuerySchoolOverview
    ? schoolQuery.error?.message
    : moduleSummaryQuery.error?.message;
  const isSummaryFetching = canQuerySchoolOverview
    ? schoolQuery.isFetching
    : moduleSummaryQuery.isFetching;
  const handleRefreshSummary = () => {
    if (canQuerySchoolOverview) {
      void schoolQuery.refetch();
    } else if (
      canReadFeesFallback ||
      canReadStudentsFallback ||
      canReadAdmissionsFallback ||
      canReadLibraryFallback
    ) {
      void moduleSummaryQuery.refetch();
    }
  };

  const addBranch = async (branch, documents) => {
    const existingAccount = getMockSchoolAccount();
    const currentSchool = school || existingAccount?.school;
    const schoolId = existingAccount?.schoolId || currentSchool?.id;
    if (!currentSchool || !schoolId) {
      notifyError(
        "Create a school profile through the school API before adding a branch.",
      );
      return false;
    }

    try {
      const updatedSchool = await addSchoolBranch(schoolId, branch, documents);
      const updatedAdmin =
        updatedSchool.primaryAdmin ||
        primaryAdmin ||
        existingAccount?.primaryAdmin;
      saveMockSchoolAccount({
        ...existingAccount,
        schoolId,
        school: updatedSchool,
        primaryAdmin: updatedAdmin,
        requiresPasswordChange: false,
      });
      setSchool(updatedSchool);
      setPrimaryAdmin(updatedAdmin);
      queryClient.setQueryData(schoolQueryKeys.detail(schoolId), updatedSchool);
      queryClient.setQueryData(
        schoolQueryKeys.current(schoolId),
        updatedSchool,
      );
      queryClient.setQueryData(
        schoolQueryKeys.overview(schoolId, branchScope),
        updatedSchool,
      );
      void queryClient.invalidateQueries({
        queryKey: ["schools", "overview", schoolId],
      });
      notifySuccess("School branch added.");
      return true;
    } catch (error) {
      notifyError(error);
      return false;
    }
  };

  return (
    <PageContainer width="wide" className="space-y-8">
      <section className="relative overflow-hidden rounded-3xl bg-sidebar p-5 text-white shadow-[0_20px_55px_-35px_rgba(13,47,34,0.75)] sm:p-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 opacity-60"
          style={{
            background:
              "radial-gradient(circle at 88% 12%, rgba(102,190,137,0.32), transparent 34%), radial-gradient(circle at 5% 100%, rgba(232,244,238,0.08), transparent 38%)",
          }}
        />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-end sm:justify-between sm:gap-6">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-[0.16em] text-mint-strong">
              School overview
            </p>
            <h1 className="mt-2.5 break-words text-2xl font-semibold tracking-tight sm:mt-3 sm:text-4xl">
              Welcome back, {firstName}
            </h1>
            <p className="mt-2 max-w-2xl text-sm leading-6 text-white/65">
              {school
                ? `${schoolName} is ready. You can continue setting up your school profile and locations.`
                : "Your school workspace at a glance. Complete school setup to get your workspace ready."}
            </p>
          </div>
          {school && !isBranchAdmin ? (
            <button
              type="button"
              onClick={() => {
                setIsAddingBranch((open) => !open);
              }}
              className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-mint-strong px-4 text-sm font-semibold text-forest transition-colors hover:bg-white focus-visible:ring-4 focus-visible:ring-mint-strong/50 focus-visible:outline-none sm:w-auto"
            >
              <Plus aria-hidden="true" className="size-4" />
              Add branch
            </button>
          ) : !isBranchAdmin ? (
            <Link
              to="/onboarding"
              className="inline-flex min-h-11 w-full shrink-0 items-center justify-center gap-2 rounded-xl bg-mint-strong px-4 text-sm font-semibold text-forest transition-colors hover:bg-white focus-visible:ring-4 focus-visible:ring-mint-strong/50 focus-visible:outline-none sm:w-auto"
            >
              Onboard school
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          ) : (
            <span className="inline-flex min-h-11 self-start items-center gap-2 rounded-xl border border-white/20 bg-white/[0.08] px-4 text-sm font-semibold text-white/85 sm:self-auto">
              <Building2
                aria-hidden="true"
                className="size-4 text-mint-strong"
              />
              {user?.branchAdminTitle === "HEAD_TEACHER"
                ? "Head Teacher"
                : user?.branchAdminTitle === "PRINCIPAL"
                  ? "Principal"
                  : "Branch Admin"}
            </span>
          )}
        </div>
        {primaryAdmin ? (
          <div className="relative mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-white/10 pt-4 text-xs text-white/65">
            <span className="font-semibold text-white">
              Primary school admin
            </span>
            <span className="break-words">{primaryAdmin.name}</span>
            <span className="break-all">{primaryAdmin.email}</span>
            <span>{primaryAdmin.mobile}</span>
          </div>
        ) : null}
      </section>

      {school?.schoolType === "multi-branch" &&
      !isSuperAdmin &&
      !isBranchAdmin ? (
        <section className="flex flex-col gap-4 rounded-2xl border border-line bg-white p-4 shadow-[0_12px_35px_-28px_rgba(13,47,34,0.35)] sm:flex-row sm:items-center sm:justify-between sm:p-5">
          <div className="flex items-start gap-3">
            <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-mint text-forest">
              <Building2 aria-hidden="true" className="size-[18px]" />
            </span>
            <div>
              <h2 className="text-sm font-semibold text-deep">
                Dashboard view
              </h2>
              <p className="mt-1 text-xs leading-5 text-muted">
                Choose an individual branch or view school-wide totals and
                locations.
              </p>
            </div>
          </div>
          <div className="w-full sm:max-w-xs">
            <label
              htmlFor="branch-scope"
              className="mb-1.5 block text-xs font-semibold text-deep"
            >
              School / branch
            </label>
            <select
              id="branch-scope"
              value={branchScope}
              onChange={(event) => setBranchScope(event.target.value)}
              className="h-11 w-full rounded-xl border border-line bg-white px-3 text-sm text-ink outline-none transition focus:border-forest focus:ring-4 focus:ring-mint"
            >
              <option value="all">All school · {schoolName}</option>
              {branches.map((branch, index) => (
                <option
                  key={`${branch.name}-${index}`}
                  value={branch.id || String(index)}
                >
                  {branch.name}
                </option>
              ))}
            </select>
          </div>
        </section>
      ) : null}

      {selectedBranch ? (
        <section
          aria-live="polite"
          className="flex flex-col gap-2 rounded-2xl border border-forest/10 bg-mint/45 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-forest">
              Branch view
            </p>
            <h2 className="mt-1 text-base font-semibold text-deep">
              {selectedBranch.name}
            </h2>
          </div>
          <p className="text-sm text-muted">
            {[
              selectedBranch.area,
              selectedBranch.ward,
              selectedBranch.subCounty,
              selectedBranch.county,
            ]
              .filter(Boolean)
              .join(", ") || "Location details not provided"}
          </p>
        </section>
      ) : null}

      <DashboardSummary
        summary={activeSummary}
        school={school}
        selectedBranch={selectedBranch}
        user={user}
        hasSchool={Boolean(selectedSchoolId || school)}
        isLoading={isSummaryLoading}
        isError={isSummaryError}
        errorMessage={summaryErrorMessage}
        onRetry={handleRefreshSummary}
        onRefresh={
          canQuerySchoolOverview ||
          canReadFeesFallback ||
          canReadStudentsFallback ||
          canReadAdmissionsFallback ||
          canReadLibraryFallback
            ? handleRefreshSummary
            : undefined
        }
        isRefreshing={isSummaryFetching}
      />

      {canViewAttendance ? (
        <RecentAttendance
          attendance={recentAttendanceQuery.data}
          selectedBranch={selectedBranch}
          user={user}
          hasSchool={Boolean(selectedSchoolId || school)}
          isLoading={recentAttendanceQuery.isLoading}
          isError={recentAttendanceQuery.isError}
          errorMessage={recentAttendanceQuery.error?.message}
          onRetry={() => void recentAttendanceQuery.refetch()}
          onRefresh={() => void recentAttendanceQuery.refetch()}
          isRefreshing={recentAttendanceQuery.isFetching}
        />
      ) : null}

      <UpcomingEvents
        eventsData={upcomingEventsQuery.data}
        selectedDate={eventDateFilter}
        onDateChange={setEventDateFilter}
        rangeWindow={eventRangeWindow}
        onRangeChange={setEventRangeWindow}
        user={user}
        hasSchool={Boolean(selectedSchoolId || school)}
        isLoading={upcomingEventsQuery.isLoading}
        isError={upcomingEventsQuery.isError}
        errorMessage={upcomingEventsQuery.error?.message}
        onRetry={() => void upcomingEventsQuery.refetch()}
        onRefresh={() => void upcomingEventsQuery.refetch()}
        isRefreshing={upcomingEventsQuery.isFetching}
      />

      <SchoolCalendarSection
        schoolId={selectedSchoolId}
        isSuperAdmin={isSuperAdmin}
        user={user}
        hasSchool={Boolean(selectedSchoolId || school)}
        showFullCalendarLink
      />

      {canViewRecentActivities ? (
        <RecentActivities
          logsData={recentActivitiesQuery.data?.data}
          category={activityCategory}
          onCategoryChange={setActivityCategory}
          hasSchool={Boolean(selectedSchoolId || school)}
          isLoading={recentActivitiesQuery.isLoading}
          isError={recentActivitiesQuery.isError}
          errorMessage={recentActivitiesQuery.error?.message}
          onRetry={() => void recentActivitiesQuery.refetch()}
          onRefresh={() => void recentActivitiesQuery.refetch()}
          isRefreshing={recentActivitiesQuery.isFetching}
        />
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
        <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-deep">
                {selectedBranch ? "Branch location" : "School locations"}
              </h2>
              <p className="mt-1 text-sm text-muted">
                {selectedBranch
                  ? `Location details for ${selectedBranch.name}.`
                  : "Your school campuses and their locations."}
              </p>
            </div>
            <span className="flex size-9 items-center justify-center rounded-xl bg-mint text-forest">
              <MapPin aria-hidden="true" className="size-4" />
            </span>
          </div>

          {displayedBranches.length ? (
            <ul className="mt-5 divide-y divide-line">
              {displayedBranches.map((branch, index) => (
                <li
                  key={`${branch.name}-${index}`}
                  className="flex items-start gap-3 py-4 first:pt-0 last:pb-0"
                >
                  <span className="mt-0.5 flex size-9 shrink-0 items-center justify-center rounded-xl bg-page text-forest">
                    <Building2 aria-hidden="true" className="size-4" />
                  </span>
                  <div className="min-w-0">
                    <p className="text-sm font-semibold text-deep">
                      {branch.name}
                    </p>
                    <p className="mt-1 text-xs text-muted">
                      {[
                        branch.area,
                        branch.ward,
                        branch.subCounty,
                        branch.county,
                      ]
                        .filter(Boolean)
                        .join(", ") || "Location details not provided"}
                    </p>
                    {branch.nearestLandmark ? (
                      <p className="mt-1 text-xs text-muted">
                        Near {branch.nearestLandmark}
                      </p>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          ) : (
            <div className="mt-5 rounded-xl bg-page/80 px-4 py-5 text-sm text-muted">
              No school locations yet.
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-white p-5 sm:p-6">
          <h2 className="text-base font-semibold text-deep">
            Get your workspace ready
          </h2>
          <p className="mt-1 text-sm text-muted">
            Begin with the school profile. More tools will be available as your
            workspace grows.
          </p>
          <div className="mt-5 rounded-xl border border-line bg-page/70 p-4">
            <div className="flex items-center gap-3">
              <span className="flex size-9 items-center justify-center rounded-xl bg-mint text-forest">
                <School aria-hidden="true" className="size-4" />
              </span>
              <div>
                <p className="text-sm font-semibold text-deep">
                  {school
                    ? school.schoolType === "multi-branch"
                      ? "Multiple branches"
                      : "Standalone school"
                    : "Set up your school"}
                </p>
                <p className="mt-0.5 text-xs text-muted">{schoolName}</p>
              </div>
            </div>
            <div className="mt-4 h-1.5 overflow-hidden rounded-full bg-mint">
              <div
                className="h-full rounded-full bg-forest"
                style={{
                  width: school ? "100%" : schoolLocation ? "50%" : "0%",
                }}
              />
            </div>
            <p className="mt-2 text-right text-[11px] font-medium text-muted">
              {school
                ? school.schoolType === "multi-branch"
                  ? `${branches.length} branches`
                  : "Standalone school"
                : "Setup not started"}
            </p>
          </div>
          <Link
            to={school ? "/school/profile" : "/onboarding"}
            className="mt-4 inline-flex min-h-10 items-center gap-2 text-sm font-semibold text-accent transition-colors hover:text-accent-dark focus-visible:ring-2 focus-visible:ring-mint focus-visible:outline-none"
          >
            {school ? "Update school details" : "Start school onboarding"}
            <ArrowRight aria-hidden="true" className="size-4" />
          </Link>
        </section>
      </div>

      {isAddingBranch ? (
        <AddBranchForm
          schoolName={schoolName}
          onAdd={addBranch}
          onCancel={() => {
            setIsAddingBranch(false);
          }}
        />
      ) : null}
    </PageContainer>
  );
}
