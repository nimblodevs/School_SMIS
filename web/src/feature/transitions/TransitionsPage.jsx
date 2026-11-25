import { useEffect, useMemo, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowRightLeft,
  Award,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  FileText,
  GraduationCap,
  History,
  LogOut,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  RotateCcw,
  Search,
  Settings2,
  ShieldAlert,
  Trash2,
  UserCheck,
  UserPlus,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { isDevMockSessionActive } from "../../dev/devMockState.js";
import { cn } from "../../lib/cn.js";
import { canAccessAllPagesInDevelopment } from "../../lib/developmentPageAccess.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { listStudents } from "../../lib/studentsApi.js";
import { useAuth } from "../../lib/useAuth.js";
import {
  allocatePromotionRunStreams,
  approvePromotionRun,
  approveTransferIn,
  approveTransferOut,
  completeTransferOut,
  deletePromotionRule,
  executePromotionRun,
  getParentTransitions,
  getPromotionRun,
  getStudentStatusHistory,
  getTransitionsMetadata,
  getTransitionsReport,
  listExitClearances,
  listGraduations,
  listPromotionRules,
  listPromotionRuns,
  listTransfersIn,
  listTransfersOut,
  syncExpiredSuspensions,
  updateExitClearanceItem,
  updateTransitionSettings,
} from "../../lib/transitionsApi.js";
import {
  ExpelStudentModal,
  GraduateStudentModal,
  NewPromotionRunModal,
  OverrideRunItemModal,
  PromotionRuleModal,
  ReadmitStudentModal,
  ReinstateStudentModal,
  ReverseStatusModal,
  RollbackRunModal,
  SuspendStudentModal,
  TransferInModal,
  TransferOutModal,
  WaiveClearanceModal,
  WithdrawStudentModal,
} from "./TransitionModals.jsx";
import {
  TransitionDocumentModal,
  TransitionTemplatesGallery,
} from "./TransitionDocumentTemplates.jsx";
import {
  CLEARANCE_DEPARTMENT_LABELS,
  CLEARANCE_STATUS_CLASSES,
  EVENT_TYPE_LABELS,
  PROMOTION_DECISION_CLASSES,
  PROMOTION_DECISION_LABELS,
  RUN_STATUS_LABELS,
  STATUS_BADGE_CLASSES,
  STATUS_LABELS,
  formatDateShort,
  formatDateTimeShort,
  formatKes,
  inputControlClass,
  selectControlClass,
  transitionQueryKeys,
} from "./transitionConstants.js";

const numberFormatter = new Intl.NumberFormat("en-US");

function MetricCard({ label, value, detail, active = false, onClick = null }) {
  const Component = onClick ? "button" : "div";
  return (
    <Component
      type={onClick ? "button" : undefined}
      onClick={onClick || undefined}
      className={cn(
        "rounded-2xl border bg-surface px-4 py-4 text-left transition-colors sm:px-5",
        active ? "border-forest bg-soft/60" : "border-line",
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

function StatusBadge({ status }) {
  return (
    <span
      className={cn(
        "inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-bold",
        STATUS_BADGE_CLASSES[status] || "bg-slate-200 text-slate-700",
      )}
    >
      {STATUS_LABELS[status] || status || "Unknown"}
    </span>
  );
}

function ParentTransitionsPortal({ schoolId }) {
  const [selectedChildId, setSelectedChildId] = useState("");
  const [docPreview, setDocPreview] = useState(null);
  const parentQuery = useQuery({
    queryKey: transitionQueryKeys.parent(schoolId),
    queryFn: ({ signal }) => getParentTransitions({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const school = parentQuery.data?.school || null;
  const children = parentQuery.data?.children || [];
  const activeChild =
    children.find((c) => c.id === selectedChildId) || children[0] || null;

  return (
    <PageContainer width="wide" className="space-y-6">
      <header className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-forest">
          <ArrowRightLeft aria-hidden="true" className="size-3.5" />
          Student Transitions
        </p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep">
          Student Enrollment &amp; Status Portal
        </h1>
        <p className="mt-1 text-sm text-muted">
          Read-only summary of your child&apos;s enrollment status, promotion
          history, exit clearance, and official records.
        </p>
      </header>

      {parentQuery.isPending ? (
        <LoadingState label="Loading student transition records…" />
      ) : parentQuery.isError ? (
        <RetryState
          label="Unable to load student transition records"
          onRetry={() => parentQuery.refetch()}
        />
      ) : !children.length ? (
        <div className="rounded-3xl border border-line bg-surface p-8 text-center text-sm text-muted">
          No linked students were found for your parent account.
        </div>
      ) : (
        <>
          {children.length > 1 ? (
            <div className="flex flex-wrap gap-2">
              {children.map((child) => (
                <button
                  key={child.id}
                  type="button"
                  onClick={() => setSelectedChildId(child.id)}
                  className={cn(
                    "min-h-10 rounded-xl border px-3.5 text-sm font-semibold transition",
                    activeChild?.id === child.id
                      ? "border-forest bg-soft/60 text-forest"
                      : "border-line bg-surface text-deep hover:bg-page",
                  )}
                >
                  {child.fullName}
                </button>
              ))}
            </div>
          ) : null}

          {activeChild ? (
            <div className="space-y-5">
              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-lg font-bold text-deep">
                      {activeChild.fullName}
                    </h2>
                    <p className="text-xs text-muted">
                      Admission No: {activeChild.admissionNo || "—"}
                    </p>
                  </div>
                  <StatusBadge status={activeChild.lifecycleStatus} />
                </div>

                <div className="mt-4 grid gap-3 sm:grid-cols-3">
                  <div className="rounded-2xl border border-line/70 bg-page/60 p-3.5">
                    <p className="text-xs font-medium text-muted">
                      Exit Clearance
                    </p>
                    <p className="mt-1 text-sm font-bold text-deep">
                      {activeChild.clearance
                        ? activeChild.clearance.status
                        : "Not initiated"}
                    </p>
                    {activeChild.clearance ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDocPreview({
                            templateType: "exit-clearance",
                            record: {
                              ...activeChild.clearance,
                              studentName: activeChild.fullName,
                              admissionNo: activeChild.admissionNo,
                              className: activeChild.className || "",
                            },
                          })
                        }
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                      >
                        <Printer aria-hidden="true" className="size-3.5" />
                        View clearance form
                      </button>
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-line/70 bg-page/60 p-3.5">
                    <p className="text-xs font-medium text-muted">
                      Transfer Letter
                    </p>
                    <p className="mt-1 text-sm font-bold text-deep tabular-nums">
                      {activeChild.transferOut?.transferLetterNo ||
                        (activeChild.transferOut
                          ? `Status: ${activeChild.transferOut.status}`
                          : "—")}
                    </p>
                    {activeChild.transferOut ? (
                      <button
                        type="button"
                        onClick={() =>
                          setDocPreview({
                            templateType: "transfer-out",
                            record: {
                              ...activeChild.transferOut,
                              studentName: activeChild.fullName,
                              admissionNo: activeChild.admissionNo,
                              className: activeChild.className || "",
                              clearance: activeChild.clearance,
                            },
                          })
                        }
                        className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                      >
                        <Printer aria-hidden="true" className="size-3.5" />
                        View transfer letter
                      </button>
                    ) : null}
                  </div>
                  <div className="rounded-2xl border border-line/70 bg-page/60 p-3.5">
                    <p className="text-xs font-medium text-muted">
                      Graduation Certificate
                    </p>
                    <p className="mt-1 text-sm font-bold text-deep tabular-nums">
                      {activeChild.graduation?.certificateNo || "—"}
                    </p>
                    {activeChild.graduation ? (
                      <div className="mt-2 flex flex-wrap items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setDocPreview({
                              templateType: "graduation-certificate",
                              record: {
                                ...activeChild.graduation,
                                studentName: activeChild.fullName,
                                admissionNo: activeChild.admissionNo,
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                        >
                          <Printer aria-hidden="true" className="size-3.5" />
                          View certificate
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDocPreview({
                              templateType: "leaving-certificate",
                              record: {
                                ...activeChild.graduation,
                                studentName: activeChild.fullName,
                                admissionNo: activeChild.admissionNo,
                                dateOfBirth:
                                  activeChild.graduation.dateOfBirth ||
                                  activeChild.dateOfBirth,
                                gender:
                                  activeChild.graduation.gender ||
                                  activeChild.gender,
                                admissionDate:
                                  activeChild.graduation.admissionDate ||
                                  activeChild.admissionDate,
                                curriculum:
                                  activeChild.graduation.curriculum ||
                                  activeChild.curriculum,
                              },
                            })
                          }
                          className="inline-flex items-center gap-1 text-xs font-semibold text-deep hover:text-forest hover:underline"
                        >
                          <GraduationCap aria-hidden="true" className="size-3.5" />
                          View leaving certificate
                        </button>
                      </div>
                    ) : null}
                  </div>
                </div>
              </div>

              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <h3 className="flex items-center gap-2 text-sm font-bold text-deep">
                  <History aria-hidden="true" className="size-4 text-forest" />
                  Status &amp; Promotion History
                </h3>
                {activeChild.history?.length ? (
                  <ol className="mt-4 space-y-3">
                    {activeChild.history.map((item) => (
                      <li
                        key={item.id}
                        className="rounded-2xl border border-line/70 bg-page/40 p-3.5 text-sm"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-semibold text-deep">
                            {EVENT_TYPE_LABELS[item.type] || item.type}
                          </span>
                          <span className="text-xs text-muted tabular-nums">
                            Effective {formatDateShort(item.effectiveDate)}
                          </span>
                        </div>
                        <p className="mt-1 text-xs text-muted">
                          {STATUS_LABELS[item.fromStatus] || item.fromStatus}{" "}
                          &rarr;{" "}
                          {STATUS_LABELS[item.toStatus] || item.toStatus}
                          {item.referenceNo
                            ? ` · Ref: ${item.referenceNo}`
                            : ""}
                        </p>
                        {item.reason ? (
                          <p className="mt-1.5 text-xs text-deep/90">
                            {item.reason}
                          </p>
                        ) : null}
                      </li>
                    ))}
                  </ol>
                ) : (
                  <p className="mt-3 text-sm text-muted">
                    No status transitions have been recorded yet.
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </>
      )}

      {docPreview ? (
        <TransitionDocumentModal
          templateType={docPreview.templateType}
          school={school}
          record={docPreview.record}
          allowBlankToggle={false}
          onClose={() => setDocPreview(null)}
        />
      ) : null}
    </PageContainer>
  );
}

export function TransitionsPage() {
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const initialStudentId = searchParams.get("studentId") || "";
  const initialTab =
    searchParams.get("tab") || (initialStudentId ? "lifecycle" : "overview");

  const isPlatformAdmin = user?.role === "SUPER_ADMIN" && !user.isImpersonated;
  const hasDevelopmentPageAccess = canAccessAllPagesInDevelopment(user);
  const [supportSchoolId, setSupportSchoolId] = useState(
    () => window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
  );

  useEffect(() => {
    if (!isPlatformAdmin) return undefined;
    const onScopeChange = () =>
      setSupportSchoolId(
        window.sessionStorage.getItem("schoolSmisSupportSchoolId") || "",
      );
    window.addEventListener("schoolSmisSupportScopeChanged", onScopeChange);
    return () =>
      window.removeEventListener("schoolSmisSupportScopeChanged", onScopeChange);
  }, [isPlatformAdmin]);

  const schoolId = isPlatformAdmin ? supportSchoolId : user?.schoolId || "";
  const role = user?.role;
  const perms = user?.modulePermissions || [];

  const isAdminLike =
    hasDevelopmentPageAccess ||
    ["ADMIN", "SUPER_ADMIN", "MANAGER"].includes(role);
  const isBranchAdmin = role === "BRANCH_ADMIN";
  const isBursar = role === "BURSAR";
  const isTeacher = role === "TEACHER";
  const hasStaffPerm =
    role === "STAFF" && perms.includes("STUDENT_TRANSITIONS");

  const canCreateRun = isAdminLike || isBranchAdmin || hasStaffPerm;
  const canOverrideRun =
    isAdminLike || isBranchAdmin || isTeacher || hasStaffPerm;
  const canApproveOrExecuteRun = isAdminLike || isBranchAdmin;
  const canRollbackRun = isAdminLike || isBranchAdmin;
  const canManageRules = isAdminLike;
  const canSuspendOrReinstate =
    isAdminLike || isBranchAdmin || isTeacher || hasStaffPerm;
  const canStartTransferOrWithdraw =
    isAdminLike || isBranchAdmin || hasStaffPerm;
  const canApproveOrCompleteTransferOut = isAdminLike || isBranchAdmin;
  const canExpelPropose = isAdminLike || isBranchAdmin;
  const canGraduate = isAdminLike || isBranchAdmin;
  const canReadmit = isAdminLike || isBranchAdmin;
  const canReverseStatus = isAdminLike;
  const canClearFees = isAdminLike || isBursar;
  const canClearDepartments = isAdminLike || isBranchAdmin || hasStaffPerm;
  const canWaiveClearance = isAdminLike || isBranchAdmin;
  const canCreateTransferIn = isAdminLike || isBranchAdmin || hasStaffPerm;
  const canApproveTransferIn = isAdminLike || isBranchAdmin;

  const [activeTab, setActiveTab] = useState(initialTab);
  const [reportFilters, setReportFilters] = useState({
    academicYearId: "",
    fromDate: "",
    toDate: "",
  });

  // Promotion runs state
  const [runStatusFilter, setRunStatusFilter] = useState("all");
  const [selectedRunId, setSelectedRunId] = useState("");
  const [runItemSearch, setRunItemSearch] = useState("");
  const [runDecisionFilter, setRunDecisionFilter] = useState("all");
  const [streamDraftState, setStreamDraftState] = useState({
    runId: "",
    mode: null,
    manual: {},
  });
  const [demoCoApproverId, setDemoCoApproverId] = useState("");

  // Student lifecycle state
  const [studentSearch, setStudentSearch] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState(initialStudentId);
  const [transferOutStatusFilter, setTransferOutStatusFilter] = useState("all");
  const [transferOutSearch, setTransferOutSearch] = useState("");

  // Clearances, Transfers In, Graduations filters
  const [clearanceStatusFilter, setClearanceStatusFilter] = useState("PENDING");
  const [clearanceSearch, setClearanceSearch] = useState("");
  const [transferInStatusFilter, setTransferInStatusFilter] = useState("all");
  const [transferInSearch, setTransferInSearch] = useState("");
  const [graduationYearFilter, setGraduationYearFilter] = useState("");
  const [graduationSearch, setGraduationSearch] = useState("");

  // Settings form override state
  const [settingsOverride, setSettingsOverride] = useState(null);

  // Active modals
  const [modal, setModal] = useState(null);
  const [deleteRuleTarget, setDeleteRuleTarget] = useState(null);

  const isParentOnly = role === "PARENT" && !hasDevelopmentPageAccess;

  const metaQuery = useQuery({
    queryKey: transitionQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getTransitionsMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId) && !isParentOnly,
  });
  const meta = metaQuery.data;

  const settingsDraft = {
    finalClassLevelId:
      settingsOverride?.finalClassLevelId ??
      meta?.settings?.finalClassLevelId ??
      "",
    transitionFeePolicy:
      settingsOverride?.transitionFeePolicy ??
      meta?.settings?.transitionFeePolicy ??
      "WARN",
    promotionRollbackWindowHours:
      settingsOverride?.promotionRollbackWindowHours ??
      meta?.settings?.promotionRollbackWindowHours ??
      72,
  };
  const setSettingsDraft = (updater) =>
    setSettingsOverride((prev) => {
      const base = {
        finalClassLevelId:
          prev?.finalClassLevelId ?? meta?.settings?.finalClassLevelId ?? "",
        transitionFeePolicy:
          prev?.transitionFeePolicy ??
          meta?.settings?.transitionFeePolicy ??
          "WARN",
        promotionRollbackWindowHours:
          prev?.promotionRollbackWindowHours ??
          meta?.settings?.promotionRollbackWindowHours ??
          72,
      };
      return typeof updater === "function" ? updater(base) : updater;
    });

  const reportsQuery = useQuery({
    queryKey: transitionQueryKeys.reports(schoolId, reportFilters),
    queryFn: ({ signal }) =>
      getTransitionsReport({ schoolId, ...reportFilters, signal }),
    enabled:
      Boolean(schoolId) && !isParentOnly && activeTab === "overview",
  });

  const runsQuery = useQuery({
    queryKey: transitionQueryKeys.runs(schoolId, { status: runStatusFilter }),
    queryFn: ({ signal }) =>
      listPromotionRuns({ schoolId, status: runStatusFilter }, { signal }),
    enabled:
      Boolean(schoolId) && !isParentOnly && activeTab === "promotions",
  });
  const runs = runsQuery.data?.items || [];
  const activeRunId =
    runs.find((r) => r.id === selectedRunId)?.id || runs[0]?.id || "";

  const runDetailQuery = useQuery({
    queryKey: transitionQueryKeys.runDetail(schoolId, activeRunId),
    queryFn: ({ signal }) =>
      getPromotionRun({ schoolId, runId: activeRunId, signal }),
    enabled:
      Boolean(schoolId && activeRunId) &&
      !isParentOnly &&
      activeTab === "promotions",
  });
  const activeRun = runDetailQuery.data;

  const streamModeDraft =
    streamDraftState.runId === activeRun?.id && streamDraftState.mode
      ? streamDraftState.mode
      : activeRun?.streamMode || "KEEP";
  const manualStreams =
    streamDraftState.runId === activeRun?.id ? streamDraftState.manual : {};
  const setStreamModeDraft = (mode) =>
    setStreamDraftState((prev) => ({
      runId: activeRun?.id || "",
      mode,
      manual: prev.runId === activeRun?.id ? prev.manual : {},
    }));
  const setManualStreams = (updater) =>
    setStreamDraftState((prev) => {
      const currentManual = prev.runId === activeRun?.id ? prev.manual : {};
      const nextManual =
        typeof updater === "function" ? updater(currentManual) : updater;
      return {
        runId: activeRun?.id || "",
        mode:
          prev.runId === activeRun?.id
            ? prev.mode
            : activeRun?.streamMode || "KEEP",
        manual: nextManual,
      };
    });

  const studentsPickerQuery = useQuery({
    queryKey: ["transitions", schoolId, "student-picker", studentSearch],
    queryFn: ({ signal }) =>
      listStudents(
        {
          schoolId,
          search: studentSearch,
          lifecycleStatus: "all",
          isActive: "all",
          pageSize: 20,
        },
        { signal },
      ),
    enabled:
      Boolean(schoolId) && !isParentOnly && activeTab === "lifecycle",
  });
  const pickerStudents = studentsPickerQuery.data?.data?.items || [];
  const effectiveStudentId = selectedStudentId || pickerStudents[0]?.id || "";

  const studentHistoryQuery = useQuery({
    queryKey: transitionQueryKeys.studentHistory(schoolId, effectiveStudentId),
    queryFn: ({ signal }) =>
      getStudentStatusHistory({
        schoolId,
        studentId: effectiveStudentId,
        signal,
      }),
    enabled:
      Boolean(schoolId && effectiveStudentId) &&
      !isParentOnly &&
      activeTab === "lifecycle",
  });
  const studentHistory = studentHistoryQuery.data;

  const transfersOutQuery = useQuery({
    queryKey: transitionQueryKeys.transfersOut(schoolId, {
      status: activeTab === "templates" ? "all" : transferOutStatusFilter,
      search: activeTab === "templates" ? "" : transferOutSearch,
    }),
    queryFn: ({ signal }) =>
      listTransfersOut(
        {
          schoolId,
          status: activeTab === "templates" ? "all" : transferOutStatusFilter,
          search: activeTab === "templates" ? "" : transferOutSearch,
        },
        { signal },
      ),
    enabled:
      Boolean(schoolId) &&
      !isParentOnly &&
      (activeTab === "lifecycle" || activeTab === "templates"),
  });

  const clearancesQuery = useQuery({
    queryKey: transitionQueryKeys.clearances(schoolId, {
      status: activeTab === "templates" ? "all" : clearanceStatusFilter,
      search: activeTab === "templates" ? "" : clearanceSearch,
    }),
    queryFn: ({ signal }) =>
      listExitClearances(
        {
          schoolId,
          status: activeTab === "templates" ? "all" : clearanceStatusFilter,
          search: activeTab === "templates" ? "" : clearanceSearch,
        },
        { signal },
      ),
    enabled:
      Boolean(schoolId) &&
      !isParentOnly &&
      (activeTab === "clearances" || activeTab === "templates"),
  });

  const transfersInQuery = useQuery({
    queryKey: transitionQueryKeys.transfersIn(schoolId, {
      status: activeTab === "templates" ? "all" : transferInStatusFilter,
      search: activeTab === "templates" ? "" : transferInSearch,
    }),
    queryFn: ({ signal }) =>
      listTransfersIn(
        {
          schoolId,
          status: activeTab === "templates" ? "all" : transferInStatusFilter,
          search: activeTab === "templates" ? "" : transferInSearch,
        },
        { signal },
      ),
    enabled:
      Boolean(schoolId) &&
      !isParentOnly &&
      (activeTab === "transfers-in" || activeTab === "templates"),
  });

  const graduationsQuery = useQuery({
    queryKey: transitionQueryKeys.graduations(schoolId, {
      academicYearId: activeTab === "templates" ? "" : graduationYearFilter,
      search: activeTab === "templates" ? "" : graduationSearch,
    }),
    queryFn: ({ signal }) =>
      listGraduations(
        {
          schoolId,
          academicYearId: activeTab === "templates" ? "" : graduationYearFilter,
          search: activeTab === "templates" ? "" : graduationSearch,
        },
        { signal },
      ),
    enabled:
      Boolean(schoolId) &&
      !isParentOnly &&
      (activeTab === "graduations" || activeTab === "templates"),
  });

  const rulesQuery = useQuery({
    queryKey: transitionQueryKeys.rules(schoolId),
    queryFn: ({ signal }) => listPromotionRules({ schoolId, signal }),
    enabled:
      Boolean(schoolId) &&
      !isParentOnly &&
      canManageRules &&
      activeTab === "rules",
  });

  const invalidateAll = async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: ["transitions", schoolId] }),
      queryClient.invalidateQueries({ queryKey: ["students"] }),
    ]);
  };

  const syncMutation = useMutation({
    mutationFn: () => syncExpiredSuspensions({ schoolId }),
    onSuccess: async (res) => {
      const count = Number(res?.reinstated || 0);
      notifySuccess(
        count
          ? `Auto-reinstated ${count} expired suspension${count === 1 ? "" : "s"}.`
          : "All active suspensions are up to date.",
      );
      await invalidateAll();
    },
    onError: notifyError,
  });

  const allocateStreamsMutation = useMutation({
    mutationFn: () => {
      const assignments =
        streamModeDraft === "MANUAL"
          ? Object.entries(manualStreams)
              .filter(([, toStreamId]) => Boolean(toStreamId))
              .map(([itemId, toStreamId]) => ({ itemId, toStreamId }))
          : [];
      return allocatePromotionRunStreams({
        schoolId,
        runId: activeRun.id,
        mode: streamModeDraft,
        assignments,
      });
    },
    onSuccess: async () => {
      notifySuccess("Stream allocations updated.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const approveRunMutation = useMutation({
    mutationFn: () =>
      approvePromotionRun({
        schoolId,
        runId: activeRun.id,
        ...(demoCoApproverId ? { demoCoApproverId } : {}),
      }),
    onSuccess: async () => {
      notifySuccess("Promotion run approved and ready for execution.");
      setDemoCoApproverId("");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const executeRunMutation = useMutation({
    mutationFn: () => executePromotionRun({ schoolId, runId: activeRun.id }),
    onSuccess: async (res) => {
      notifySuccess(
        res?.alreadyExecuted
          ? "Run was already executed (idempotent check)."
          : `Executed promotion run for ${res?.processed ?? 0} students.`,
      );
      await invalidateAll();
    },
    onError: notifyError,
  });

  const approveTransferOutMutation = useMutation({
    mutationFn: (studentId) => approveTransferOut({ schoolId, studentId }),
    onSuccess: async () => {
      notifySuccess("Transfer-out approved.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const completeTransferOutMutation = useMutation({
    mutationFn: (studentId) =>
      completeTransferOut({ schoolId, studentId, documentsReleased: true }),
    onSuccess: async (res) => {
      notifySuccess(
        `Transfer completed · Letter ${res?.transfer?.transferLetterNo || "issued"}.`,
      );
      await invalidateAll();
    },
    onError: notifyError,
  });

  const toggleClearanceMutation = useMutation({
    mutationFn: ({ studentId, department, isCleared }) =>
      updateExitClearanceItem({
        schoolId,
        studentId,
        department,
        isCleared,
      }),
    onSuccess: async () => {
      notifySuccess("Clearance item updated.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const approveTransferInMutation = useMutation({
    mutationFn: (transferInId) =>
      approveTransferIn({ schoolId, transferInId }),
    onSuccess: async () => {
      notifySuccess("Incoming transfer placement approved.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const saveSettingsMutation = useMutation({
    mutationFn: () =>
      updateTransitionSettings({
        schoolId,
        finalClassLevelId: settingsDraft.finalClassLevelId || null,
        transitionFeePolicy: settingsDraft.transitionFeePolicy,
        promotionRollbackWindowHours: Number(
          settingsDraft.promotionRollbackWindowHours || 72,
        ),
      }),
    onSuccess: async () => {
      notifySuccess("Transition settings saved.");
      await invalidateAll();
      setSettingsOverride(null);
    },
    onError: notifyError,
  });

  const deleteRuleMutation = useMutation({
    mutationFn: (ruleId) => deletePromotionRule({ schoolId, ruleId }),
    onSuccess: async () => {
      setDeleteRuleTarget(null);
      notifySuccess("Promotion rule deleted.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const filteredRunItems = useMemo(() => {
    const items = activeRun?.items || [];
    const q = runItemSearch.trim().toLowerCase();
    return items.filter((item) => {
      if (runDecisionFilter !== "all" && item.decision !== runDecisionFilter) {
        return false;
      }
      if (
        q &&
        !`${item.studentName} ${item.admissionNo || ""} ${item.fromClassName || ""}`
          .toLowerCase()
          .includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [activeRun?.items, runDecisionFilter, runItemSearch]);

  const runDecisionCounts = useMemo(() => {
    const counts = { PROMOTE: 0, REPEAT: 0, GRADUATE: 0, HOLD: 0, EXCLUDE: 0 };
    for (const item of activeRun?.items || []) {
      counts[item.decision] = (counts[item.decision] || 0) + 1;
    }
    return counts;
  }, [activeRun?.items]);

  const selectTab = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tabId);
    setSearchParams(next, { replace: true });
  };

  if (isParentOnly) {
    return <ParentTransitionsPortal schoolId={schoolId} />;
  }

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <div className="rounded-3xl border border-line bg-surface px-5 py-14 text-center text-sm text-muted">
          Choose a school in the top navigation to manage student transitions.
        </div>
      </PageContainer>
    );
  }

  const tabs = [
    { id: "overview", label: "Overview & Reports" },
    { id: "promotions", label: "Promotion Runs" },
    { id: "lifecycle", label: "Student Lifecycle" },
    { id: "clearances", label: "Exit Clearances" },
    { id: "transfers-in", label: "Transfers In" },
    { id: "graduations", label: "Graduations" },
    { id: "templates", label: "Document Templates" },
    ...(canManageRules ? [{ id: "rules", label: "Rules & Settings" }] : []),
  ];

  const classes = meta?.classLevels || [];
  const activeStudent = studentHistory?.student || null;
  const devMockActive = isDevMockSessionActive();
  const isSelfApprover =
    activeRun && user?.id && String(activeRun.createdBy) === String(user.id);
  const canSubmitApprove =
    Boolean(activeRun) &&
    activeRun.status === "DRAFT" &&
    canApproveOrExecuteRun &&
    (!isSelfApprover || (devMockActive && Boolean(demoCoApproverId)));

  const activeTransferOut =
    studentHistory?.transfersOut?.find((t) =>
      ["REQUESTED", "APPROVED"].includes(t.status),
    ) || null;

  return (
    <PageContainer width="wide" className="space-y-6">
      <header className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <p className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-forest">
              <ArrowRightLeft aria-hidden="true" className="size-3.5" />
              Unified Student Lifecycle Engine
            </p>
            <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep sm:text-3xl">
              Student Transitions
            </h1>
            <p className="mt-1 max-w-2xl text-sm text-muted">
              Manage batch promotions, graduations, transfers in &amp; out,
              suspensions, withdrawals, expulsions, and exit clearances with full
              enrollment history preserved.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => selectTab("templates")}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep transition hover:bg-page"
            >
              <Printer aria-hidden="true" className="size-3.5 text-forest" />
              Document templates
            </button>
            {canSuspendOrReinstate ? (
              <button
                type="button"
                onClick={() => syncMutation.mutate()}
                disabled={syncMutation.isPending}
                className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep transition hover:bg-page disabled:opacity-60"
              >
                <RefreshCw
                  aria-hidden="true"
                  className={cn("size-3.5", syncMutation.isPending && "animate-spin")}
                />
                Sync expired suspensions
              </button>
            ) : null}
            {canCreateRun ? (
              <Button
                type="button"
                onClick={() => setModal({ type: "new-run" })}
                className="h-10 gap-1.5 px-4 text-xs sm:text-sm"
              >
                <Plus aria-hidden="true" className="size-4" />
                New promotion run
              </Button>
            ) : null}
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Student transitions sections"
          className="-mx-1 mt-5 flex gap-1.5 overflow-x-auto border-t border-line/70 px-1 pt-4"
        >
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => selectTab(tab.id)}
              className={cn(
                "min-h-10 shrink-0 rounded-xl px-3.5 text-xs font-semibold transition sm:text-sm",
                activeTab === tab.id
                  ? "bg-forest text-on-forest shadow-sm"
                  : "border border-line bg-surface text-muted hover:bg-page hover:text-deep",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      {activeTab === "overview" ? (
        <section className="space-y-6">
          <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm sm:p-5">
            <div className="grid gap-3 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="tr-rep-year"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  Academic year
                </label>
                <select
                  id="tr-rep-year"
                  className={selectControlClass}
                  value={reportFilters.academicYearId}
                  onChange={(e) =>
                    setReportFilters((prev) => ({
                      ...prev,
                      academicYearId: e.target.value,
                    }))
                  }
                >
                  <option value="">All academic years</option>
                  {(meta?.academicYears || []).map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="tr-rep-from"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  From effective date
                </label>
                <input
                  id="tr-rep-from"
                  type="date"
                  className={inputControlClass}
                  value={reportFilters.fromDate}
                  onChange={(e) =>
                    setReportFilters((prev) => ({
                      ...prev,
                      fromDate: e.target.value,
                    }))
                  }
                />
              </div>
              <div>
                <label
                  htmlFor="tr-rep-to"
                  className="mb-1 block text-xs font-semibold text-muted"
                >
                  To effective date
                </label>
                <input
                  id="tr-rep-to"
                  type="date"
                  className={inputControlClass}
                  value={reportFilters.toDate}
                  onChange={(e) =>
                    setReportFilters((prev) => ({
                      ...prev,
                      toDate: e.target.value,
                    }))
                  }
                />
              </div>
            </div>
          </div>

          {reportsQuery.isPending ? (
            <LoadingState label="Loading transition metrics…" />
          ) : reportsQuery.isError ? (
            <RetryState
              label="Unable to load transition report"
              onRetry={() => reportsQuery.refetch()}
            />
          ) : (
            <>
              <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-7">
                <MetricCard
                  label="Promoted"
                  value={reportsQuery.data?.summary?.promoted}
                  onClick={() => selectTab("promotions")}
                />
                <MetricCard
                  label="Repeated"
                  value={reportsQuery.data?.summary?.repeated}
                  onClick={() => selectTab("promotions")}
                />
                <MetricCard
                  label="Graduated"
                  value={reportsQuery.data?.summary?.graduated}
                  onClick={() => selectTab("graduations")}
                />
                <MetricCard
                  label="Transferred Out"
                  value={reportsQuery.data?.summary?.transferredOut}
                  onClick={() => selectTab("lifecycle")}
                />
                <MetricCard
                  label="Transferred In"
                  value={reportsQuery.data?.summary?.transferredIn}
                  onClick={() => selectTab("transfers-in")}
                />
                <MetricCard
                  label="Suspended"
                  value={
                    meta?.summary?.activeSuspensions ??
                    reportsQuery.data?.summary?.suspended
                  }
                  detail="Currently active"
                  onClick={() => selectTab("lifecycle")}
                />
                <MetricCard
                  label="Pending Clearances"
                  value={reportsQuery.data?.summary?.pendingClearances}
                  onClick={() => selectTab("clearances")}
                />
              </div>

              <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-bold text-deep">
                    <History aria-hidden="true" className="size-4 text-forest" />
                    Recent lifecycle events
                  </h2>
                  <span className="text-xs text-muted tabular-nums">
                    {reportsQuery.data?.summary?.totalEvents ?? 0} total events
                  </span>
                </div>
                {reportsQuery.data?.recentEvents?.length ? (
                  <div className="mt-4 space-y-2.5">
                    {reportsQuery.data.recentEvents.map((ev) => (
                      <div
                        key={ev.id}
                        className="flex flex-col justify-between gap-2 rounded-2xl border border-line/70 bg-page/40 px-4 py-3 sm:flex-row sm:items-center"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => {
                                setSelectedStudentId(ev.studentId);
                                selectTab("lifecycle");
                              }}
                              className="text-sm font-bold text-forest hover:underline"
                            >
                              {ev.studentName}
                            </button>
                            <span className="rounded-full bg-soft px-2 py-0.5 text-[11px] font-semibold text-deep">
                              {EVENT_TYPE_LABELS[ev.type] || ev.type}
                            </span>
                            {ev.referenceNo ? (
                              <span className="text-xs font-medium text-muted tabular-nums">
                                Ref: {ev.referenceNo}
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-1 text-xs text-muted">
                            {STATUS_LABELS[ev.fromStatus] || ev.fromStatus}{" "}
                            &rarr; {STATUS_LABELS[ev.toStatus] || ev.toStatus}
                            {ev.reason ? ` · ${ev.reason}` : ""}
                          </p>
                        </div>
                        <div className="shrink-0 text-xs text-muted tabular-nums sm:text-right">
                          {formatDateShort(ev.effectiveDate)}
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="mt-4 text-sm text-muted">
                    No student status changes recorded for the selected filters.
                  </p>
                )}
              </div>
            </>
          )}
        </section>
      ) : null}

      {activeTab === "promotions" ? (
        <section className="grid gap-5 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-4">
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-bold text-deep">Promotion runs</h2>
                <select
                  aria-label="Filter promotion runs by status"
                  className="h-9 rounded-xl border border-line bg-surface px-2.5 text-xs font-medium text-deep"
                  value={runStatusFilter}
                  onChange={(e) => setRunStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="DRAFT">Draft</option>
                  <option value="APPROVED">Approved</option>
                  <option value="EXECUTED">Executed</option>
                  <option value="ROLLED_BACK">Rolled back</option>
                </select>
              </div>

              {runsQuery.isPending ? (
                <div className="py-8">
                  <LoadingState label="Loading promotion runs…" />
                </div>
              ) : runs.length === 0 ? (
                <p className="py-8 text-center text-xs text-muted">
                  No promotion runs yet. Create one to preview student outcomes.
                </p>
              ) : (
                <ul className="mt-3 space-y-2.5">
                  {runs.map((run) => {
                    const selected = run.id === activeRunId;
                    return (
                      <li key={run.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedRunId(run.id)}
                          className={cn(
                            "w-full rounded-2xl border p-3.5 text-left transition",
                            selected
                              ? "border-forest bg-soft/60"
                              : "border-line bg-surface hover:bg-page/60",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-bold text-deep">
                              {run.fromAcademicYearName} &rarr;{" "}
                              {run.toAcademicYearName}
                            </span>
                            <span className="rounded-full bg-page px-2 py-0.5 text-[10px] font-bold text-deep">
                              {RUN_STATUS_LABELS[run.status] || run.status}
                            </span>
                          </div>
                          <p className="mt-1 text-xs text-muted tabular-nums">
                            {run.counts?.total ?? run.items?.length ?? 0}{" "}
                            students · Created {formatDateShort(run.createdAt)}
                          </p>
                          {run.createdByName ? (
                            <p className="mt-0.5 text-[11px] text-muted">
                              By {run.createdByName}
                            </p>
                          ) : null}
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </div>

          <div className="lg:col-span-8">
            {!activeRunId ? (
              <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-muted">
                Select or create a promotion run to inspect proposed promotions,
                repetitions, and graduations.
              </div>
            ) : runDetailQuery.isPending ? (
              <LoadingState label="Loading promotion run preview…" />
            ) : runDetailQuery.isError ? (
              <RetryState
                label="Unable to load promotion run"
                onRetry={() => runDetailQuery.refetch()}
              />
            ) : activeRun ? (
              <div className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-start sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="text-lg font-bold text-deep">
                        {activeRun.fromAcademicYearName} &rarr;{" "}
                        {activeRun.toAcademicYearName}
                      </h2>
                      <span className="rounded-full bg-soft px-2.5 py-0.5 text-xs font-bold text-forest">
                        {RUN_STATUS_LABELS[activeRun.status] ||
                          activeRun.status}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-muted">
                      Created by {activeRun.createdByName || "Staff"}
                      {activeRun.approvedByName
                        ? ` · Approved by ${activeRun.approvedByName}`
                        : ""}
                      {activeRun.executedAt
                        ? ` · Executed ${formatDateTimeShort(activeRun.executedAt)}`
                        : ""}
                    </p>
                    {activeRun.notes ? (
                      <p className="mt-1 text-xs text-deep/80">
                        {activeRun.notes}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {activeRun.status === "DRAFT" && canApproveOrExecuteRun ? (
                      <Button
                        type="button"
                        disabled={!canSubmitApprove || approveRunMutation.isPending}
                        onClick={() => approveRunMutation.mutate()}
                        className="h-10 px-4 text-xs"
                      >
                        {approveRunMutation.isPending
                          ? "Approving…"
                          : "Approve run"}
                      </Button>
                    ) : null}
                    {activeRun.status === "APPROVED" &&
                    canApproveOrExecuteRun ? (
                      <Button
                        type="button"
                        disabled={executeRunMutation.isPending}
                        onClick={() => executeRunMutation.mutate()}
                        className="h-10 px-4 text-xs"
                      >
                        {executeRunMutation.isPending
                          ? "Executing…"
                          : "Execute run"}
                      </Button>
                    ) : null}
                    {activeRun.status === "EXECUTED" && canRollbackRun ? (
                      <button
                        type="button"
                        disabled={!activeRun.rollbackEligibility?.allowed}
                        title={
                          activeRun.rollbackEligibility?.reason ||
                          "Roll back executed promotion run"
                        }
                        onClick={() =>
                          setModal({ type: "rollback-run", runId: activeRun.id })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-error/30 bg-error-soft/40 px-3.5 text-xs font-semibold text-error transition hover:bg-error-soft disabled:cursor-not-allowed disabled:opacity-50"
                      >
                        <RotateCcw aria-hidden="true" className="size-3.5" />
                        Roll back run
                      </button>
                    ) : null}
                  </div>
                </div>

                {activeRun.status === "DRAFT" && isSelfApprover ? (
                  <div className="flex flex-col gap-2 rounded-2xl border border-amber-300/70 bg-amber-50/80 p-3.5 text-xs text-amber-950 sm:flex-row sm:items-center sm:justify-between">
                    <p>
                      <span className="font-bold">Two-person approval:</span>{" "}
                      {devMockActive
                        ? "You created this run. Select a co-approver in dev mode or have a second administrator approve."
                        : "Another administrator or manager must approve this run before execution."}
                    </p>
                    {devMockActive && meta?.coApprovers?.length ? (
                      <select
                        aria-label="Select demo co-approver"
                        className="h-9 rounded-xl border border-amber-300 bg-white px-2.5 text-xs text-deep"
                        value={demoCoApproverId}
                        onChange={(e) => setDemoCoApproverId(e.target.value)}
                      >
                        <option value="">Select co-approver…</option>
                        {meta.coApprovers.map((u) => (
                          <option key={u.id} value={u.id}>
                            {u.fullName} ({u.role})
                          </option>
                        ))}
                      </select>
                    ) : null}
                  </div>
                ) : null}

                {activeRun.status === "EXECUTED" &&
                activeRun.rollbackEligibility &&
                !activeRun.rollbackEligibility.allowed ? (
                  <div className="rounded-2xl border border-line bg-page/70 px-3.5 py-2.5 text-xs text-muted">
                    Rollback unavailable: {activeRun.rollbackEligibility.reason}
                  </div>
                ) : null}

                <div className="flex flex-wrap gap-2">
                  {Object.entries(runDecisionCounts).map(([key, total]) => (
                    <span
                      key={key}
                      className={cn(
                        "inline-flex items-center gap-1.5 rounded-xl px-2.5 py-1 text-xs font-semibold tabular-nums",
                        PROMOTION_DECISION_CLASSES[key],
                      )}
                    >
                      {PROMOTION_DECISION_LABELS[key]}: {total}
                    </span>
                  ))}
                </div>

                {activeRun.status === "DRAFT" && canApproveOrExecuteRun ? (
                  <div className="flex flex-col gap-2 rounded-2xl border border-line bg-page/50 p-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex flex-wrap items-center gap-2">
                      <label
                        htmlFor="stream-alloc-mode"
                        className="text-xs font-semibold text-deep"
                      >
                        Stream allocation:
                      </label>
                      <select
                        id="stream-alloc-mode"
                        className="h-9 rounded-xl border border-line bg-surface px-2.5 text-xs font-medium text-deep"
                        value={streamModeDraft}
                        onChange={(e) => setStreamModeDraft(e.target.value)}
                      >
                        <option value="KEEP">Keep matching stream</option>
                        <option value="REBALANCE">Re-balance evenly</option>
                        <option value="MANUAL">Manual assignment</option>
                      </select>
                    </div>
                    <button
                      type="button"
                      disabled={allocateStreamsMutation.isPending}
                      onClick={() => allocateStreamsMutation.mutate()}
                      className="inline-flex min-h-9 items-center justify-center rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-forest transition hover:bg-soft/60 disabled:opacity-50"
                    >
                      {allocateStreamsMutation.isPending
                        ? "Applying…"
                        : "Apply stream allocation"}
                    </button>
                  </div>
                ) : null}

                <div className="grid gap-2.5 sm:grid-cols-2">
                  <div className="relative">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                    />
                    <input
                      type="search"
                      aria-label="Search students in promotion run"
                      placeholder="Search student or admission no…"
                      className={`${inputControlClass} pl-9`}
                      value={runItemSearch}
                      onChange={(e) => setRunItemSearch(e.target.value)}
                    />
                  </div>
                  <select
                    aria-label="Filter items by decision"
                    className={selectControlClass}
                    value={runDecisionFilter}
                    onChange={(e) => setRunDecisionFilter(e.target.value)}
                  >
                    <option value="all">All decisions</option>
                    {Object.entries(PROMOTION_DECISION_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="hidden overflow-x-auto md:block">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wider text-muted">
                        <th className="py-2.5 pr-3">Student</th>
                        <th className="py-2.5 pr-3">Current</th>
                        <th className="py-2.5 pr-3">Avg / Fees</th>
                        <th className="py-2.5 pr-3">Decision</th>
                        <th className="py-2.5 pr-3">Destination</th>
                        <th className="py-2.5 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line/60">
                      {filteredRunItems.map((item) => {
                        const destClassId =
                          item.decision === "REPEAT"
                            ? item.fromClassLevelId
                            : item.toClassLevelId;
                        const destStreams =
                          classes.find((c) => c.id === destClassId)?.streams ||
                          [];
                        return (
                          <tr key={item.id} className="align-top">
                            <td className="py-3 pr-3">
                              <p className="font-bold text-deep">
                                {item.studentName}
                              </p>
                              <p className="text-[11px] text-muted tabular-nums">
                                {item.admissionNo || "—"}
                              </p>
                            </td>
                            <td className="py-3 pr-3 text-deep">
                              {item.fromClassName} {item.fromStreamName || ""}
                            </td>
                            <td className="py-3 pr-3 tabular-nums">
                              <p className="font-semibold text-deep">
                                {item.averageScore !== null &&
                                item.averageScore !== undefined
                                  ? `${item.averageScore}%`
                                  : "—"}
                              </p>
                              {item.feeClearanceFlag ? (
                                <span className="mt-0.5 inline-block rounded-md bg-amber-100 px-1.5 py-0.5 text-[10px] font-bold text-amber-900">
                                  Arrears {formatKes(item.feeArrears)}
                                </span>
                              ) : (
                                <span className="text-[11px] text-muted">
                                  Cleared
                                </span>
                              )}
                            </td>
                            <td className="py-3 pr-3">
                              <span
                                className={cn(
                                  "inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold",
                                  PROMOTION_DECISION_CLASSES[item.decision],
                                )}
                              >
                                {PROMOTION_DECISION_LABELS[item.decision] ||
                                  item.decision}
                              </span>
                              <p className="mt-1 max-w-[220px] text-[11px] text-muted">
                                {item.reason}
                              </p>
                            </td>
                            <td className="py-3 pr-3 text-deep">
                              {["PROMOTE", "REPEAT"].includes(item.decision) ? (
                                activeRun.status === "DRAFT" &&
                                streamModeDraft === "MANUAL" &&
                                destStreams.length ? (
                                  <div className="space-y-1">
                                    <span className="block font-medium">
                                      {item.toClassName}
                                    </span>
                                    <select
                                      aria-label={`Stream for ${item.studentName}`}
                                      className="h-8 rounded-lg border border-line bg-surface px-2 text-xs"
                                      value={
                                        manualStreams[item.id] ??
                                        item.toStreamId ??
                                        ""
                                      }
                                      onChange={(e) =>
                                        setManualStreams((prev) => ({
                                          ...prev,
                                          [item.id]: e.target.value,
                                        }))
                                      }
                                    >
                                      {destStreams.map((s) => (
                                        <option key={s.id} value={s.id}>
                                          {s.name}
                                        </option>
                                      ))}
                                    </select>
                                  </div>
                                ) : (
                                  <span>
                                    {item.toClassName || "—"}{" "}
                                    {item.toStreamName || ""}
                                  </span>
                                )
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                            <td className="py-3 text-right">
                              {activeRun.status === "DRAFT" &&
                              canOverrideRun ? (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setModal({
                                      type: "override-item",
                                      runId: activeRun.id,
                                      item,
                                    })
                                  }
                                  className="inline-flex min-h-8 items-center rounded-lg border border-line px-2.5 text-xs font-semibold text-forest hover:bg-soft/60"
                                >
                                  Override
                                </button>
                              ) : (
                                <span className="text-[11px] text-muted">
                                  {item.executed ? "Applied" : "Locked"}
                                </span>
                              )}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                <div className="space-y-3 md:hidden">
                  {filteredRunItems.map((item) => (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-line/80 bg-page/40 p-3.5 text-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <p className="text-sm font-bold text-deep">
                            {item.studentName}
                          </p>
                          <p className="text-muted">
                            {item.fromClassName} {item.fromStreamName || ""} &rarr;{" "}
                            {["PROMOTE", "REPEAT"].includes(item.decision)
                              ? `${item.toClassName || ""} ${item.toStreamName || ""}`
                              : PROMOTION_DECISION_LABELS[item.decision]}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold",
                            PROMOTION_DECISION_CLASSES[item.decision],
                          )}
                        >
                          {PROMOTION_DECISION_LABELS[item.decision]}
                        </span>
                      </div>
                      <p className="mt-2 text-muted">{item.reason}</p>
                      <div className="mt-2.5 flex items-center justify-between gap-2">
                        <span className="tabular-nums text-muted">
                          Avg: {item.averageScore ?? "—"}%
                          {item.feeClearanceFlag
                            ? ` · Arrears ${formatKes(item.feeArrears)}`
                            : ""}
                        </span>
                        {activeRun.status === "DRAFT" && canOverrideRun ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "override-item",
                                runId: activeRun.id,
                                item,
                              })
                            }
                            className="rounded-lg border border-line bg-surface px-2.5 py-1.5 font-semibold text-forest"
                          >
                            Override
                          </button>
                        ) : null}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {activeTab === "lifecycle" ? (
        <section className="space-y-6">
          <div className="grid gap-5 lg:grid-cols-12">
            <div className="rounded-3xl border border-line bg-surface p-4 shadow-sm lg:col-span-4">
              <h2 className="text-sm font-bold text-deep">Select student</h2>
              <div className="relative mt-3">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  aria-label="Search students for lifecycle transition"
                  placeholder="Search by name or admission no…"
                  className={`${inputControlClass} pl-9`}
                  value={studentSearch}
                  onChange={(e) => setStudentSearch(e.target.value)}
                />
              </div>

              {studentsPickerQuery.isPending ? (
                <div className="py-8">
                  <LoadingState label="Searching students…" />
                </div>
              ) : (
                <ul className="mt-3 max-h-[420px] space-y-2 overflow-y-auto pr-1">
                  {pickerStudents.map((stu) => {
                    const selected = stu.id === effectiveStudentId;
                    return (
                      <li key={stu.id}>
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(stu.id)}
                          className={cn(
                            "flex w-full items-center justify-between gap-2 rounded-2xl border px-3.5 py-2.5 text-left transition",
                            selected
                              ? "border-forest bg-soft/60"
                              : "border-line bg-surface hover:bg-page/60",
                          )}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-bold text-deep">
                              {stu.fullName}
                            </p>
                            <p className="truncate text-xs text-muted tabular-nums">
                              {stu.admissionNo || "No admission no"}
                              {stu.placement?.className
                                ? ` · ${stu.placement.className}`
                                : ""}
                            </p>
                          </div>
                          <StatusBadge status={stu.lifecycleStatus} />
                        </button>
                      </li>
                    );
                  })}
                  {pickerStudents.length === 0 ? (
                    <li className="py-6 text-center text-xs text-muted">
                      No matching students found.
                    </li>
                  ) : null}
                </ul>
              )}
            </div>

            <div className="lg:col-span-8">
              {!effectiveStudentId ? (
                <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-muted">
                  Choose a student to manage suspensions, withdrawals, transfers
                  out, expulsions, graduations, or re-admissions.
                </div>
              ) : studentHistoryQuery.isPending ? (
                <LoadingState label="Loading student transition history…" />
              ) : studentHistoryQuery.isError ? (
                <RetryState
                  label="Unable to load student lifecycle history"
                  onRetry={() => studentHistoryQuery.refetch()}
                />
              ) : activeStudent ? (
                <div className="space-y-5 rounded-3xl border border-line bg-surface p-5 shadow-sm">
                  <div className="flex flex-col gap-3 border-b border-line pb-4 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-xl font-bold text-deep">
                          {activeStudent.fullName}
                        </h2>
                        <StatusBadge status={activeStudent.lifecycleStatus} />
                        {activeStudent.isRepeating ? (
                          <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-bold text-amber-900">
                            Repeating
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-muted tabular-nums">
                        {activeStudent.admissionNo || "No admission no"} · Fee
                        balance: {formatKes(activeStudent.feeBalance)} · Active
                        library loans: {activeStudent.activeLibraryLoans ?? 0}
                      </p>
                    </div>
                    <Link
                      to={`/students/${activeStudent.id}`}
                      className="inline-flex min-h-9 items-center rounded-xl border border-line px-3 text-xs font-semibold text-forest hover:bg-soft/60"
                    >
                      Open profile
                    </Link>
                  </div>

                  {studentHistory?.activeSuspension ? (
                    <div className="rounded-2xl border border-amber-300 bg-amber-50 p-4 text-xs text-amber-950">
                      <p className="font-bold">
                        Active suspension:{" "}
                        {formatDateShort(
                          studentHistory.activeSuspension.startDate,
                        )}{" "}
                        &rarr;{" "}
                        {formatDateShort(
                          studentHistory.activeSuspension.endDate,
                        )}{" "}
                        (
                        {studentHistory.activeSuspension.autoReinstate
                          ? "Auto-reinstate enabled"
                          : "Manual reinstatement required"}
                        )
                      </p>
                      {studentHistory.activeSuspension.conditions ? (
                        <p className="mt-1">
                          Conditions:{" "}
                          {studentHistory.activeSuspension.conditions}
                        </p>
                      ) : null}
                    </div>
                  ) : null}

                  <div className="flex flex-wrap gap-2">
                    {activeStudent.lifecycleStatus === "ACTIVE" ? (
                      <>
                        {canSuspendOrReinstate ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "suspend",
                                student: activeStudent,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 text-xs font-semibold text-amber-950 hover:bg-amber-100"
                          >
                            <Clock aria-hidden="true" className="size-3.5" />
                            Suspend
                          </button>
                        ) : null}
                        {canStartTransferOrWithdraw ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "transfer-out",
                                student: activeStudent,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                          >
                            <ArrowRightLeft
                              aria-hidden="true"
                              className="size-3.5"
                            />
                            Start transfer out
                          </button>
                        ) : null}
                        {canStartTransferOrWithdraw ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "withdraw",
                                student: activeStudent,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 text-xs font-semibold text-orange-950 hover:bg-orange-100"
                          >
                            <LogOut aria-hidden="true" className="size-3.5" />
                            Withdraw
                          </button>
                        ) : null}
                        {canGraduate ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "graduate",
                                student: activeStudent,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-sky-300 bg-sky-50 px-3.5 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                          >
                            <GraduationCap
                              aria-hidden="true"
                              className="size-3.5"
                            />
                            Graduate
                          </button>
                        ) : null}
                        {canExpelPropose ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "expel",
                                student: activeStudent,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-error/30 bg-error-soft/50 px-3.5 text-xs font-semibold text-error hover:bg-error-soft"
                          >
                            <ShieldAlert
                              aria-hidden="true"
                              className="size-3.5"
                            />
                            Expel
                          </button>
                        ) : null}
                      </>
                    ) : null}

                    {activeStudent.lifecycleStatus === "SUSPENDED" ? (
                      <>
                        {canSuspendOrReinstate ? (
                          <Button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "reinstate",
                                student: activeStudent,
                              })
                            }
                            className="h-10 gap-1.5 px-3.5 text-xs"
                          >
                            <UserCheck aria-hidden="true" className="size-3.5" />
                            Reinstate student
                          </Button>
                        ) : null}
                        {canStartTransferOrWithdraw ? (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  type: "transfer-out",
                                  student: activeStudent,
                                })
                              }
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                            >
                              Start transfer out
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  type: "withdraw",
                                  student: activeStudent,
                                })
                              }
                              className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-orange-300 bg-orange-50 px-3.5 text-xs font-semibold text-orange-950 hover:bg-orange-100"
                            >
                              Withdraw
                            </button>
                          </>
                        ) : null}
                        {canExpelPropose ? (
                          <button
                            type="button"
                            onClick={() =>
                              setModal({
                                type: "expel",
                                student: activeStudent,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-error/30 bg-error-soft/50 px-3.5 text-xs font-semibold text-error hover:bg-error-soft"
                          >
                            Expel
                          </button>
                        ) : null}
                      </>
                    ) : null}

                    {["WITHDRAWN", "TRANSFERRED_OUT"].includes(
                      activeStudent.lifecycleStatus,
                    ) && canReadmit ? (
                      <Button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "readmit",
                            student: activeStudent,
                          })
                        }
                        className="h-10 gap-1.5 px-3.5 text-xs"
                      >
                        <UserPlus aria-hidden="true" className="size-3.5" />
                        Re-admit student
                      </Button>
                    ) : null}

                    {["GRADUATED", "EXPELLED"].includes(
                      activeStudent.lifecycleStatus,
                    ) && canReverseStatus ? (
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "reverse",
                            student: activeStudent,
                          })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-error/30 bg-surface px-3.5 text-xs font-semibold text-error hover:bg-error-soft/40"
                      >
                        <RotateCcw aria-hidden="true" className="size-3.5" />
                        Reverse terminal status
                      </button>
                    ) : null}

                    {activeTransferOut && canApproveOrCompleteTransferOut ? (
                      activeTransferOut.status === "REQUESTED" ? (
                        <Button
                          type="button"
                          disabled={approveTransferOutMutation.isPending}
                          onClick={() =>
                            approveTransferOutMutation.mutate(activeStudent.id)
                          }
                          className="h-10 px-3.5 text-xs"
                        >
                          Approve transfer out
                        </Button>
                      ) : (
                        <Button
                          type="button"
                          disabled={completeTransferOutMutation.isPending}
                          onClick={() =>
                            completeTransferOutMutation.mutate(activeStudent.id)
                          }
                          className="h-10 px-3.5 text-xs"
                        >
                          Complete transfer &amp; issue letter
                        </Button>
                      )
                    ) : null}

                    {studentHistory?.transfersOut?.length ? (
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "transfer-out",
                            record: {
                              ...studentHistory.transfersOut[0],
                              studentName: activeStudent.fullName,
                              admissionNo: activeStudent.admissionNo,
                              lifecycleStatus: activeStudent.lifecycleStatus,
                              clearance: studentHistory.clearances?.[0] || null,
                            },
                          })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Transfer Out Letter
                      </button>
                    ) : null}

                    {studentHistory?.clearances?.length ? (
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "exit-clearance",
                            record: {
                              ...studentHistory.clearances[0],
                              studentName: activeStudent.fullName,
                              admissionNo: activeStudent.admissionNo,
                            },
                          })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Exit Clearance Form
                      </button>
                    ) : null}

                    {studentHistory?.graduations?.length ? (
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "graduation-certificate",
                            record: {
                              ...studentHistory.graduations[0],
                              studentName: activeStudent.fullName,
                              admissionNo: activeStudent.admissionNo,
                            },
                          })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Graduation Certificate
                      </button>
                    ) : null}

                    {studentHistory?.graduations?.length ||
                    activeStudent.lifecycleStatus === "GRADUATED" ? (
                      <button
                        type="button"
                        onClick={() => {
                          const grad = studentHistory?.graduations?.[0] || {};
                          setModal({
                            type: "document-preview",
                            templateType: "leaving-certificate",
                            record: {
                              ...grad,
                              studentName: activeStudent.fullName,
                              admissionNo: activeStudent.admissionNo,
                              className: grad.className || activeStudent.className,
                              dateOfBirth:
                                grad.dateOfBirth || activeStudent.dateOfBirth,
                              gender: grad.gender || activeStudent.gender,
                              admissionDate:
                                grad.admissionDate || activeStudent.admissionDate,
                              curriculum:
                                grad.curriculum || activeStudent.curriculum,
                              subjectsStudied:
                                grad.subjectsStudied ||
                                activeStudent.subjectsStudied,
                              cocurricularSummary:
                                grad.cocurricularSummary ||
                                activeStudent.cocurricularSummary,
                            },
                          });
                        }}
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <GraduationCap
                          aria-hidden="true"
                          className="size-3.5 text-forest"
                        />
                        Leaving Certificate
                      </button>
                    ) : null}

                    {studentHistory?.transfersIn?.length ? (
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "transfer-in",
                            record: {
                              ...studentHistory.transfersIn[0],
                              studentName: activeStudent.fullName,
                              studentAdmissionNo: activeStudent.admissionNo,
                            },
                          })
                        }
                        className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Transfer In Letter
                      </button>
                    ) : null}
                  </div>

                  <div>
                    <h3 className="flex items-center gap-2 text-sm font-bold text-deep">
                      <History
                        aria-hidden="true"
                        className="size-4 text-forest"
                      />
                      Status history (single source of truth)
                    </h3>
                    {studentHistory?.history?.length ? (
                      <ol className="mt-3 space-y-2.5">
                        {studentHistory.history.map((item) => (
                          <li
                            key={item.id}
                            className="rounded-2xl border border-line/70 bg-page/40 p-3.5 text-xs"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-2">
                              <span className="font-bold text-deep">
                                {EVENT_TYPE_LABELS[item.type] || item.type}
                              </span>
                              <span className="text-muted tabular-nums">
                                Effective {formatDateShort(item.effectiveDate)}
                              </span>
                            </div>
                            <p className="mt-1 text-muted">
                              {STATUS_LABELS[item.fromStatus] ||
                                item.fromStatus}{" "}
                              &rarr;{" "}
                              {STATUS_LABELS[item.toStatus] || item.toStatus}
                              {item.referenceNo
                                ? ` · Ref: ${item.referenceNo}`
                                : ""}
                              {item.createdByName
                                ? ` · By ${item.createdByName}`
                                : ""}
                            </p>
                            {item.reason ? (
                              <p className="mt-1 text-deep">{item.reason}</p>
                            ) : null}
                          </li>
                        ))}
                      </ol>
                    ) : (
                      <p className="mt-2 text-xs text-muted">
                        No transition history recorded yet for this student.
                      </p>
                    )}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-bold text-deep">
                  Transfers Out Queue
                </h2>
                <p className="text-xs text-muted">
                  Clearance must be cleared or waived before admin approval and
                  letter issuance. Fee balances remain on the books.
                </p>
              </div>
              <div className="flex flex-wrap gap-2">
                <input
                  type="search"
                  aria-label="Search transfers out"
                  placeholder="Search student or destination…"
                  className="h-9 rounded-xl border border-line bg-surface px-3 text-xs text-deep"
                  value={transferOutSearch}
                  onChange={(e) => setTransferOutSearch(e.target.value)}
                />
                <select
                  aria-label="Filter transfers out status"
                  className="h-9 rounded-xl border border-line bg-surface px-2.5 text-xs text-deep"
                  value={transferOutStatusFilter}
                  onChange={(e) => setTransferOutStatusFilter(e.target.value)}
                >
                  <option value="all">All statuses</option>
                  <option value="REQUESTED">Requested</option>
                  <option value="APPROVED">Approved</option>
                  <option value="COMPLETED">Completed</option>
                </select>
              </div>
            </div>

            {transfersOutQuery.isPending ? (
              <div className="py-6">
                <LoadingState label="Loading transfers out…" />
              </div>
            ) : !(transfersOutQuery.data?.items || []).length ? (
              <p className="py-6 text-center text-xs text-muted">
                No transfer-out requests match your filter.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {(transfersOutQuery.data?.items || []).map((tr) => (
                  <div
                    key={tr.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-line/70 bg-page/40 p-4 sm:flex-row sm:items-center"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedStudentId(tr.studentId)}
                          className="text-sm font-bold text-forest hover:underline"
                        >
                          {tr.studentName}
                        </button>
                        <span className="rounded-full bg-soft px-2 py-0.5 text-[11px] font-bold text-deep">
                          {tr.status}
                        </span>
                        {tr.clearance ? (
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[11px] font-bold",
                              CLEARANCE_STATUS_CLASSES[tr.clearance.status] ||
                                "bg-slate-200 text-slate-700",
                            )}
                          >
                            Clearance: {tr.clearance.status}
                          </span>
                        ) : null}
                      </div>
                      <p className="mt-1 text-xs text-muted">
                        To {tr.destinationSchool} · Effective{" "}
                        {formatDateShort(tr.effectiveDate)}
                        {tr.transferLetterNo
                          ? ` · Letter ${tr.transferLetterNo}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex shrink-0 flex-wrap gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "transfer-out",
                            record: tr,
                          })
                        }
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Transfer Letter
                      </button>
                      {tr.clearance ? (
                        <button
                          type="button"
                          onClick={() =>
                            setModal({
                              type: "document-preview",
                              templateType: "exit-clearance",
                              record: {
                                ...tr.clearance,
                                studentName: tr.studentName,
                                admissionNo: tr.admissionNo,
                                className: tr.className,
                              },
                            })
                          }
                          className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                        >
                          <FileText aria-hidden="true" className="size-3.5 text-forest" />
                          Clearance Form
                        </button>
                      ) : null}
                      {canApproveOrCompleteTransferOut ? (
                        <>
                          {tr.status === "REQUESTED" ? (
                            <Button
                              type="button"
                              disabled={approveTransferOutMutation.isPending}
                              onClick={() =>
                                approveTransferOutMutation.mutate(tr.studentId)
                              }
                              className="h-9 px-3 text-xs"
                            >
                              Approve transfer
                            </Button>
                          ) : null}
                          {tr.status === "APPROVED" ? (
                            <Button
                              type="button"
                              disabled={completeTransferOutMutation.isPending}
                              onClick={() =>
                                completeTransferOutMutation.mutate(tr.studentId)
                              }
                              className="h-9 px-3 text-xs"
                            >
                              Complete &amp; issue letter
                            </Button>
                          ) : null}
                        </>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {activeTab === "clearances" ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="relative flex-1">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                aria-label="Search exit clearances"
                placeholder="Search student or admission no…"
                className={`${inputControlClass} pl-9`}
                value={clearanceSearch}
                onChange={(e) => setClearanceSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter exit clearances by status"
              className={`${selectControlClass} sm:w-52`}
              value={clearanceStatusFilter}
              onChange={(e) => setClearanceStatusFilter(e.target.value)}
            >
              <option value="all">All statuses</option>
              <option value="PENDING">Pending</option>
              <option value="CLEARED">Cleared</option>
              <option value="WAIVED">Waived</option>
            </select>
          </div>

          {clearancesQuery.isPending ? (
            <LoadingState label="Loading exit clearances…" />
          ) : clearancesQuery.isError ? (
            <RetryState
              label="Unable to load exit clearances"
              onRetry={() => clearancesQuery.refetch()}
            />
          ) : !(clearancesQuery.data?.items || []).length ? (
            <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-muted">
              No exit clearance checklists match the selected filter.
            </div>
          ) : (
            <div className="space-y-4">
              {(clearancesQuery.data?.items || []).map((clr) => (
                <div
                  key={clr.id}
                  className="rounded-3xl border border-line bg-surface p-5 shadow-sm"
                >
                  <div className="flex flex-col justify-between gap-3 border-b border-line/70 pb-3 sm:flex-row sm:items-center">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-base font-bold text-deep">
                          {clr.studentName}
                        </h3>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-0.5 text-xs font-bold",
                            CLEARANCE_STATUS_CLASSES[clr.status] ||
                              "bg-slate-200 text-slate-700",
                          )}
                        >
                          {clr.status}
                        </span>
                        <span className="rounded-full bg-page px-2 py-0.5 text-[11px] font-semibold text-muted">
                          {clr.exitType}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted tabular-nums">
                        {clr.admissionNo || "No admission no"} · Fee snapshot:{" "}
                        {formatKes(clr.feeBalanceSnapshot)}
                        {clr.waiveReason
                          ? ` · Waive reason: ${clr.waiveReason}`
                          : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "exit-clearance",
                            record: clr,
                          })
                        }
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Print clearance form
                      </button>
                      {clr.status === "PENDING" && canWaiveClearance ? (
                        <button
                          type="button"
                          onClick={() =>
                            setModal({
                              type: "waive-clearance",
                              studentId: clr.studentId,
                              studentName: clr.studentName,
                            })
                          }
                          className="inline-flex min-h-9 items-center rounded-xl border border-sky-300 bg-sky-50 px-3 text-xs font-semibold text-sky-900 hover:bg-sky-100"
                        >
                          Waive clearance
                        </button>
                      ) : null}
                    </div>
                  </div>

                  <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {(clr.items || []).map((item) => {
                      const canToggle =
                        clr.status !== "WAIVED" &&
                        (item.department === "FEES"
                          ? canClearFees
                          : canClearDepartments);
                      return (
                        <label
                          key={item.id}
                          className={cn(
                            "flex items-start gap-2.5 rounded-2xl border p-3 text-xs transition",
                            item.isCleared
                              ? "border-emerald-200 bg-emerald-50/50"
                              : "border-line bg-page/40",
                            !canToggle && "opacity-75",
                          )}
                        >
                          <input
                            type="checkbox"
                            checked={Boolean(item.isCleared)}
                            disabled={
                              !canToggle || toggleClearanceMutation.isPending
                            }
                            onChange={(e) =>
                              toggleClearanceMutation.mutate({
                                studentId: clr.studentId,
                                department: item.department,
                                isCleared: e.target.checked,
                              })
                            }
                            className="mt-0.5 size-4 rounded border-line text-forest focus:ring-forest"
                          />
                          <div className="min-w-0">
                            <p className="font-bold text-deep">
                              {CLEARANCE_DEPARTMENT_LABELS[item.department] ||
                                item.department}
                            </p>
                            {item.notes ? (
                              <p className="mt-0.5 text-muted">{item.notes}</p>
                            ) : null}
                            {item.clearedAt ? (
                              <p className="mt-0.5 text-[11px] text-emerald-800">
                                Cleared {formatDateShort(item.clearedAt)}
                              </p>
                            ) : null}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "transfers-in" ? (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm sm:flex-row sm:items-center sm:justify-between">
            <div className="grid flex-1 gap-2.5 sm:grid-cols-2">
              <div className="relative">
                <Search
                  aria-hidden="true"
                  className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
                />
                <input
                  type="search"
                  aria-label="Search incoming transfers"
                  placeholder="Search previous school or admission no…"
                  className={`${inputControlClass} pl-9`}
                  value={transferInSearch}
                  onChange={(e) => setTransferInSearch(e.target.value)}
                />
              </div>
              <select
                aria-label="Filter transfers in status"
                className={selectControlClass}
                value={transferInStatusFilter}
                onChange={(e) => setTransferInStatusFilter(e.target.value)}
              >
                <option value="all">All statuses</option>
                <option value="PENDING_APPROVAL">Pending approval</option>
                <option value="APPROVED">Approved</option>
              </select>
            </div>
            {canCreateTransferIn ? (
              <Button
                type="button"
                onClick={() => setModal({ type: "transfer-in" })}
                className="h-10 gap-1.5 px-4 text-xs"
              >
                <Plus aria-hidden="true" className="size-4" />
                Record transfer in
              </Button>
            ) : null}
          </div>

          {transfersInQuery.isPending ? (
            <LoadingState label="Loading incoming transfers…" />
          ) : transfersInQuery.isError ? (
            <RetryState
              label="Unable to load incoming transfers"
              onRetry={() => transfersInQuery.refetch()}
            />
          ) : !(transfersInQuery.data?.items || []).length ? (
            <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-muted">
              No incoming transfers recorded yet.
            </div>
          ) : (
            <div className="space-y-3">
              {(transfersInQuery.data?.items || []).map((item) => (
                <div
                  key={item.id}
                  className="flex flex-col justify-between gap-3 rounded-3xl border border-line bg-surface p-5 shadow-sm sm:flex-row sm:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="text-base font-bold text-deep">
                        {item.studentName || item.previousSchool}
                      </h3>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-bold",
                          item.status === "APPROVED"
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-amber-100 text-amber-900",
                        )}
                      >
                        {item.status === "APPROVED"
                          ? "Placement Approved"
                          : "Pending Placement Approval"}
                      </span>
                    </div>
                    <p className="text-xs text-muted">
                      From {item.previousSchool} ({item.previousClass})
                      {item.previousAdmissionNo
                        ? ` · Prev Adm: ${item.previousAdmissionNo}`
                        : ""}
                      {" · "}Requested placement: {item.placementClassName}{" "}
                      {item.placementStreamName || ""}
                    </p>
                    {item.previousResultsSummary ? (
                      <p className="text-xs text-deep/80">
                        Reference results: {item.previousResultsSummary}
                      </p>
                    ) : null}
                    {item.documentsReceived?.length ? (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {item.documentsReceived.map((doc) => (
                          <span
                            key={doc}
                            className="inline-flex items-center gap-1 rounded-lg bg-page px-2 py-0.5 text-[11px] font-medium text-deep"
                          >
                            <FileText aria-hidden="true" className="size-3" />
                            {doc}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                  <div className="flex shrink-0 flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        setModal({
                          type: "document-preview",
                          templateType: "transfer-in",
                          record: item,
                        })
                      }
                      className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-deep hover:bg-page"
                    >
                      <Printer aria-hidden="true" className="size-3.5 text-forest" />
                      Placement letter
                    </button>
                    {item.status === "PENDING_APPROVAL" && canApproveTransferIn ? (
                      <Button
                        type="button"
                        disabled={approveTransferInMutation.isPending}
                        onClick={() => approveTransferInMutation.mutate(item.id)}
                        className="h-10 shrink-0 px-4 text-xs"
                      >
                        Approve placement
                      </Button>
                    ) : null}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "graduations" ? (
        <section className="space-y-4">
          <div className="grid gap-3 rounded-3xl border border-line bg-surface p-4 shadow-sm sm:grid-cols-2">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                aria-label="Search graduations"
                placeholder="Search student, admission no, or certificate no…"
                className={`${inputControlClass} pl-9`}
                value={graduationSearch}
                onChange={(e) => setGraduationSearch(e.target.value)}
              />
            </div>
            <select
              aria-label="Filter graduations by academic year"
              className={selectControlClass}
              value={graduationYearFilter}
              onChange={(e) => setGraduationYearFilter(e.target.value)}
            >
              <option value="">All academic years</option>
              {(meta?.academicYears || []).map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </div>

          {graduationsQuery.isPending ? (
            <LoadingState label="Loading graduation certificates…" />
          ) : graduationsQuery.isError ? (
            <RetryState
              label="Unable to load graduations"
              onRetry={() => graduationsQuery.refetch()}
            />
          ) : !(graduationsQuery.data?.items || []).length ? (
            <div className="rounded-3xl border border-line bg-surface p-10 text-center text-sm text-muted">
              No graduation certificates issued for this filter.
            </div>
          ) : (
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <div className="hidden overflow-x-auto md:block">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-[11px] font-bold uppercase tracking-wider text-muted">
                      <th className="py-2.5 pr-3">Certificate No.</th>
                      <th className="py-2.5 pr-3">Student</th>
                      <th className="py-2.5 pr-3">Class / Year</th>
                      <th className="py-2.5 pr-3">Ceremony Date</th>
                      <th className="py-2.5 pr-3">Results Ref</th>
                      <th className="py-2.5 text-right">Certificate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line/60">
                    {(graduationsQuery.data?.items || []).map((grad) => (
                      <tr key={grad.id}>
                        <td className="py-3 pr-3 font-mono font-bold text-forest tabular-nums">
                          <span className="inline-flex items-center gap-1.5">
                            <Award aria-hidden="true" className="size-3.5" />
                            {grad.certificateNo}
                          </span>
                        </td>
                        <td className="py-3 pr-3">
                          <p className="font-bold text-deep">
                            {grad.studentName}
                          </p>
                          <p className="text-[11px] text-muted tabular-nums">
                            {grad.admissionNo || "—"}
                          </p>
                        </td>
                        <td className="py-3 pr-3 text-deep">
                          {grad.className || "Final class"} ·{" "}
                          {grad.academicYearName}
                        </td>
                        <td className="py-3 pr-3 text-muted tabular-nums">
                          {formatDateShort(grad.ceremonyDate)}
                        </td>
                        <td className="py-3 pr-3 text-muted">
                          {grad.finalResultsRef || "—"}
                        </td>
                        <td className="py-3 text-right">
                          <div className="inline-flex flex-wrap items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  type: "document-preview",
                                  templateType: "graduation-certificate",
                                  record: grad,
                                })
                              }
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                            >
                              <Printer aria-hidden="true" className="size-3.5 text-forest" />
                              Print certificate
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setModal({
                                  type: "document-preview",
                                  templateType: "leaving-certificate",
                                  record: grad,
                                })
                              }
                              className="inline-flex min-h-8 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                            >
                              <GraduationCap aria-hidden="true" className="size-3.5 text-forest" />
                              Leaving certificate
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="space-y-3 md:hidden">
                {(graduationsQuery.data?.items || []).map((grad) => (
                  <div
                    key={grad.id}
                    className="rounded-2xl border border-line/70 bg-page/40 p-3.5 text-xs"
                  >
                    <p className="font-mono font-bold text-forest tabular-nums">
                      {grad.certificateNo}
                    </p>
                    <p className="mt-1 text-sm font-bold text-deep">
                      {grad.studentName}
                    </p>
                    <p className="text-muted">
                      {grad.className || "Final class"} ·{" "}
                      {grad.academicYearName} ·{" "}
                      {formatDateShort(grad.ceremonyDate)}
                    </p>
                    <div className="mt-2.5 flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "graduation-certificate",
                            record: grad,
                          })
                        }
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Printer aria-hidden="true" className="size-3.5 text-forest" />
                        Print certificate
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          setModal({
                            type: "document-preview",
                            templateType: "leaving-certificate",
                            record: grad,
                          })
                        }
                        className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <GraduationCap aria-hidden="true" className="size-3.5 text-forest" />
                        Leaving certificate
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "templates" ? (
        <TransitionTemplatesGallery
          school={meta?.school}
          transfersIn={transfersInQuery.data?.items || []}
          transfersOut={transfersOutQuery.data?.items || []}
          clearances={clearancesQuery.data?.items || []}
          graduations={graduationsQuery.data?.items || []}
          onOpenModal={(nextModal) => setModal(nextModal)}
          suppressInlinePrint={modal?.type === "document-preview"}
        />
      ) : null}

      {activeTab === "rules" && canManageRules ? (
        <section className="space-y-6">
          <form
            className="rounded-3xl border border-line bg-surface p-5 shadow-sm"
            onSubmit={(e) => {
              e.preventDefault();
              saveSettingsMutation.mutate();
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-bold text-deep">
                <Settings2 aria-hidden="true" className="size-4 text-forest" />
                School Transition Policy Settings
              </h2>
              <Button
                type="submit"
                disabled={saveSettingsMutation.isPending}
                className="h-9 px-4 text-xs"
              >
                {saveSettingsMutation.isPending ? "Saving…" : "Save settings"}
              </Button>
            </div>
            <div className="mt-4 grid gap-4 sm:grid-cols-3">
              <div>
                <label
                  htmlFor="set-final-class"
                  className="mb-1.5 block text-xs font-semibold text-deep"
                >
                  Final graduating class level
                </label>
                <select
                  id="set-final-class"
                  className={selectControlClass}
                  value={settingsDraft.finalClassLevelId}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      finalClassLevelId: e.target.value,
                    }))
                  }
                >
                  <option value="">Auto-detect highest sort order</option>
                  {classes.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label
                  htmlFor="set-fee-policy"
                  className="mb-1.5 block text-xs font-semibold text-deep"
                >
                  Fee clearance policy on transitions
                </label>
                <select
                  id="set-fee-policy"
                  className={selectControlClass}
                  value={settingsDraft.transitionFeePolicy}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      transitionFeePolicy: e.target.value,
                    }))
                  }
                >
                  <option value="ALLOW">Allow silently</option>
                  <option value="WARN">Warn &amp; flag arrears</option>
                  <option value="BLOCK">Block if rule requires</option>
                </select>
              </div>
              <div>
                <label
                  htmlFor="set-rollback-hrs"
                  className="mb-1.5 block text-xs font-semibold text-deep"
                >
                  Promotion rollback window (hours)
                </label>
                <input
                  id="set-rollback-hrs"
                  type="number"
                  min={1}
                  max={720}
                  className={inputControlClass}
                  value={settingsDraft.promotionRollbackWindowHours}
                  onChange={(e) =>
                    setSettingsDraft((prev) => ({
                      ...prev,
                      promotionRollbackWindowHours: Number(
                        e.target.value || 72,
                      ),
                    }))
                  }
                />
              </div>
            </div>
          </form>

          <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-bold text-deep">
                  <ClipboardCheck
                    aria-hidden="true"
                    className="size-4 text-forest"
                  />
                  Class Promotion Rules
                </h2>
                <p className="text-xs text-muted">
                  Criteria used to automatically propose PROMOTE, REPEAT, or
                  GRADUATE decisions in batch runs.
                </p>
              </div>
              <Button
                type="button"
                onClick={() => setModal({ type: "rule", initialRule: null })}
                className="h-9 gap-1.5 px-3.5 text-xs"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                Add rule
              </Button>
            </div>

            {rulesQuery.isPending ? (
              <div className="py-6">
                <LoadingState label="Loading promotion rules…" />
              </div>
            ) : !(rulesQuery.data || []).length ? (
              <p className="py-8 text-center text-xs text-muted">
                No promotion rules configured yet.
              </p>
            ) : (
              <div className="mt-4 space-y-2.5">
                {(rulesQuery.data || []).map((rule) => (
                  <div
                    key={rule.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-line/70 bg-page/40 p-4 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="text-sm font-bold text-deep">
                          {rule.className ||
                            classes.find((c) => c.id === rule.classLevelId)
                              ?.name ||
                            "Class"}
                        </h3>
                        <span
                          className={cn(
                            "rounded-full px-2 py-0.5 text-[11px] font-bold",
                            rule.isActive
                              ? "bg-emerald-100 text-emerald-800"
                              : "bg-slate-200 text-slate-700",
                          )}
                        >
                          {rule.isActive ? "Active" : "Inactive"}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted tabular-nums">
                        Min average: {rule.minAverage}% · Fee clearance{" "}
                        {rule.requireFeeClearance ? "required" : "flagged only"}{" "}
                        · Required subjects:{" "}
                        {rule.requiredSubjects?.length || 0}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        type="button"
                        onClick={() =>
                          setModal({ type: "rule", initialRule: rule })
                        }
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-page"
                      >
                        <Pencil aria-hidden="true" className="size-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteRuleTarget(rule)}
                        className="inline-flex min-h-9 items-center gap-1 rounded-xl border border-error/25 bg-surface px-3 text-xs font-semibold text-error hover:bg-error-soft/40"
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {modal?.type === "new-run" ? (
        <NewPromotionRunModal
          schoolId={schoolId}
          meta={meta}
          onClose={() => setModal(null)}
          onCreated={(run) => {
            setSelectedRunId(run?.id || "");
            selectTab("promotions");
            void invalidateAll();
          }}
        />
      ) : null}
      {modal?.type === "override-item" ? (
        <OverrideRunItemModal
          schoolId={schoolId}
          runId={modal.runId}
          item={modal.item}
          meta={meta}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "rollback-run" ? (
        <RollbackRunModal
          schoolId={schoolId}
          runId={modal.runId}
          onClose={() => setModal(null)}
          onRolledBack={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "suspend" ? (
        <SuspendStudentModal
          schoolId={schoolId}
          student={modal.student}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "reinstate" ? (
        <ReinstateStudentModal
          schoolId={schoolId}
          student={modal.student}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "withdraw" ? (
        <WithdrawStudentModal
          schoolId={schoolId}
          student={modal.student}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "expel" ? (
        <ExpelStudentModal
          schoolId={schoolId}
          student={modal.student}
          meta={meta}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "transfer-out" ? (
        <TransferOutModal
          schoolId={schoolId}
          student={modal.student}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "graduate" ? (
        <GraduateStudentModal
          schoolId={schoolId}
          student={modal.student}
          meta={meta}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "readmit" ? (
        <ReadmitStudentModal
          schoolId={schoolId}
          student={modal.student}
          meta={meta}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "reverse" ? (
        <ReverseStatusModal
          schoolId={schoolId}
          student={modal.student}
          meta={meta}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "waive-clearance" ? (
        <WaiveClearanceModal
          schoolId={schoolId}
          studentId={modal.studentId}
          studentName={modal.studentName}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "transfer-in" ? (
        <TransferInModal
          schoolId={schoolId}
          meta={meta}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "rule" ? (
        <PromotionRuleModal
          schoolId={schoolId}
          meta={meta}
          initialRule={modal.initialRule}
          onClose={() => setModal(null)}
          onSaved={() => void invalidateAll()}
        />
      ) : null}
      {modal?.type === "document-preview" ? (
        <TransitionDocumentModal
          templateType={modal.templateType}
          school={meta?.school}
          record={modal.record}
          initialBlankMode={Boolean(modal.blankMode)}
          onClose={() => setModal(null)}
        />
      ) : null}

      {deleteRuleTarget ? (
        <ConfirmationDialog
          title="Delete promotion rule?"
          description={`Remove the configured promotion rule for ${deleteRuleTarget.className || "this class"}? Future runs will fall back to default promotion behavior.`}
          confirmLabel="Delete rule"
          isDestructive
          isPending={deleteRuleMutation.isPending}
          onConfirm={() => deleteRuleMutation.mutate(deleteRuleTarget.id)}
          onCancel={() => setDeleteRuleTarget(null)}
        />
      ) : null}
    </PageContainer>
  );
}

export default TransitionsPage;
