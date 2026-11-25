import { useEffect, useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  BadgeCheck,
  BarChart3,
  CalendarClock,
  CheckCircle2,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
  ShieldCheck,
  Trash2,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { cn } from "../../lib/cn.js";
import { canAccessAllPagesInDevelopment } from "../../lib/developmentPageAccess.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";
import {
  cancelVisit,
  deleteStudentGuardian,
  deleteVisitPurpose,
  getVisitorReports,
  getVisitorSettings,
  getVisitorsMetadata,
  listBlacklist,
  listOnSiteVisits,
  listPickups,
  listStudentGuardians,
  listVisitPurposes,
  listVisitorParentChildren,
  listVisits,
  removeFromBlacklist,
  runVisitorLifecycleJobs,
  searchVisitors,
  updateVisitorSettings,
} from "../../lib/visitorsApi.js";
import {
  BlacklistModal,
  CheckInExpectedModal,
  CheckOutModal,
  DenyVisitModal,
  GuardianFormModal,
  PickupReleaseModal,
  PurposeFormModal,
  VisitorFormModal,
  WalkInOrPreRegisterModal,
} from "./VisitorModals.jsx";
import {
  PICKUP_REASON_LABELS,
  PICKUP_VERIFICATION_LABELS,
  VISITOR_ID_TYPE_LABELS,
  VISIT_STATUS_LABELS,
  formatVisitDate,
  formatVisitDateTime,
  formatVisitDuration,
  formatVisitTime,
  getVisitStatusTone,
  inputControlClass,
  selectControlClass,
  visitorQueryKeys,
} from "./visitorConstants.js";

const numberFormatter = new Intl.NumberFormat("en-US");

function MetricCard({ label, value, detail, active = false, onClick = null }) {
  const Component = onClick ? "button" : "div";
  return (
    <Component
      type={onClick ? "button" : undefined}
      onClick={onClick || undefined}
      className={cn(
        "rounded-2xl border bg-surface px-4 py-4 text-left transition-colors sm:px-5",
        active
          ? "border-forest bg-soft/60"
          : "border-line",
        onClick && "cursor-pointer hover:border-line-strong hover:bg-page/70",
      )}
    >
      <p className="text-xs font-medium text-muted">{label}</p>
      <p className="mt-2 text-2xl font-semibold tracking-tight text-deep tabular-nums">
        {numberFormatter.format(Number(value || 0))}
      </p>
      {detail ? <p className="mt-1 text-xs text-muted">{detail}</p> : null}
    </Component>
  );
}

function ParentVisitorPortal({ schoolId }) {
  const queryClient = useQueryClient();
  const [selectedChildId, setSelectedChildId] = useState("");
  const [guardianModal, setGuardianModal] = useState(null);
  const [confirmDeleteGuardian, setConfirmDeleteGuardian] = useState(null);
  const [pickupDate, setPickupDate] = useState("");

  const childrenQuery = useQuery({
    queryKey: visitorQueryKeys.parentChildren(schoolId),
    queryFn: ({ signal }) => listVisitorParentChildren({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const children = Array.isArray(childrenQuery.data)
    ? childrenQuery.data
    : childrenQuery.data?.children || [];
  const activeChildId =
    children.find((c) => c.id === selectedChildId)?.id ||
    children[0]?.id ||
    "";
  const activeChild = children.find((c) => c.id === activeChildId) || null;

  const guardiansQuery = useQuery({
    queryKey: visitorQueryKeys.guardians(schoolId, activeChildId, true),
    queryFn: ({ signal }) =>
      listStudentGuardians({
        schoolId,
        studentId: activeChildId,
        isParent: true,
        signal,
      }),
    enabled: Boolean(schoolId && activeChildId),
  });

  const pickupsQuery = useQuery({
    queryKey: visitorQueryKeys.pickups(schoolId, {
      studentId: activeChildId,
      date: pickupDate,
      isParent: true,
    }),
    queryFn: ({ signal }) =>
      listPickups({
        schoolId,
        studentId: activeChildId,
        date: pickupDate || undefined,
        isParent: true,
        signal,
      }),
    enabled: Boolean(schoolId && activeChildId),
  });

  const deleteGuardianMutation = useMutation({
    mutationFn: (guardian) =>
      deleteStudentGuardian({
        schoolId,
        studentId: activeChildId,
        guardianId: guardian.id,
        isParent: true,
      }),
    onSuccess: () => {
      notifySuccess("Authorized collector removed.");
      setConfirmDeleteGuardian(null);
      queryClient.invalidateQueries({
        queryKey: visitorQueryKeys.guardians(schoolId, activeChildId, true),
      });
    },
    onError: (err) => notifyError(err.message),
  });

  if (childrenQuery.isLoading) {
    return (
      <PageContainer width="wide" className="py-2">
        <LoadingState label="Loading authorized pickup records…" />
      </PageContainer>
    );
  }

  if (childrenQuery.isError) {
    return (
      <PageContainer width="wide" className="py-2">
        <RetryState
          title="Unable to load authorized pickup portal"
          message={childrenQuery.error.message}
          onRetry={() => childrenQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const guardians = guardiansQuery.data?.guardians || [];
  const linkedParents = guardiansQuery.data?.linkedParents || [];
  const pickups = pickupsQuery.data?.pickups || [];

  return (
    <PageContainer width="wide" className="space-y-6 py-2">
      <header className="flex flex-col gap-4 border-b border-line-soft pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-forest">
            Safeguarding &amp; pickup authorization
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep sm:text-3xl">
            Authorized collectors &amp; pickups
          </h1>
          <p className="mt-1 text-sm text-muted">
            Manage who may collect your child from school and review release
            history.
          </p>
        </div>
        {activeChild ? (
          <Button
            type="button"
            onClick={() => setGuardianModal({ guardian: null })}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            <Plus aria-hidden="true" className="size-4" />
            Add authorized collector
          </Button>
        ) : null}
      </header>

      {children.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center">
          <Users
            aria-hidden="true"
            className="mx-auto size-8 text-muted/70"
          />
          <h2 className="mt-3 text-base font-semibold text-deep">
            No linked students found
          </h2>
          <p className="mt-1 text-sm text-muted">
            Contact the school office to link your parent profile to your
            children.
          </p>
        </div>
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            {children.map((child) => {
              const selected = child.id === activeChildId;
              return (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedChildId(child.id)}
                  className={cn(
                    "min-h-11 rounded-xl border px-4 py-2 text-left text-sm font-semibold transition-colors sm:min-h-10",
                    selected
                      ? "border-forest bg-forest text-on-forest"
                      : "border-line bg-surface text-deep hover:bg-soft",
                  )}
                >
                  <span>{child.fullName}</span>
                  {child.className || child.admissionNo ? (
                    <span
                      className={cn(
                        "ml-2 text-xs font-normal",
                        selected ? "text-white/80" : "text-muted",
                      )}
                    >
                      {[child.className, child.admissionNo]
                        .filter(Boolean)
                        .join(" · ")}
                    </span>
                  ) : null}
                </button>
              );
            })}
          </div>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-line-soft pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-deep">
                  Authorized collectors for {activeChild?.fullName}
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Gate staff check government ID against this list at pickup.
                </p>
              </div>
              {linkedParents.length > 0 ? (
                <p className="text-xs text-muted">
                  Linked parents:{" "}
                  <span className="font-medium text-deep">
                    {linkedParents.map((p) => p.fullName).join(", ")}
                  </span>
                </p>
              ) : null}
            </div>

            {guardiansQuery.isLoading ? (
              <div className="py-6">
                <LoadingState label="Loading authorized collectors…" />
              </div>
            ) : guardians.length === 0 ? (
              <div className="py-8 text-center">
                <p className="text-sm font-medium text-deep">
                  No additional authorized collectors added yet
                </p>
                <p className="mt-1 text-xs text-muted">
                  Add trusted relatives or drivers so reception can verify them
                  quickly.
                </p>
                <Button
                  type="button"
                  onClick={() => setGuardianModal({ guardian: null })}
                  className="mt-4 h-10"
                >
                  <Plus aria-hidden="true" className="size-4" />
                  Add collector
                </Button>
              </div>
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {guardians.map((guardian) => (
                  <article
                    key={guardian.id}
                    className="flex flex-col justify-between rounded-xl border border-line bg-page/50 p-4"
                  >
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-deep">
                            {guardian.fullName}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted">
                            {guardian.relationship}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            guardian.isActive ? "text-forest" : "text-muted",
                          )}
                        >
                          {guardian.isActive ? "Active" : "Paused"}
                        </span>
                      </div>
                      <dl className="mt-3 space-y-1 text-xs text-muted tabular-nums">
                        <div>
                          <dt className="inline">Phone: </dt>
                          <dd className="inline font-medium text-deep">
                            {guardian.phone}
                          </dd>
                        </div>
                        <div>
                          <dt className="inline">ID: </dt>
                          <dd className="inline font-medium text-deep">
                            {guardian.maskedIdNumber || guardian.idNumber}
                          </dd>
                        </div>
                      </dl>
                    </div>
                    <div className="mt-4 flex items-center gap-2 border-t border-line-soft pt-3">
                      <button
                        type="button"
                        onClick={() => setGuardianModal({ guardian })}
                        className="inline-flex min-h-9 flex-1 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep transition-colors hover:bg-soft"
                      >
                        <Pencil aria-hidden="true" className="size-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteGuardian(guardian)}
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-error transition-colors hover:bg-error-soft"
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        Remove
                      </button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
            <div className="flex flex-col gap-3 border-b border-line-soft pb-4 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-deep">
                  Pickup release history
                </h2>
                <p className="mt-0.5 text-xs text-muted">
                  Timestamped sign-out log verified by school staff.
                </p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  aria-label="Filter pickups by date"
                  value={pickupDate}
                  onChange={(e) => setPickupDate(e.target.value)}
                  className={cn(inputControlClass, "sm:w-44")}
                />
                {pickupDate ? (
                  <button
                    type="button"
                    onClick={() => setPickupDate("")}
                    className="min-h-10 rounded-xl border border-line px-3 text-xs font-semibold text-muted hover:bg-soft hover:text-deep"
                  >
                    Clear
                  </button>
                ) : null}
              </div>
            </div>

            {pickupsQuery.isLoading ? (
              <div className="py-6">
                <LoadingState label="Loading pickup history…" />
              </div>
            ) : pickups.length === 0 ? (
              <p className="py-8 text-center text-sm text-muted">
                No pickup releases recorded for this selection.
              </p>
            ) : (
              <div className="mt-4 divide-y divide-line-soft">
                {pickups.map((pickup) => (
                  <div
                    key={pickup.id}
                    className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-deep">
                        Released to {pickup.pickedUpByName}
                        <span className="ml-1.5 font-normal text-muted">
                          ({pickup.pickedUpByRelation})
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        {PICKUP_REASON_LABELS[pickup.reason] || pickup.reason} ·{" "}
                        {PICKUP_VERIFICATION_LABELS[pickup.verifiedAgainst] ||
                          pickup.verifiedAgainst}
                        {pickup.authorizedByName
                          ? ` · Signed out by ${pickup.authorizedByName}`
                          : ""}
                      </p>
                    </div>
                    <p className="shrink-0 text-xs font-medium text-deep tabular-nums">
                      {formatVisitDateTime(pickup.releasedAt)}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {guardianModal ? (
        <GuardianFormModal
          schoolId={schoolId}
          studentId={activeChildId}
          isParent
          guardian={guardianModal.guardian}
          onClose={() => setGuardianModal(null)}
          onCompleted={() => {
            setGuardianModal(null);
            queryClient.invalidateQueries({
              queryKey: visitorQueryKeys.guardians(schoolId, activeChildId, true),
            });
          }}
        />
      ) : null}

      {confirmDeleteGuardian ? (
        <ConfirmationDialog
          title="Remove authorized collector?"
          description={`${confirmDeleteGuardian.fullName} will no longer appear on the approved gate pickup list for ${activeChild?.fullName || "this student"}.`}
          confirmLabel="Remove collector"
          isDestructive
          isPending={deleteGuardianMutation.isPending}
          onCancel={() => setConfirmDeleteGuardian(null)}
          onConfirm={() => deleteGuardianMutation.mutate(confirmDeleteGuardian)}
        />
      ) : null}
    </PageContainer>
  );
}

export function VisitorsPage() {
  const actor = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const isPlatformAdmin =
    actor?.role === "SUPER_ADMIN" && !actor?.isImpersonated;
  const hasDevAccess = canAccessAllPagesInDevelopment(actor);

  const [supportSchoolId, setSupportSchoolId] = useState(
    () => window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
  );
  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const syncScope = () => {
      setSupportSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
    };
    window.addEventListener("schoolSmisSupportScopeChanged", syncScope);
    return () =>
      window.removeEventListener("schoolSmisSupportScopeChanged", syncScope);
  }, [isPlatformAdmin]);

  const schoolId =
    actor?.schoolId || (isPlatformAdmin || hasDevAccess ? supportSchoolId : "") || "school-1";

  const isParentOnly = actor?.role === "PARENT" && !hasDevAccess;

  if (isParentOnly) {
    return <ParentVisitorPortal schoolId={schoolId} />;
  }

  return (
    <StaffVisitorWorkspace
      schoolId={schoolId}
      actor={actor}
      hasDevAccess={hasDevAccess}
      queryClient={queryClient}
    />
  );
}

function StaffVisitorWorkspace({
  schoolId,
  actor,
  hasDevAccess,
  queryClient,
}) {
  const isAdminOrManager =
    hasDevAccess ||
    ["SUPER_ADMIN", "ADMIN", "MANAGER"].includes(actor?.role);
  const isGateOperator =
    isAdminOrManager ||
    actor?.role === "BRANCH_ADMIN" ||
    (actor?.role === "STAFF" && actor?.modulePermissions?.includes("VISITORS"));

  const [activeTab, setActiveTab] = useState("gate");
  const [visitViewMode, setVisitViewMode] = useState("all");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [purposeFilter, setPurposeFilter] = useState("");
  const [hostFilter, setHostFilter] = useState("");
  const [visitDate, setVisitDate] = useState("");
  const [flaggedOnly, setFlaggedOnly] = useState(false);

  const [directorySearch, setDirectorySearch] = useState("");
  const [includeRemovedBlacklist, setIncludeRemovedBlacklist] = useState(false);

  const [pickupStudentFilter, setPickupStudentFilter] = useState("");
  const [pickupDateFilter, setPickupDateFilter] = useState("");
  const [guardianStudentId, setGuardianStudentId] = useState("");

  const [reportFromDate, setReportFromDate] = useState(() =>
    new Date(Date.now() - 29 * 86_400_000).toISOString().slice(0, 10),
  );
  const [reportToDate, setReportToDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [reportPurposeId, setReportPurposeId] = useState("");

  const [entryModal, setEntryModal] = useState(null);
  const [checkInVisitTarget, setCheckInVisitTarget] = useState(null);
  const [checkOutVisitTarget, setCheckOutVisitTarget] = useState(null);
  const [denyVisitTarget, setDenyVisitTarget] = useState(null);
  const [confirmCancelVisit, setConfirmCancelVisit] = useState(null);
  const [pickupModalOpen, setPickupModalOpen] = useState(false);
  const [guardianModal, setGuardianModal] = useState(null);
  const [confirmDeleteGuardian, setConfirmDeleteGuardian] = useState(null);
  const [visitorModal, setVisitorModal] = useState(null);
  const [blacklistModal, setBlacklistModal] = useState(null);
  const [confirmRemoveBlacklist, setConfirmRemoveBlacklist] = useState(null);
  const [purposeModal, setPurposeModal] = useState(null);
  const [confirmDeletePurpose, setConfirmDeletePurpose] = useState(null);

  const metaQuery = useQuery({
    queryKey: visitorQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getVisitorsMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const onSiteQuery = useQuery({
    queryKey: visitorQueryKeys.onSite(schoolId),
    queryFn: ({ signal }) => listOnSiteVisits({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const visitsFilterObj = useMemo(
    () => ({
      date: visitDate || undefined,
      status:
        visitViewMode === "expected"
          ? "EXPECTED"
          : visitViewMode === "onsite"
            ? "CHECKED_IN"
            : statusFilter || undefined,
      purposeId: purposeFilter || undefined,
      hostStaffId: hostFilter || undefined,
      search: search || undefined,
      flaggedOnly: visitViewMode === "flagged" || flaggedOnly || undefined,
      page: 1,
      pageSize: 40,
    }),
    [
      visitDate,
      visitViewMode,
      statusFilter,
      purposeFilter,
      hostFilter,
      search,
      flaggedOnly,
    ],
  );

  const visitsQuery = useQuery({
    queryKey: visitorQueryKeys.visits(schoolId, visitsFilterObj),
    queryFn: ({ signal }) =>
      listVisits({ schoolId, ...visitsFilterObj }, { signal }),
    enabled: Boolean(schoolId) && activeTab === "gate",
  });

  const directoryQuery = useQuery({
    queryKey: visitorQueryKeys.directory(schoolId, { search: directorySearch }),
    queryFn: ({ signal }) =>
      searchVisitors(
        { schoolId, search: directorySearch, page: 1, pageSize: 40 },
        { signal },
      ),
    enabled: Boolean(schoolId) && activeTab === "directory",
  });

  const pickupsQuery = useQuery({
    queryKey: visitorQueryKeys.pickups(schoolId, {
      studentId: pickupStudentFilter,
      date: pickupDateFilter,
    }),
    queryFn: ({ signal }) =>
      listPickups(
        {
          schoolId,
          studentId: pickupStudentFilter || undefined,
          date: pickupDateFilter || undefined,
        },
        { signal },
      ),
    enabled: Boolean(schoolId) && activeTab === "pickups",
  });

  const meta = metaQuery.data;
  const purposes = meta?.purposes || [];
  const hosts = meta?.hosts || [];
  const students = meta?.students || [];
  const activeGuardianStudentId = guardianStudentId || students[0]?.id || "";

  const guardiansQuery = useQuery({
    queryKey: visitorQueryKeys.guardians(
      schoolId,
      activeGuardianStudentId,
      false,
    ),
    queryFn: ({ signal }) =>
      listStudentGuardians({
        schoolId,
        studentId: activeGuardianStudentId,
        isParent: false,
        signal,
      }),
    enabled:
      Boolean(schoolId && activeGuardianStudentId) &&
      activeTab === "pickups" &&
      isGateOperator,
  });

  const blacklistQuery = useQuery({
    queryKey: visitorQueryKeys.blacklist(schoolId, includeRemovedBlacklist),
    queryFn: ({ signal }) =>
      listBlacklist(
        { schoolId, includeRemoved: includeRemovedBlacklist },
        { signal },
      ),
    enabled: Boolean(schoolId) && activeTab === "watchlist" && isGateOperator,
  });

  const reportsQuery = useQuery({
    queryKey: visitorQueryKeys.reports(schoolId, {
      fromDate: reportFromDate,
      toDate: reportToDate,
      purposeId: reportPurposeId,
    }),
    queryFn: ({ signal }) =>
      getVisitorReports(
        {
          schoolId,
          fromDate: reportFromDate || undefined,
          toDate: reportToDate || undefined,
          purposeId: reportPurposeId || undefined,
        },
        { signal },
      ),
    enabled: Boolean(schoolId) && activeTab === "reports" && isGateOperator,
  });

  const settingsQuery = useQuery({
    queryKey: visitorQueryKeys.settings(schoolId),
    queryFn: ({ signal }) => getVisitorSettings({ schoolId, signal }),
    enabled: Boolean(schoolId) && activeTab === "reports" && isAdminOrManager,
  });

  const purposesManageQuery = useQuery({
    queryKey: visitorQueryKeys.purposes(schoolId),
    queryFn: ({ signal }) => listVisitPurposes({ schoolId, signal }),
    enabled: Boolean(schoolId) && activeTab === "reports" && isAdminOrManager,
  });

  const invalidateVisitorQueries = () => {
    queryClient.invalidateQueries({ queryKey: visitorQueryKeys.all });
  };

  const cancelVisitMutation = useMutation({
    mutationFn: (visit) => cancelVisit({ schoolId, visitId: visit.id }),
    onSuccess: () => {
      notifySuccess("Pre-registered visit cancelled.");
      setConfirmCancelVisit(null);
      invalidateVisitorQueries();
    },
    onError: (err) => notifyError(err.message),
  });

  const removeBlacklistMutation = useMutation({
    mutationFn: (entry) =>
      removeFromBlacklist({ schoolId, entryId: entry.id }),
    onSuccess: () => {
      notifySuccess("Visitor removed from active watchlist.");
      setConfirmRemoveBlacklist(null);
      invalidateVisitorQueries();
    },
    onError: (err) => notifyError(err.message),
  });

  const deleteGuardianMutation = useMutation({
    mutationFn: (guardian) =>
      deleteStudentGuardian({
        schoolId,
        studentId: activeGuardianStudentId,
        guardianId: guardian.id,
        isParent: false,
      }),
    onSuccess: () => {
      notifySuccess("Authorized guardian removed.");
      setConfirmDeleteGuardian(null);
      invalidateVisitorQueries();
    },
    onError: (err) => notifyError(err.message),
  });

  const deletePurposeMutation = useMutation({
    mutationFn: (purpose) =>
      deleteVisitPurpose({ schoolId, purposeId: purpose.id }),
    onSuccess: () => {
      notifySuccess("Visit purpose deleted.");
      setConfirmDeletePurpose(null);
      invalidateVisitorQueries();
    },
    onError: (err) => notifyError(err.message),
  });

  const lifecycleMutation = useMutation({
    mutationFn: ({ runRetention }) =>
      runVisitorLifecycleJobs({ schoolId, runRetention }),
    onSuccess: (res) => {
      notifySuccess(
        `Lifecycle sync complete: ${res?.noShowMarked || 0} no-shows marked, ${res?.eodFlagged || 0} EOD alerts flagged.`,
      );
      invalidateVisitorQueries();
    },
    onError: (err) => notifyError(err.message),
  });

  const [policyDraft, setPolicyDraft] = useState(null);
  const currentSettings = settingsQuery.data || meta?.settings || {};
  const badgePrefixValue =
    policyDraft?.badgePrefix ?? currentSettings.badgePrefix ?? "VIS";
  const noShowWindowValue =
    policyDraft?.noShowWindowMinutes ??
    currentSettings.noShowWindowMinutes ??
    60;
  const eodFlagHourValue =
    policyDraft?.eodFlagHour ?? currentSettings.eodFlagHour ?? 18;
  const retentionDaysValue =
    policyDraft?.retentionDays ?? currentSettings.retentionDays ?? 365;

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      updateVisitorSettings({
        schoolId,
        badgePrefix: String(badgePrefixValue || "VIS").trim().toUpperCase(),
        noShowWindowMinutes: Number(noShowWindowValue),
        eodFlagHour: Number(eodFlagHourValue),
        retentionDays: Number(retentionDaysValue),
      }),
    onSuccess: () => {
      notifySuccess("Visitor policy settings saved.");
      setPolicyDraft(null);
      invalidateVisitorQueries();
    },
    onError: (err) => notifyError(err.message),
  });

  if (metaQuery.isLoading) {
    return (
      <PageContainer width="wide" className="py-2">
        <LoadingState label="Loading visitor management desk…" />
      </PageContainer>
    );
  }

  if (metaQuery.isError) {
    return (
      <PageContainer width="wide" className="py-2">
        <RetryState
          title="Unable to load visitor module"
          message={metaQuery.error.message}
          onRetry={() => metaQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const onSiteVisits = Array.isArray(onSiteQuery.data)
    ? onSiteQuery.data
    : onSiteQuery.data?.visits || [];
  const summary = onSiteQuery.data?.summary || {
    onSiteCount: onSiteVisits.length,
    flaggedUnclosedCount: onSiteVisits.filter((v) => v.flaggedUnclosedAt).length,
    expectedTodayCount: 0,
    checkedOutTodayCount: 0,
  };
  const visitsList = visitsQuery.data?.visits || [];
  const directoryVisitors = directoryQuery.data?.visitors || [];
  const pickupsList = pickupsQuery.data?.pickups || [];
  const guardiansList = guardiansQuery.data?.guardians || [];
  const linkedParentsList = guardiansQuery.data?.linkedParents || [];
  const blacklistEntries = Array.isArray(blacklistQuery.data)
    ? blacklistQuery.data
    : blacklistQuery.data?.entries || [];
  const reportsData = reportsQuery.data;
  const managedPurposes = Array.isArray(purposesManageQuery.data)
    ? purposesManageQuery.data
    : purposesManageQuery.data?.purposes || purposes;

  const tabs = [
    { id: "gate", label: "Gate desk & visits" },
    { id: "pickups", label: "Pickups & guardians" },
    { id: "directory", label: "Visitor directory" },
    ...(isGateOperator ? [{ id: "watchlist", label: "Watchlist" }] : []),
    ...(isGateOperator
      ? [
          {
            id: "reports",
            label: isAdminOrManager ? "Reports & settings" : "Reports",
          },
        ]
      : []),
  ];

  const hasGateFilters = Boolean(
    search ||
      statusFilter ||
      purposeFilter ||
      hostFilter ||
      visitDate ||
      flaggedOnly ||
      visitViewMode !== "all",
  );

  return (
    <PageContainer width="wide" className="space-y-6 py-2">
      <header className="flex flex-col gap-4 border-b border-line-soft pb-5 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-xs font-semibold text-forest">
            Campus security &amp; reception
          </p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep sm:text-3xl">
            Visitor &amp; gate management
          </h1>
          <p className="mt-1 text-sm text-muted">
            {isGateOperator
              ? "Check in walk-ins, verify scheduled guests, authorize student pickups, and track on-site badges."
              : "Pre-register your expected guests, approve arrivals, and view campus visits hosted by you."}
          </p>
        </div>

        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
          <button
            type="button"
            onClick={() => setEntryModal({ mode: "pre-register", visitor: null })}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep whitespace-nowrap transition-colors hover:bg-soft focus-visible:ring-3 focus-visible:ring-forest/20 focus-visible:outline-none sm:h-10 sm:w-auto"
          >
            <CalendarClock aria-hidden="true" className="size-4 text-forest" />
            Pre-register visitor
          </button>
          {isGateOperator ? (
            <Button
              type="button"
              onClick={() => setEntryModal({ mode: "walk-in", visitor: null })}
              className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
            >
              <UserPlus aria-hidden="true" className="size-4" />
              Walk-in check-in
            </Button>
          ) : null}
        </div>
      </header>

      <section
        aria-label="Live gate metrics"
        className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4"
      >
        <MetricCard
          label="On-site now"
          value={summary.onSiteCount}
          detail="Active visitor badges"
          active={activeTab === "gate" && visitViewMode === "onsite"}
          onClick={() => {
            setActiveTab("gate");
            setVisitViewMode((curr) => (curr === "onsite" ? "all" : "onsite"));
          }}
        />
        <MetricCard
          label="Expected today"
          value={summary.expectedTodayCount}
          detail="Pre-registered arrivals"
          active={activeTab === "gate" && visitViewMode === "expected"}
          onClick={() => {
            setActiveTab("gate");
            setVisitViewMode((curr) =>
              curr === "expected" ? "all" : "expected",
            );
          }}
        />
        <MetricCard
          label="Checked out today"
          value={summary.checkedOutTodayCount}
          detail="Completed campus visits"
        />
        <MetricCard
          label="Unclosed EOD alerts"
          value={summary.flaggedUnclosedCount}
          detail={`Past ${meta?.settings?.eodFlagHour ?? 18}:00 cutoff`}
          active={activeTab === "gate" && visitViewMode === "flagged"}
          onClick={() => {
            setActiveTab("gate");
            setVisitViewMode((curr) => (curr === "flagged" ? "all" : "flagged"));
          }}
        />
      </section>

      <nav
        aria-label="Visitor module sections"
        className="-mx-1 flex gap-1.5 overflow-x-auto border-b border-line-soft px-1 pb-2"
      >
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              aria-current={isActive ? "page" : undefined}
              className={cn(
                "min-h-11 shrink-0 rounded-xl px-4 text-sm font-semibold whitespace-nowrap transition-colors sm:min-h-10",
                isActive
                  ? "bg-forest text-on-forest"
                  : "text-muted hover:bg-soft hover:text-deep",
              )}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {activeTab === "gate" ? (
        <section className="space-y-4">
          <div className="rounded-2xl border border-line bg-surface p-4 sm:p-5">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex flex-wrap gap-1.5">
                {[
                  { id: "all", label: "All visits" },
                  { id: "onsite", label: "On-site now" },
                  { id: "expected", label: "Expected" },
                  { id: "flagged", label: "Unclosed EOD" },
                ].map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => setVisitViewMode(mode.id)}
                    className={cn(
                      "min-h-9 rounded-lg border px-3 text-xs font-semibold whitespace-nowrap transition-colors",
                      visitViewMode === mode.id
                        ? "border-forest bg-soft text-forest"
                        : "border-line bg-page text-muted hover:text-deep",
                    )}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {hasGateFilters ? (
                <button
                  type="button"
                  onClick={() => {
                    setVisitViewMode("all");
                    setSearch("");
                    setStatusFilter("");
                    setPurposeFilter("");
                    setHostFilter("");
                    setVisitDate("");
                    setFlaggedOnly(false);
                  }}
                  className="self-start text-xs font-semibold text-forest hover:underline lg:self-auto"
                >
                  Reset filters
                </button>
              ) : null}
            </div>

            <div className="mt-3.5 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
              <div className="relative sm:col-span-2 lg:col-span-2">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  aria-label="Search visits"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Search visitor, badge, phone, or plate…"
                  className={cn(inputControlClass, "pl-10")}
                />
              </div>

              <select
                aria-label="Filter by status"
                value={statusFilter}
                disabled={visitViewMode !== "all"}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All statuses</option>
                {Object.entries(VISIT_STATUS_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filter by purpose"
                value={purposeFilter}
                onChange={(e) => setPurposeFilter(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All purposes</option>
                {purposes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </select>

              <div className="flex gap-2">
                <select
                  aria-label="Filter by host"
                  value={hostFilter}
                  onChange={(e) => setHostFilter(e.target.value)}
                  className={selectControlClass}
                >
                  <option value="">All hosts</option>
                  {hosts.map((h) => (
                    <option key={h.id} value={h.id}>
                      {h.fullName}
                    </option>
                  ))}
                </select>
                <input
                  type="date"
                  aria-label="Filter by date"
                  value={visitDate}
                  onChange={(e) => setVisitDate(e.target.value)}
                  className={cn(inputControlClass, "w-36 shrink-0")}
                />
              </div>
            </div>
          </div>

          {visitsQuery.isLoading ? (
            <LoadingState label="Loading gate log…" />
          ) : visitsQuery.isError ? (
            <RetryState
              title="Unable to load visits"
              message={visitsQuery.error.message}
              onRetry={() => visitsQuery.refetch()}
            />
          ) : visitsList.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-10 text-center">
              <ShieldCheck
                aria-hidden="true"
                className="mx-auto size-8 text-muted/70"
              />
              <h2 className="mt-3 text-base font-semibold text-deep">
                No visits match this view
              </h2>
              <p className="mt-1 text-sm text-muted">
                Clear active filters or record a new walk-in or pre-registered
                arrival.
              </p>
              <div className="mt-4 flex flex-wrap justify-center gap-2">
                {isGateOperator ? (
                  <Button
                    type="button"
                    onClick={() =>
                      setEntryModal({ mode: "walk-in", visitor: null })
                    }
                    className="h-10"
                  >
                    Walk-in check-in
                  </Button>
                ) : null}
                <button
                  type="button"
                  onClick={() =>
                    setEntryModal({ mode: "pre-register", visitor: null })
                  }
                  className="inline-flex h-10 items-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep hover:bg-soft"
                >
                  Pre-register visitor
                </button>
              </div>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              {/* Mobile cards */}
              <div className="divide-y divide-line-soft lg:hidden">
                {visitsList.map((visit) => {
                  const isFlagged = Boolean(
                    visit.status === "CHECKED_IN" && visit.flaggedUnclosedAt,
                  );
                  return (
                    <article key={visit.id} className="space-y-3 p-4">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <h3 className="truncate text-sm font-semibold text-deep">
                            {visit.visitorName}
                          </h3>
                          <p className="mt-0.5 text-xs text-muted tabular-nums">
                            {visit.purposeLabel}
                            {visit.badgeNumber
                              ? ` · Badge ${visit.badgeNumber}`
                              : ""}
                            {visit.visitorCompany
                              ? ` · ${visit.visitorCompany}`
                              : ""}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "shrink-0 text-xs font-semibold",
                            getVisitStatusTone(visit.status, isFlagged),
                          )}
                        >
                          {isFlagged
                            ? "Unclosed EOD"
                            : VISIT_STATUS_LABELS[visit.status] || visit.status}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2 text-xs text-muted tabular-nums">
                        <div>
                          <span className="block text-[11px]">Host</span>
                          <span className="font-medium text-deep">
                            {visit.hostName ||
                              visit.hostStudentName ||
                              "General reception"}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[11px]">Timing</span>
                          <span className="font-medium text-deep">
                            {visit.status === "EXPECTED"
                              ? `Exp ${formatVisitDateTime(visit.expectedAt)}`
                              : visit.checkInAt
                                ? `${formatVisitTime(visit.checkInAt)} (${formatVisitDuration(visit.checkInAt, visit.checkOutAt)})`
                                : formatVisitDate(visit.createdAt)}
                          </span>
                        </div>
                      </div>

                      {visit.notes || visit.denialReason || visit.deniedReason ? (
                        <p className="text-xs text-muted">
                          {visit.denialReason || visit.deniedReason
                            ? `Denied: ${visit.denialReason || visit.deniedReason}`
                            : visit.notes}
                        </p>
                      ) : null}

                      <div className="flex flex-wrap gap-2 pt-1">
                        {visit.status === "EXPECTED" ? (
                          <>
                            <Button
                              type="button"
                              onClick={() => setCheckInVisitTarget(visit)}
                              className="h-10 flex-1 whitespace-nowrap text-xs"
                            >
                              Check in
                            </Button>
                            <button
                              type="button"
                              onClick={() => setDenyVisitTarget(visit)}
                              className="inline-flex h-10 items-center justify-center rounded-xl border border-line px-3 text-xs font-semibold text-error hover:bg-error-soft"
                            >
                              Deny
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmCancelVisit(visit)}
                              className="inline-flex h-10 items-center justify-center rounded-xl border border-line px-3 text-xs font-semibold text-muted hover:bg-soft hover:text-deep"
                            >
                              Cancel
                            </button>
                          </>
                        ) : null}
                        {visit.status === "CHECKED_IN" && isGateOperator ? (
                          <Button
                            type="button"
                            onClick={() => setCheckOutVisitTarget(visit)}
                            className="h-10 w-full whitespace-nowrap text-xs"
                          >
                            <LogOut aria-hidden="true" className="size-3.5" />
                            Check out
                          </Button>
                        ) : null}
                      </div>
                    </article>
                  );
                })}
              </div>

              {/* Desktop table */}
              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line-soft bg-page/60 text-xs font-semibold text-muted">
                      <th className="px-4 py-3">Visitor</th>
                      <th className="px-4 py-3">Purpose &amp; host</th>
                      <th className="px-4 py-3">Badge / ID</th>
                      <th className="px-4 py-3">Time</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {visitsList.map((visit) => {
                      const isFlagged = Boolean(
                        visit.status === "CHECKED_IN" &&
                          visit.flaggedUnclosedAt,
                      );
                      return (
                        <tr
                          key={visit.id}
                          className="transition-colors hover:bg-page/45"
                        >
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-semibold text-deep">
                              {visit.visitorName}
                            </p>
                            <p className="mt-0.5 text-xs text-muted tabular-nums">
                              {[visit.visitorPhone, visit.visitorCompany]
                                .filter(Boolean)
                                .join(" · ") || "—"}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <p className="font-medium text-deep">
                              {visit.purposeLabel}
                            </p>
                            <p className="mt-0.5 text-xs text-muted">
                              Host:{" "}
                              {visit.hostName ||
                                visit.hostStudentName ||
                                "General reception"}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top text-xs tabular-nums">
                            <p className="font-semibold text-deep">
                              {visit.badgeNumber || "No badge"}
                            </p>
                            <p className="mt-0.5 text-muted">
                              {visit.visitorIdNumberMasked ||
                                visit.visitorIdNumber ||
                                "—"}
                              {visit.vehiclePlate
                                ? ` · ${visit.vehiclePlate}`
                                : ""}
                            </p>
                          </td>
                          <td className="px-4 py-3.5 align-top text-xs tabular-nums">
                            {visit.status === "EXPECTED" ? (
                              <p className="font-medium text-deep">
                                Exp {formatVisitDateTime(visit.expectedAt)}
                              </p>
                            ) : visit.checkInAt ? (
                              <>
                                <p className="font-medium text-deep">
                                  In {formatVisitDateTime(visit.checkInAt)}
                                </p>
                                <p className="mt-0.5 text-muted">
                                  {visit.checkOutAt
                                    ? `Out ${formatVisitTime(visit.checkOutAt)} · ${formatVisitDuration(visit.checkInAt, visit.checkOutAt)}`
                                    : `Duration ${formatVisitDuration(visit.checkInAt)}`}
                                </p>
                              </>
                            ) : (
                              <p className="text-muted">
                                {formatVisitDateTime(visit.createdAt)}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 align-top">
                            <span
                              className={cn(
                                "inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap",
                                getVisitStatusTone(visit.status, isFlagged),
                              )}
                            >
                              {isFlagged ? (
                                <AlertTriangle
                                  aria-hidden="true"
                                  className="size-3.5"
                                />
                              ) : null}
                              {isFlagged
                                ? "Unclosed EOD"
                                : VISIT_STATUS_LABELS[visit.status] ||
                                  visit.status}
                            </span>
                            {visit.denialReason || visit.deniedReason ? (
                              <p className="mt-0.5 max-w-[14rem] truncate text-xs text-muted">
                                {visit.denialReason || visit.deniedReason}
                              </p>
                            ) : null}
                          </td>
                          <td className="px-4 py-3.5 text-right align-top">
                            <div className="inline-flex items-center justify-end gap-1.5">
                              {visit.status === "EXPECTED" ? (
                                <>
                                  <button
                                    type="button"
                                    onClick={() => setCheckInVisitTarget(visit)}
                                    className="inline-flex h-8 items-center gap-1 rounded-lg bg-forest px-2.5 text-xs font-semibold text-on-forest whitespace-nowrap hover:bg-forest-dark"
                                  >
                                    <BadgeCheck
                                      aria-hidden="true"
                                      className="size-3.5"
                                    />
                                    Check in
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setDenyVisitTarget(visit)}
                                    className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-xs font-semibold text-error whitespace-nowrap hover:bg-error-soft"
                                  >
                                    Deny
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmCancelVisit(visit)}
                                    className="inline-flex h-8 items-center rounded-lg border border-line px-2.5 text-xs font-semibold text-muted whitespace-nowrap hover:bg-soft hover:text-deep"
                                  >
                                    Cancel
                                  </button>
                                </>
                              ) : null}
                              {visit.status === "CHECKED_IN" && isGateOperator ? (
                                <button
                                  type="button"
                                  onClick={() => setCheckOutVisitTarget(visit)}
                                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-line bg-surface px-2.5 text-xs font-semibold text-deep whitespace-nowrap hover:bg-soft"
                                >
                                  <LogOut
                                    aria-hidden="true"
                                    className="size-3.5 text-forest"
                                  />
                                  Check out
                                </button>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "pickups" ? (
        <div className="grid gap-6 xl:grid-cols-12">
          <section className="space-y-4 xl:col-span-7">
            <div className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-deep">
                    Student pickup releases
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Log early dismissals or parent-verified collections.
                  </p>
                </div>
                <Button
                  type="button"
                  onClick={() => setPickupModalOpen(true)}
                  className="h-10 w-full whitespace-nowrap sm:w-auto"
                >
                  <UserCheck aria-hidden="true" className="size-4" />
                  Release student
                </Button>
              </div>

              <div className="mt-4 grid gap-3 sm:grid-cols-2">
                <select
                  aria-label="Filter pickups by student"
                  value={pickupStudentFilter}
                  onChange={(e) => setPickupStudentFilter(e.target.value)}
                  className={selectControlClass}
                >
                  <option value="">All students</option>
                  {students.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName}
                    </option>
                  ))}
                </select>
                <div className="flex gap-2">
                  <input
                    type="date"
                    aria-label="Filter pickups by date"
                    value={pickupDateFilter}
                    onChange={(e) => setPickupDateFilter(e.target.value)}
                    className={inputControlClass}
                  />
                  {pickupStudentFilter || pickupDateFilter ? (
                    <button
                      type="button"
                      onClick={() => {
                        setPickupStudentFilter("");
                        setPickupDateFilter("");
                      }}
                      className="h-10 shrink-0 rounded-xl border border-line px-3 text-xs font-semibold text-muted hover:bg-soft hover:text-deep"
                    >
                      Clear
                    </button>
                  ) : null}
                </div>
              </div>

              {pickupsQuery.isLoading ? (
                <div className="py-6">
                  <LoadingState label="Loading pickup records…" />
                </div>
              ) : pickupsQuery.isError ? (
                <div className="mt-4">
                  <RetryState
                    title="Unable to load pickups"
                    message={pickupsQuery.error.message}
                    onRetry={() => pickupsQuery.refetch()}
                  />
                </div>
              ) : pickupsList.length === 0 ? (
                <p className="py-8 text-center text-sm text-muted">
                  No student pickup releases found for the current filters.
                </p>
              ) : (
                <div className="mt-4 divide-y divide-line-soft">
                  {pickupsList.map((pickup) => (
                    <article
                      key={pickup.id}
                      className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-start sm:justify-between"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-deep">
                          {pickup.studentName}
                          {pickup.studentAdmissionNo ? (
                            <span className="ml-1.5 text-xs font-normal text-muted tabular-nums">
                              · {pickup.studentAdmissionNo}
                            </span>
                          ) : null}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          Collected by{" "}
                          <span className="font-medium text-deep">
                            {pickup.pickedUpByName}
                          </span>{" "}
                          ({pickup.pickedUpByRelation}) ·{" "}
                          {PICKUP_REASON_LABELS[pickup.reason] || pickup.reason}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {PICKUP_VERIFICATION_LABELS[pickup.verifiedAgainst] ||
                            pickup.verifiedAgainst}
                          {pickup.markAttendanceLeftEarly
                            ? " · Attendance marked Left Early"
                            : ""}
                          {pickup.oneTimeAuthNotes
                            ? ` · ${pickup.oneTimeAuthNotes}`
                            : ""}
                        </p>
                      </div>
                      <div className="shrink-0 text-left text-xs text-muted tabular-nums sm:text-right">
                        <p className="font-medium text-deep">
                          {formatVisitDateTime(pickup.releasedAt)}
                        </p>
                        {pickup.authorizedByName ? (
                          <p className="mt-0.5">
                            By {pickup.authorizedByName}
                          </p>
                        ) : null}
                      </div>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </section>

          <section className="xl:col-span-5">
            <div className="rounded-2xl border border-line bg-surface p-5">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="text-base font-semibold text-deep">
                    Authorized student guardians
                  </h2>
                  <p className="mt-0.5 text-xs text-muted">
                    Approved collectors linked per student.
                  </p>
                </div>
                {isGateOperator && activeGuardianStudentId ? (
                  <button
                    type="button"
                    onClick={() => setGuardianModal({ guardian: null })}
                    className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-soft"
                  >
                    <Plus aria-hidden="true" className="size-3.5 text-forest" />
                    Add guardian
                  </button>
                ) : null}
              </div>

              {!isGateOperator ? (
                <p className="mt-4 text-xs text-muted">
                  Reception and administration manage the student authorized
                  collectors registry. Teachers can still verify and authorize
                  pickups via Release student.
                </p>
              ) : (
                <div className="mt-4 space-y-4">
                  <select
                    aria-label="Select student for authorized guardians"
                    value={activeGuardianStudentId}
                    onChange={(e) => setGuardianStudentId(e.target.value)}
                    className={selectControlClass}
                  >
                    {students.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                        {s.admissionNo ? ` (${s.admissionNo})` : ""}
                      </option>
                    ))}
                  </select>

                  {linkedParentsList.length > 0 ? (
                    <div className="rounded-xl border border-line-soft bg-page px-3.5 py-2.5 text-xs text-muted">
                      <span className="font-semibold text-deep">Parents: </span>
                      {linkedParentsList
                        .map(
                          (p) =>
                            `${p.fullName}${p.phone ? ` · ${p.phone}` : ""}`,
                        )
                        .join("; ")}
                    </div>
                  ) : null}

                  {guardiansQuery.isLoading ? (
                    <LoadingState label="Loading authorized guardians…" />
                  ) : guardiansList.length === 0 ? (
                    <p className="py-6 text-center text-xs text-muted">
                      No additional authorized collectors on file for this
                      student.
                    </p>
                  ) : (
                    <div className="divide-y divide-line-soft">
                      {guardiansList.map((g) => (
                        <div
                          key={g.id}
                          className="flex items-start justify-between gap-3 py-3"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-semibold text-deep">
                              {g.fullName}{" "}
                              <span
                                className={cn(
                                  "ml-1 text-xs font-medium",
                                  g.isActive ? "text-forest" : "text-muted",
                                )}
                              >
                                · {g.isActive ? "Active" : "Inactive"}
                              </span>
                            </p>
                            <p className="mt-0.5 text-xs text-muted tabular-nums">
                              {g.relationship} · {g.phone} ·{" "}
                              {g.maskedIdNumber || g.idNumber}
                            </p>
                          </div>
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              aria-label={`Edit ${g.fullName}`}
                              onClick={() => setGuardianModal({ guardian: g })}
                              className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:bg-soft hover:text-deep"
                            >
                              <Pencil aria-hidden="true" className="size-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${g.fullName}`}
                              onClick={() => setConfirmDeleteGuardian(g)}
                              className="grid size-8 place-items-center rounded-lg border border-line text-error hover:bg-error-soft"
                            >
                              <Trash2 aria-hidden="true" className="size-3.5" />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      ) : null}

      {activeTab === "directory" ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div className="relative flex-1 sm:max-w-md">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                aria-label="Search visitor directory"
                value={directorySearch}
                onChange={(e) => setDirectorySearch(e.target.value)}
                placeholder="Search by full name, phone, ID number, or company…"
                className={cn(inputControlClass, "pl-10")}
              />
            </div>
            {isGateOperator ? (
              <Button
                type="button"
                onClick={() => setVisitorModal({ visitor: null })}
                className="h-10 w-full whitespace-nowrap sm:w-auto"
              >
                <UserPlus aria-hidden="true" className="size-4" />
                Add visitor profile
              </Button>
            ) : null}
          </div>

          {directoryQuery.isLoading ? (
            <LoadingState label="Loading visitor directory…" />
          ) : directoryQuery.isError ? (
            <RetryState
              title="Unable to load visitor directory"
              message={directoryQuery.error.message}
              onRetry={() => directoryQuery.refetch()}
            />
          ) : directoryVisitors.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-8 text-center">
              <p className="text-sm font-medium text-deep">
                No visitor profiles match your search
              </p>
            </div>
          ) : (
            <div className="overflow-hidden rounded-2xl border border-line bg-surface">
              <div className="divide-y divide-line-soft lg:hidden">
                {directoryVisitors.map((visitor) => (
                  <article key={visitor.id} className="space-y-2.5 p-4">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-deep">
                          {visitor.fullName}
                        </h3>
                        <p className="text-xs text-muted tabular-nums">
                          {VISITOR_ID_TYPE_LABELS[visitor.idType] ||
                            visitor.idType}{" "}
                          · {visitor.maskedIdNumber || visitor.idNumber}
                        </p>
                      </div>
                      {visitor.isBlacklisted ? (
                        <span className="text-xs font-semibold text-error">
                          Watchlisted
                        </span>
                      ) : null}
                    </div>
                    <p className="text-xs text-muted tabular-nums">
                      {[visitor.phone, visitor.company, visitor.email]
                        .filter(Boolean)
                        .join(" · ")}
                    </p>
                    {isGateOperator ? (
                      <div className="flex flex-wrap gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() =>
                            setEntryModal({ mode: "walk-in", visitor })
                          }
                          disabled={visitor.isBlacklisted}
                          className="h-9 rounded-lg bg-forest px-3 text-xs font-semibold text-on-forest disabled:opacity-40"
                        >
                          Check in
                        </button>
                        <button
                          type="button"
                          onClick={() => setVisitorModal({ visitor })}
                          className="h-9 rounded-lg border border-line px-3 text-xs font-semibold text-deep hover:bg-soft"
                        >
                          Edit
                        </button>
                        {isAdminOrManager && !visitor.isBlacklisted ? (
                          <button
                            type="button"
                            onClick={() => setBlacklistModal({ visitor })}
                            className="h-9 rounded-lg border border-line px-3 text-xs font-semibold text-error hover:bg-error-soft"
                          >
                            Watchlist
                          </button>
                        ) : null}
                      </div>
                    ) : null}
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto lg:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line-soft bg-page/60 text-xs font-semibold text-muted">
                      <th className="px-4 py-3">Visitor</th>
                      <th className="px-4 py-3">ID document</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Organization</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {directoryVisitors.map((visitor) => (
                      <tr
                        key={visitor.id}
                        className="transition-colors hover:bg-page/45"
                      >
                        <td className="px-4 py-3.5 font-semibold text-deep">
                          {visitor.fullName}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted tabular-nums">
                          <span className="font-medium text-deep">
                            {VISITOR_ID_TYPE_LABELS[visitor.idType] ||
                              visitor.idType}
                          </span>{" "}
                          · {visitor.maskedIdNumber || visitor.idNumber}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted tabular-nums">
                          <p className="font-medium text-deep">
                            {visitor.phone}
                          </p>
                          {visitor.email ? <p>{visitor.email}</p> : null}
                        </td>
                        <td className="px-4 py-3.5 text-xs text-muted">
                          {visitor.company || "—"}
                        </td>
                        <td className="px-4 py-3.5 text-xs font-semibold">
                          {visitor.isBlacklisted ? (
                            <span className="text-error">Watchlisted</span>
                          ) : (
                            <span className="text-forest">Cleared</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          {isGateOperator ? (
                            <div className="inline-flex items-center justify-end gap-1.5">
                              <button
                                type="button"
                                disabled={visitor.isBlacklisted}
                                onClick={() =>
                                  setEntryModal({ mode: "walk-in", visitor })
                                }
                                className="h-8 rounded-lg bg-forest px-2.5 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:cursor-not-allowed disabled:opacity-40"
                              >
                                Check in
                              </button>
                              <button
                                type="button"
                                onClick={() => setVisitorModal({ visitor })}
                                className="h-8 rounded-lg border border-line px-2.5 text-xs font-semibold text-deep hover:bg-soft"
                              >
                                Edit
                              </button>
                              {isAdminOrManager && !visitor.isBlacklisted ? (
                                <button
                                  type="button"
                                  onClick={() => setBlacklistModal({ visitor })}
                                  className="h-8 rounded-lg border border-line px-2.5 text-xs font-semibold text-error hover:bg-error-soft"
                                >
                                  Watchlist
                                </button>
                              ) : null}
                            </div>
                          ) : (
                            <span className="text-xs text-muted">View only</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "watchlist" && isGateOperator ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-2xl border border-line bg-surface p-4 sm:flex-row sm:items-center sm:justify-between sm:p-5">
            <div>
              <h2 className="text-base font-semibold text-deep">
                Campus gate watchlist
              </h2>
              <p className="mt-0.5 text-xs text-muted">
                Restricted individuals are automatically blocked at check-in or
                pre-registration.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-deep">
                <input
                  type="checkbox"
                  checked={includeRemovedBlacklist}
                  onChange={(e) => setIncludeRemovedBlacklist(e.target.checked)}
                  className="size-4 rounded border-line text-forest focus:ring-forest"
                />
                Show lifted entries
              </label>
              {isAdminOrManager ? (
                <Button
                  type="button"
                  onClick={() => setBlacklistModal({ visitor: null })}
                  className="h-10 whitespace-nowrap bg-error text-on-error hover:bg-error/90"
                >
                  <ShieldAlert aria-hidden="true" className="size-4" />
                  Add to watchlist
                </Button>
              ) : null}
            </div>
          </div>

          {blacklistQuery.isLoading ? (
            <LoadingState label="Loading gate watchlist…" />
          ) : blacklistQuery.isError ? (
            <RetryState
              title="Unable to load watchlist"
              message={blacklistQuery.error.message}
              onRetry={() => blacklistQuery.refetch()}
            />
          ) : blacklistEntries.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface p-8 text-center">
              <CheckCircle2
                aria-hidden="true"
                className="mx-auto size-8 text-forest"
              />
              <p className="mt-3 text-sm font-semibold text-deep">
                No visitors currently restricted
              </p>
            </div>
          ) : (
            <div className="divide-y divide-line-soft rounded-2xl border border-line bg-surface">
              {blacklistEntries.map((entry) => {
                const isActiveEntry = entry.isActive !== false && !entry.removedAt;
                const displayId =
                  entry.visitorIdNumber ||
                  entry.visitorIdNumberMasked ||
                  (entry.idNumberMasked
                    ? entry.maskedIdNumber
                    : entry.idNumber) ||
                  "—";
                const flaggedBy = entry.addedByName || entry.flaggedByName;
                const flaggedAt = entry.addedAt || entry.createdAt;
                return (
                  <article
                    key={entry.id}
                    className="flex flex-col gap-3 p-4 sm:flex-row sm:items-center sm:justify-between sm:px-5"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-semibold text-deep">
                          {entry.visitorName}
                        </h3>
                        <span
                          className={cn(
                            "text-xs font-semibold",
                            isActiveEntry ? "text-error" : "text-muted",
                          )}
                        >
                          · {isActiveEntry ? "Active block" : "Lifted"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-deep">{entry.reason}</p>
                      <p className="mt-1 text-xs text-muted tabular-nums">
                        ID: {displayId}
                        {entry.visitorPhone ? ` · ${entry.visitorPhone}` : ""}
                        {flaggedBy ? ` · Flagged by ${flaggedBy}` : ""}
                        {flaggedAt ? ` · ${formatVisitDate(flaggedAt)}` : ""}
                      </p>
                    </div>
                    {isAdminOrManager && isActiveEntry ? (
                      <button
                        type="button"
                        onClick={() => setConfirmRemoveBlacklist(entry)}
                        className="h-10 shrink-0 rounded-xl border border-line px-3.5 text-xs font-semibold text-deep hover:bg-soft sm:h-9"
                      >
                        Lift restriction
                      </button>
                    ) : null}
                  </article>
                );
              })}
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "reports" && isGateOperator ? (
        <div className="space-y-6">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-col gap-3 border-b border-line-soft pb-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-2.5">
                <BarChart3
                  aria-hidden="true"
                  className="size-5 text-forest"
                />
                <div>
                  <h2 className="text-base font-semibold text-deep">
                    Visitor &amp; gate analytics
                  </h2>
                  <p className="text-xs text-muted">
                    Traffic breakdown, peak arrival hours, and repeat guest
                    frequency.
                  </p>
                </div>
              </div>
              <div className="grid gap-2.5 sm:grid-cols-3">
                <input
                  type="date"
                  aria-label="Report start date"
                  value={reportFromDate}
                  onChange={(e) => setReportFromDate(e.target.value)}
                  className={inputControlClass}
                />
                <input
                  type="date"
                  aria-label="Report end date"
                  value={reportToDate}
                  onChange={(e) => setReportToDate(e.target.value)}
                  className={inputControlClass}
                />
                <select
                  aria-label="Filter report by purpose"
                  value={reportPurposeId}
                  onChange={(e) => setReportPurposeId(e.target.value)}
                  className={selectControlClass}
                >
                  <option value="">All purposes</option>
                  {purposes.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {reportsQuery.isLoading ? (
              <div className="py-8">
                <LoadingState label="Generating visitor analytics…" />
              </div>
            ) : reportsQuery.isError ? (
              <div className="mt-4">
                <RetryState
                  title="Unable to load visitor reports"
                  message={reportsQuery.error.message}
                  onRetry={() => reportsQuery.refetch()}
                />
              </div>
            ) : (
              <div className="mt-5 space-y-6">
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <MetricCard
                    label="Total visits"
                    value={reportsData?.summary?.totalVisits}
                    detail={`${reportsData?.summary?.uniqueVisitors || 0} unique visitors`}
                  />
                  <MetricCard
                    label="Average duration"
                    value={reportsData?.summary?.averageDurationMinutes}
                    detail="Minutes on campus"
                  />
                  <MetricCard
                    label="Student pickups"
                    value={reportsData?.summary?.pickupCount}
                    detail="Verified releases"
                  />
                  <MetricCard
                    label="Denied / No-show"
                    value={
                      Number(reportsData?.summary?.deniedCount || 0) +
                      Number(reportsData?.summary?.noShowCount || 0)
                    }
                    detail={`${reportsData?.summary?.deniedCount || 0} denied · ${reportsData?.summary?.noShowCount || 0} no-show`}
                  />
                </div>

                <div className="grid gap-5 lg:grid-cols-2">
                  <div className="rounded-xl border border-line-soft bg-page/45 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-deep">
                        Visits by purpose
                      </h3>
                      <span className="text-xs text-muted tabular-nums">
                        {reportsData?.byPurpose?.length || 0} categories
                      </span>
                    </div>
                    <div className="mt-3 space-y-2.5">
                      {(reportsData?.byPurpose || []).length === 0 ? (
                        <p className="text-xs text-muted">
                          No visits logged in this period.
                        </p>
                      ) : (
                        reportsData.byPurpose.map((item) => (
                          <div key={item.purposeId || item.label}>
                            <div className="flex justify-between text-xs">
                              <span className="font-medium text-deep">
                                {item.label}
                              </span>
                              <span className="text-muted tabular-nums">
                                {item.count} ({item.percentage}%)
                              </span>
                            </div>
                            <div className="mt-1 h-2 overflow-hidden rounded-full bg-soft">
                              <div
                                className="h-full rounded-full bg-forest"
                                style={{
                                  width: `${Math.min(100, Number(item.percentage || 0))}%`,
                                }}
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>

                  <div className="rounded-xl border border-line-soft bg-page/45 p-4">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="text-sm font-semibold text-deep">
                        Peak arrival hours
                      </h3>
                      <span className="text-xs font-medium text-forest tabular-nums">
                        {reportsData?.peakHour
                          ? `Peak ${reportsData.peakHour.label} (${reportsData.peakHour.count})`
                          : "No arrivals"}
                      </span>
                    </div>
                    <div className="mt-3 space-y-1.5">
                      {(reportsData?.hourlyDistribution || []).map((slot) => {
                        const maxHourCount = Math.max(
                          1,
                          ...(reportsData?.hourlyDistribution || []).map(
                            (h) => h.count,
                          ),
                        );
                        return (
                          <div
                            key={slot.hour}
                            className="flex items-center gap-2 text-xs tabular-nums"
                          >
                            <span className="w-11 shrink-0 text-muted">
                              {slot.label}
                            </span>
                            <div className="h-2 flex-1 overflow-hidden rounded-full bg-soft">
                              <div
                                className="h-full rounded-full bg-forest/80"
                                style={{
                                  width: `${(slot.count / maxHourCount) * 100}%`,
                                }}
                              />
                            </div>
                            <span className="w-6 text-right font-medium text-deep">
                              {slot.count}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>

                {(reportsData?.frequentVisitors || []).length > 0 ? (
                  <div className="rounded-xl border border-line-soft bg-page/45 p-4">
                    <h3 className="text-sm font-semibold text-deep">
                      Frequent visitors
                    </h3>
                    <div className="mt-2 divide-y divide-line-soft">
                      {reportsData.frequentVisitors.map((fv) => (
                        <div
                          key={fv.visitorId}
                          className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs"
                        >
                          <div>
                            <span className="font-semibold text-deep">
                              {fv.fullName}
                            </span>
                            {fv.company ? (
                              <span className="ml-1.5 text-muted">
                                · {fv.company}
                              </span>
                            ) : null}
                          </div>
                          <span className="font-medium text-deep tabular-nums">
                            {fv.visitCount}{" "}
                            {fv.visitCount === 1 ? "visit" : "visits"}
                            {fv.lastVisitAt
                              ? ` · Last ${formatVisitDate(fv.lastVisitAt)}`
                              : ""}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            )}
          </section>

          {isAdminOrManager ? (
            <div className="grid gap-6 lg:grid-cols-2">
              <section className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-3 border-b border-line-soft pb-4">
                  <div className="flex items-center gap-2.5">
                    <Settings2
                      aria-hidden="true"
                      className="size-5 text-forest"
                    />
                    <div>
                      <h2 className="text-base font-semibold text-deep">
                        Gate policy settings
                      </h2>
                      <p className="text-xs text-muted">
                        Badge numbering, no-show cutoff, EOD alerts, and log
                        retention.
                      </p>
                    </div>
                  </div>
                </div>

                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    saveSettingsMutation.mutate();
                  }}
                  className="mt-4 grid gap-3.5 sm:grid-cols-2"
                >
                  <div>
                    <label
                      htmlFor="policy-badge-prefix"
                      className="mb-1.5 block text-xs font-semibold text-deep"
                    >
                      Badge prefix
                    </label>
                    <input
                      id="policy-badge-prefix"
                      type="text"
                      maxLength={10}
                      value={badgePrefixValue}
                      onChange={(e) =>
                        setPolicyDraft((prev) => ({
                          ...(prev || {}),
                          badgePrefix: e.target.value,
                        }))
                      }
                      className={inputControlClass}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="policy-noshow"
                      className="mb-1.5 block text-xs font-semibold text-deep"
                    >
                      No-show window (mins)
                    </label>
                    <input
                      id="policy-noshow"
                      type="number"
                      min={5}
                      max={1440}
                      value={noShowWindowValue}
                      onChange={(e) =>
                        setPolicyDraft((prev) => ({
                          ...(prev || {}),
                          noShowWindowMinutes: e.target.value,
                        }))
                      }
                      className={inputControlClass}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="policy-eod"
                      className="mb-1.5 block text-xs font-semibold text-deep"
                    >
                      EOD unclosed alert hour (0–23 UTC)
                    </label>
                    <input
                      id="policy-eod"
                      type="number"
                      min={0}
                      max={23}
                      value={eodFlagHourValue}
                      onChange={(e) =>
                        setPolicyDraft((prev) => ({
                          ...(prev || {}),
                          eodFlagHour: e.target.value,
                        }))
                      }
                      className={inputControlClass}
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="policy-retention"
                      className="mb-1.5 block text-xs font-semibold text-deep"
                    >
                      Retention period (days)
                    </label>
                    <input
                      id="policy-retention"
                      type="number"
                      min={30}
                      max={3650}
                      value={retentionDaysValue}
                      onChange={(e) =>
                        setPolicyDraft((prev) => ({
                          ...(prev || {}),
                          retentionDays: e.target.value,
                        }))
                      }
                      className={inputControlClass}
                    />
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 sm:col-span-2">
                    <button
                      type="button"
                      disabled={lifecycleMutation.isPending}
                      onClick={() =>
                        lifecycleMutation.mutate({ runRetention: false })
                      }
                      className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-soft disabled:opacity-50"
                    >
                      <RefreshCw aria-hidden="true" className="size-3.5" />
                      {lifecycleMutation.isPending
                        ? "Running…"
                        : "Run no-show & EOD check"}
                    </button>
                    <Button
                      type="submit"
                      disabled={saveSettingsMutation.isPending}
                      className="h-10 whitespace-nowrap"
                    >
                      {saveSettingsMutation.isPending
                        ? "Saving…"
                        : "Save policy"}
                    </Button>
                  </div>
                </form>
              </section>

              <section className="rounded-2xl border border-line bg-surface p-5">
                <div className="flex items-center justify-between gap-3 border-b border-line-soft pb-4">
                  <div>
                    <h2 className="text-base font-semibold text-deep">
                      Visit purposes
                    </h2>
                    <p className="text-xs text-muted">
                      Customize arrival categories shown at reception.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPurposeModal({ purpose: null })}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-soft"
                  >
                    <Plus aria-hidden="true" className="size-3.5 text-forest" />
                    Add purpose
                  </button>
                </div>

                <div className="mt-3 divide-y divide-line-soft">
                  {managedPurposes.map((purpose) => (
                    <div
                      key={purpose.id}
                      className="flex items-center justify-between gap-3 py-3"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-deep">
                          {purpose.label}{" "}
                          <span
                            className={cn(
                              "ml-1 text-xs font-medium",
                              purpose.isActive !== false
                                ? "text-forest"
                                : "text-muted",
                            )}
                          >
                            ·{" "}
                            {purpose.isActive !== false ? "Active" : "Disabled"}
                          </span>
                        </p>
                        <p className="text-xs text-muted">
                          {purpose.name}
                          {purpose.isSystem ? " · Default category" : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Edit ${purpose.label}`}
                          onClick={() => setPurposeModal({ purpose })}
                          className="grid size-8 place-items-center rounded-lg border border-line text-muted hover:bg-soft hover:text-deep"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                        </button>
                        {!purpose.isSystem ? (
                          <button
                            type="button"
                            aria-label={`Delete ${purpose.label}`}
                            onClick={() => setConfirmDeletePurpose(purpose)}
                            className="grid size-8 place-items-center rounded-lg border border-line text-error hover:bg-error-soft"
                          >
                            <Trash2 aria-hidden="true" className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            </div>
          ) : null}
        </div>
      ) : null}

      {entryModal ? (
        <WalkInOrPreRegisterModal
          mode={entryModal.mode}
          schoolId={schoolId}
          actor={actor}
          purposes={purposes}
          hosts={hosts}
          students={students}
          initialVisitor={entryModal.visitor}
          onClose={() => setEntryModal(null)}
          onCompleted={() => {
            setEntryModal(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {checkInVisitTarget ? (
        <CheckInExpectedModal
          schoolId={schoolId}
          visit={checkInVisitTarget}
          onClose={() => setCheckInVisitTarget(null)}
          onCompleted={() => {
            setCheckInVisitTarget(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {checkOutVisitTarget ? (
        <CheckOutModal
          schoolId={schoolId}
          visit={checkOutVisitTarget}
          onClose={() => setCheckOutVisitTarget(null)}
          onCompleted={() => {
            setCheckOutVisitTarget(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {denyVisitTarget ? (
        <DenyVisitModal
          schoolId={schoolId}
          visit={denyVisitTarget}
          onClose={() => setDenyVisitTarget(null)}
          onCompleted={() => {
            setDenyVisitTarget(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {confirmCancelVisit ? (
        <ConfirmationDialog
          title="Cancel pre-registered visit?"
          description={`Cancel the expected visit for ${confirmCancelVisit.visitorName}?`}
          confirmLabel="Cancel visit"
          isDestructive
          isPending={cancelVisitMutation.isPending}
          onCancel={() => setConfirmCancelVisit(null)}
          onConfirm={() => cancelVisitMutation.mutate(confirmCancelVisit)}
        />
      ) : null}

      {pickupModalOpen ? (
        <PickupReleaseModal
          schoolId={schoolId}
          students={students}
          initialStudentId={pickupStudentFilter || activeGuardianStudentId}
          onClose={() => setPickupModalOpen(false)}
          onCompleted={() => {
            setPickupModalOpen(false);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {guardianModal ? (
        <GuardianFormModal
          schoolId={schoolId}
          studentId={activeGuardianStudentId}
          isParent={false}
          guardian={guardianModal.guardian}
          onClose={() => setGuardianModal(null)}
          onCompleted={() => {
            setGuardianModal(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {confirmDeleteGuardian ? (
        <ConfirmationDialog
          title="Remove authorized guardian?"
          description={`${confirmDeleteGuardian.fullName} will be removed from this student's approved pickup list.`}
          confirmLabel="Remove guardian"
          isDestructive
          isPending={deleteGuardianMutation.isPending}
          onCancel={() => setConfirmDeleteGuardian(null)}
          onConfirm={() => deleteGuardianMutation.mutate(confirmDeleteGuardian)}
        />
      ) : null}

      {visitorModal ? (
        <VisitorFormModal
          schoolId={schoolId}
          visitor={visitorModal.visitor}
          onClose={() => setVisitorModal(null)}
          onCompleted={() => {
            setVisitorModal(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {blacklistModal ? (
        <BlacklistModal
          schoolId={schoolId}
          initialVisitor={blacklistModal.visitor}
          onClose={() => setBlacklistModal(null)}
          onCompleted={() => {
            setBlacklistModal(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {confirmRemoveBlacklist ? (
        <ConfirmationDialog
          title="Lift watchlist restriction?"
          description={`${confirmRemoveBlacklist.visitorName} will be permitted to register and check in at the campus gate again.`}
          confirmLabel="Lift restriction"
          isPending={removeBlacklistMutation.isPending}
          onCancel={() => setConfirmRemoveBlacklist(null)}
          onConfirm={() =>
            removeBlacklistMutation.mutate(confirmRemoveBlacklist)
          }
        />
      ) : null}

      {purposeModal ? (
        <PurposeFormModal
          schoolId={schoolId}
          purpose={purposeModal.purpose}
          onClose={() => setPurposeModal(null)}
          onCompleted={() => {
            setPurposeModal(null);
            invalidateVisitorQueries();
          }}
        />
      ) : null}

      {confirmDeletePurpose ? (
        <ConfirmationDialog
          title="Delete visit purpose?"
          description={`Remove "${confirmDeletePurpose.label}" from available visit purposes?`}
          confirmLabel="Delete purpose"
          isDestructive
          isPending={deletePurposeMutation.isPending}
          onCancel={() => setConfirmDeletePurpose(null)}
          onConfirm={() => deletePurposeMutation.mutate(confirmDeletePurpose)}
        />
      ) : null}
    </PageContainer>
  );
}
