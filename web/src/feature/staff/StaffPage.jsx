import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import {
  AlertTriangle,
  BellRing,
  BookOpen,
  Briefcase,
  Building2,
  CalendarClock,
  CheckCircle2,
  Download,
  FileCheck2,
  Pencil,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings2,
  ShieldAlert,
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
  cancelLeaveRequest,
  deleteStaffRoleAssignment,
  getPublicStaffDirectory,
  getStaffAlerts,
  getStaffMetadata,
  getStaffReports,
  getStaffSelfService,
  listDepartments,
  listLeaveBalances,
  listLeaveRequests,
  listLeaveTypes,
  listStaff,
  listStaffRoleAssignments,
  updateStaffHrSettings,
  updateStaffSelfService,
} from "../../lib/staffApi.js";
import {
  DepartmentModal,
  LeaveBalanceAdjustModal,
  LeaveRequestModal,
  LeaveReviewModal,
  LeaveTypeModal,
  RoleAssignmentModal,
  RollForwardRolesModal,
  StaffFormModal,
  StatusChangeModal,
} from "./StaffModals.jsx";
import {
  CONTRACT_TYPE_LABELS,
  EMPLOYER_TYPE_LABELS,
  LEAVE_STAGE_LABELS,
  LEAVE_STATUS_LABELS,
  STAFF_CATEGORY_LABELS,
  STAFF_ROLE_LABELS,
  STAFF_STATUS_LABELS,
  formatStaffDate,
  getLeaveStatusTone,
  getStaffStatusTone,
  inputControlClass,
  selectControlClass,
  staffQueryKeys,
} from "./staffConstants.js";

const numberFormatter = new Intl.NumberFormat("en-US");

function escapeCsvCell(value) {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

function downloadCsvFile(filename, headers, rows) {
  const lines = [
    headers.map(escapeCsvCell).join(","),
    ...rows.map((row) => row.map(escapeCsvCell).join(",")),
  ];
  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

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

function SectionTabs({ tabs, activeTab, onChange }) {
  return (
    <div
      role="tablist"
      aria-label="Staff and HR views"
      className="flex flex-wrap items-center gap-1.5 border-b border-line pb-3"
    >
      {tabs.map((tab) => {
        const active = tab.key === activeTab;
        const Icon = tab.icon;
        return (
          <button
            key={tab.key}
            type="button"
            role="tab"
            aria-selected={active}
            onClick={() => onChange(tab.key)}
            className={cn(
              "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-forest/20 focus-visible:outline-none sm:text-sm",
              active
                ? "border-forest bg-forest text-on-forest"
                : "border-line bg-surface text-deep hover:border-line-strong hover:bg-soft",
            )}
          >
            {Icon ? <Icon aria-hidden="true" className="size-4 shrink-0" /> : null}
            <span>{tab.label}</span>
            {typeof tab.count === "number" && tab.count > 0 ? (
              <span
                className={cn(
                  "text-xs tabular-nums",
                  active ? "text-on-forest/80" : "text-muted",
                )}
              >
                ({tab.count})
              </span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

function PublicStaffDirectoryView({ schoolId }) {
  const [search, setSearch] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");

  const dirQuery = useQuery({
    queryKey: staffQueryKeys.directory(schoolId),
    queryFn: ({ signal }) => getPublicStaffDirectory({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const entries = useMemo(
    () => dirQuery.data?.directory || [],
    [dirQuery.data?.directory],
  );
  const departments = useMemo(
    () =>
      Array.from(new Set(entries.map((e) => e.department).filter(Boolean))).sort(),
    [entries],
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return entries.filter((item) => {
      if (departmentFilter && item.department !== departmentFilter) return false;
      if (!q) return true;
      const hay = [
        item.fullName,
        item.jobTitle,
        item.department,
        ...(item.subjects || []),
        ...(item.roles || []),
      ]
        .filter(Boolean)
        .join(" ")
        .toLowerCase();
      return hay.includes(q);
    });
  }, [entries, search, departmentFilter]);

  if (dirQuery.isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading staff directory…" />
      </PageContainer>
    );
  }

  if (dirQuery.isError) {
    return (
      <PageContainer>
        <RetryState
          title="Staff directory unavailable"
          message={dirQuery.error?.message || "Unable to load the public staff directory."}
          onRetry={() => void dirQuery.refetch()}
        />
      </PageContainer>
    );
  }

  return (
    <PageContainer className="space-y-6">
      <header className="flex flex-col gap-3 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-forest">Faculty & School Office</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep sm:text-3xl">
            School staff directory
          </h1>
          <p className="mt-1 text-sm text-muted">
            Teaching faculty, department heads, club patrons, and campus leadership.
          </p>
        </div>
        <p className="text-xs font-medium text-muted tabular-nums">
          {filtered.length} staff member(s) listed
        </p>
      </header>

      <div className="grid gap-3 sm:grid-cols-[1fr_240px]">
        <div className="relative">
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
          />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by teacher name, subject, role, or department…"
            aria-label="Search staff directory"
            className={cn(inputControlClass, "pl-10")}
          />
        </div>
        <select
          value={departmentFilter}
          onChange={(e) => setDepartmentFilter(e.target.value)}
          aria-label="Filter by department"
          className={selectControlClass}
        >
          <option value="">All departments</option>
          {departments.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center">
          <Users aria-hidden="true" className="mx-auto size-8 text-muted" />
          <p className="mt-3 text-sm font-semibold text-deep">No matching staff found</p>
          <p className="mt-1 text-xs text-muted">
            Try clearing your search or choosing a different department.
          </p>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {filtered.map((person) => (
            <article
              key={person.id}
              className="rounded-2xl border border-line bg-surface p-5"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h2 className="truncate text-base font-semibold text-deep">
                    {person.fullName}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium text-forest">
                    {person.jobTitle || STAFF_CATEGORY_LABELS[person.category] || person.category}
                  </p>
                </div>
                <span className="shrink-0 text-xs font-medium text-muted">
                  {STAFF_CATEGORY_LABELS[person.category] || person.category}
                </span>
              </div>

              <dl className="mt-4 space-y-1.5 border-t border-line-soft pt-3 text-xs">
                <div className="flex justify-between gap-2">
                  <dt className="text-muted">Department</dt>
                  <dd className="text-right font-medium text-deep">
                    {person.department || "School-wide"}
                  </dd>
                </div>
                {person.subjects?.length > 0 ? (
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Subjects</dt>
                    <dd className="text-right font-medium text-deep">
                      {person.subjects.join(", ")}
                    </dd>
                  </div>
                ) : null}
                {person.roles?.length > 0 ? (
                  <div className="flex justify-between gap-2">
                    <dt className="text-muted">Duties</dt>
                    <dd className="text-right font-medium text-deep">
                      {person.roles.join(" · ")}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </article>
          ))}
        </div>
      )}
    </PageContainer>
  );
}

function SelfServiceView({ schoolId, meta }) {
  const queryClient = useQueryClient();
  const capabilities = meta?.actorCapabilities || {};
  const isHod = Boolean(capabilities.isHod);

  const selfQuery = useQuery({
    queryKey: staffQueryKeys.selfService(schoolId),
    queryFn: ({ signal }) => getStaffSelfService({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const deptLeaveQuery = useQuery({
    queryKey: staffQueryKeys.leaveRequests(schoolId, { hodQueue: true }),
    queryFn: ({ signal }) => listLeaveRequests({ schoolId, status: "PENDING", signal }),
    enabled: Boolean(schoolId && isHod),
  });

  const [showLeaveModal, setShowLeaveModal] = useState(false);
  const [reviewTarget, setReviewTarget] = useState(null);
  const [editingContact, setEditingContact] = useState(false);
  const [contactPhone, setContactPhone] = useState("");
  const [contactAddress, setContactAddress] = useState("");

  const profileData = selfQuery.data;
  const profile = profileData?.profile;
  const balances = profileData?.leaveBalances || [];
  const requests = profileData?.leaveRequests || [];
  const teachingLoad = profileData?.teachingLoad || { totalLessonsPerWeek: 0, allocations: [] };
  const roleAssignments = profileData?.roleAssignments || [];

  const updateContactMutation = useMutation({
    mutationFn: () =>
      updateStaffSelfService({
        schoolId,
        phone: contactPhone.trim() || null,
        address: contactAddress.trim() || null,
      }),
    onSuccess: () => {
      notifySuccess("Personal contact details updated");
      setEditingContact(false);
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.selfService(schoolId) });
    },
    onError: (err) => notifyError(err, "Unable to update contact details"),
  });

  const cancelLeaveMutation = useMutation({
    mutationFn: (requestId) => cancelLeaveRequest({ schoolId, requestId }),
    onSuccess: () => {
      notifySuccess("Leave request cancelled");
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.selfService(schoolId) });
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
    },
    onError: (err) => notifyError(err, "Unable to cancel leave request"),
  });

  if (selfQuery.isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading your staff profile…" />
      </PageContainer>
    );
  }

  if (selfQuery.isError || !profile) {
    return (
      <PageContainer>
        <RetryState
          title="Staff self-service unavailable"
          message={
            selfQuery.error?.message ||
            "Your login account does not have a linked HR staff profile yet. Contact HR administration."
          }
          onRetry={() => void selfQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const hodQueue = (deptLeaveQuery.data?.leaveRequests || []).filter(
    (r) => r.staffProfileId !== profile.id && r.approvalStage === "PENDING_HOD",
  );

  return (
    <PageContainer className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-forest">Staff Self-Service</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep sm:text-3xl">
            {profile.fullName}
          </h1>
          <p className="mt-1 text-xs text-muted sm:text-sm">
            {profile.staffNo} · {STAFF_CATEGORY_LABELS[profile.category] || profile.category}
            {profile.currentEmployment?.jobTitle ? ` · ${profile.currentEmployment.jobTitle}` : ""}
            {profile.currentEmployment?.departmentName
              ? ` · ${profile.currentEmployment.departmentName}`
              : ""}
            {" · "}
            <span className={cn("font-semibold", getStaffStatusTone(profile.status))}>
              {STAFF_STATUS_LABELS[profile.status] || profile.status}
            </span>
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to={`/staff/${profile.id}`}
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-deep transition-colors hover:bg-soft"
          >
            Full HR file
          </Link>
          <Button type="button" onClick={() => setShowLeaveModal(true)}>
            <Plus aria-hidden="true" className="mr-1.5 size-4" />
            Request leave
          </Button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        <MetricCard
          label="Annual leave balance"
          value={
            balances.find((b) => String(b.leaveTypeName).toLowerCase().includes("annual"))
              ?.remainingDays ?? 0
          }
          detail="Remaining working days this year"
        />
        <MetricCard
          label="Weekly teaching load"
          value={teachingLoad.totalLessonsPerWeek || 0}
          detail={`${teachingLoad.allocations?.length || 0} timetable allocation(s)`}
        />
        <MetricCard
          label="Assigned school roles"
          value={roleAssignments.filter((r) => r.isActive).length}
          detail="Active academic year responsibilities"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
            <h2 className="text-sm font-semibold text-deep">Contact & personal details</h2>
            {!editingContact ? (
              <button
                type="button"
                onClick={() => {
                  setContactPhone(profile.phone || "");
                  setContactAddress(profile.address || "");
                  setEditingContact(true);
                }}
                className="text-xs font-semibold text-forest hover:underline"
              >
                Update contact
              </button>
            ) : null}
          </div>

          {editingContact ? (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                updateContactMutation.mutate();
              }}
              className="mt-4 space-y-3"
            >
              <div>
                <label htmlFor="self-phone" className="mb-1 block text-xs font-semibold text-deep">
                  Phone number
                </label>
                <input
                  id="self-phone"
                  value={contactPhone}
                  onChange={(e) => setContactPhone(e.target.value)}
                  className={inputControlClass}
                />
              </div>
              <div>
                <label htmlFor="self-addr" className="mb-1 block text-xs font-semibold text-deep">
                  Physical address
                </label>
                <input
                  id="self-addr"
                  value={contactAddress}
                  onChange={(e) => setContactAddress(e.target.value)}
                  className={inputControlClass}
                />
              </div>
              <div className="flex gap-2">
                <Button type="submit" disabled={updateContactMutation.isPending}>
                  {updateContactMutation.isPending ? "Saving…" : "Save changes"}
                </Button>
                <button
                  type="button"
                  onClick={() => setEditingContact(false)}
                  className="inline-flex h-10 items-center rounded-xl border border-line px-4 text-sm font-semibold text-deep hover:bg-soft"
                >
                  Cancel
                </button>
              </div>
            </form>
          ) : (
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Work email</dt>
                <dd className="font-medium text-deep">{profile.email || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Phone</dt>
                <dd className="font-medium text-deep tabular-nums">{profile.phone || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Address</dt>
                <dd className="text-right font-medium text-deep">{profile.address || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Date joined</dt>
                <dd className="font-medium text-deep tabular-nums">
                  {formatStaffDate(profile.dateJoined)}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Projected retirement</dt>
                <dd className="font-medium text-deep tabular-nums">
                  {formatStaffDate(profile.retirementDate)}
                </dd>
              </div>
            </dl>
          )}
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
            Leave balances
          </h2>
          {balances.length === 0 ? (
            <p className="mt-4 text-xs text-muted">
              Standard leave entitlements apply based on school leave policies.
            </p>
          ) : (
            <div className="mt-3 divide-y divide-line-soft">
              {balances.map((b) => (
                <div key={b.id || b.leaveTypeId} className="flex items-center justify-between py-2.5 text-sm">
                  <div>
                    <p className="font-medium text-deep">{b.leaveTypeName}</p>
                    <p className="text-xs text-muted tabular-nums">
                      Entitled {b.entitledDays}d · Carried {b.carriedForwardDays || 0}d · Used{" "}
                      {b.usedDays || 0}d
                    </p>
                  </div>
                  <p className="text-base font-semibold text-forest tabular-nums">
                    {b.remainingDays}d left
                  </p>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      {isHod ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
            <div>
              <h2 className="text-sm font-semibold text-deep">Department leave approvals (HOD)</h2>
              <p className="text-xs text-muted">
                First-level departmental sign-off for requests in your department.
              </p>
            </div>
          </div>
          {hodQueue.length === 0 ? (
            <p className="mt-4 text-xs text-muted">No pending departmental leave requests.</p>
          ) : (
            <div className="mt-3 divide-y divide-line-soft">
              {hodQueue.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-deep">
                      {req.staffName} · {req.leaveTypeName}
                    </p>
                    <p className="text-xs text-muted tabular-nums">
                      {formatStaffDate(req.startDate)} – {formatStaffDate(req.endDate)} ({req.daysRequested}d) ·{" "}
                      {req.reason}
                    </p>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => setReviewTarget({ request: req, decision: "APPROVE" })}
                    >
                      Approve (HOD)
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setReviewTarget({ request: req, decision: "REJECT" })}
                    >
                      Decline
                    </Button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
          My leave requests
        </h2>
        {requests.length === 0 ? (
          <p className="mt-4 text-xs text-muted">You have not submitted any leave requests yet.</p>
        ) : (
          <div className="mt-3 divide-y divide-line-soft">
            {requests.map((req) => (
              <div
                key={req.id}
                className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <p className="text-sm font-semibold text-deep">
                    {req.leaveTypeName} ·{" "}
                    <span className="tabular-nums">
                      {formatStaffDate(req.startDate)} – {formatStaffDate(req.endDate)} ({req.daysRequested}d)
                    </span>
                  </p>
                  <p className="text-xs text-muted">
                    <span className={cn("font-semibold", getLeaveStatusTone(req.status))}>
                      {LEAVE_STAGE_LABELS[req.approvalStage] ||
                        LEAVE_STATUS_LABELS[req.status] ||
                        req.status}
                    </span>
                    {" · "}
                    {req.reason}
                  </p>
                </div>
                {(req.status === "PENDING" || req.status === "APPROVED") ? (
                  <button
                    type="button"
                    disabled={cancelLeaveMutation.isPending}
                    onClick={() => cancelLeaveMutation.mutate(req.id)}
                    className="self-start text-xs font-semibold text-error hover:underline sm:self-center"
                  >
                    Cancel request
                  </button>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </section>

      {showLeaveModal ? (
        <LeaveRequestModal
          schoolId={schoolId}
          fixedStaffId={profile.id}
          meta={meta}
          onClose={() => setShowLeaveModal(false)}
          onCompleted={() => {
            void queryClient.invalidateQueries({ queryKey: staffQueryKeys.selfService(schoolId) });
          }}
        />
      ) : null}

      {reviewTarget ? (
        <LeaveReviewModal
          schoolId={schoolId}
          request={reviewTarget.request}
          decision={reviewTarget.decision}
          staffOptions={meta?.staffOptions || []}
          onClose={() => setReviewTarget(null)}
          onCompleted={() => {
            void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
          }}
        />
      ) : null}
    </PageContainer>
  );
}

export function StaffPage({ view = "hub" }) {
  const user = useAuth((state) => state.user);
  const schoolId = user?.schoolId || "dev-school-1";
  const hasDevAccess = canAccessAllPagesInDevelopment(user);
  const queryClient = useQueryClient();

  const metaQuery = useQuery({
    queryKey: staffQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getStaffMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const [activeTab, setActiveTab] = useState("directory");
  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [departmentFilter, setDepartmentFilter] = useState("");
  const [employerFilter, setEmployerFilter] = useState("");
  const [includeExited, setIncludeExited] = useState(false);

  const [roleYearFilter, setRoleYearFilter] = useState("");
  const [leaveStatusFilter, setLeaveStatusFilter] = useState("");
  const [balanceYear, setBalanceYear] = useState(new Date().getFullYear());

  const [showAddStaffModal, setShowAddStaffModal] = useState(false);
  const [statusModalProfile, setStatusModalProfile] = useState(null);
  const [deptModalTarget, setDeptModalTarget] = useState(null);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [rollForwardOpen, setRollForwardOpen] = useState(false);
  const [leaveModalOpen, setLeaveModalOpen] = useState(false);
  const [leaveTypeModalTarget, setLeaveTypeModalTarget] = useState(null);
  const [leaveReviewTarget, setLeaveReviewTarget] = useState(null);
  const [balanceAdjustTarget, setBalanceAdjustTarget] = useState(null);
  const [confirmRemoveRole, setConfirmRemoveRole] = useState(null);
  const [policyDraft, setPolicyDraft] = useState(null);

  const meta = metaQuery.data || {};
  const capabilities = meta.actorCapabilities || {};
  const isPortalViewer =
    !hasDevAccess && ["STUDENT", "PARENT"].includes(String(user?.role || "").toUpperCase());
  const isHrOrLeadership =
    hasDevAccess ||
    Boolean(capabilities.canManageHr) ||
    Boolean(capabilities.isHod) ||
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER", "BURSAR"].includes(
      String(user?.role || "").toUpperCase(),
    );

  const effectiveView =
    view === "directory" || isPortalViewer
      ? "directory"
      : view === "me" || (!isHrOrLeadership && metaQuery.isSuccess)
        ? "me"
        : "hub";

  const staffListFilters = useMemo(
    () => ({
      search,
      category: categoryFilter,
      status: statusFilter,
      departmentId: departmentFilter,
      employerType: employerFilter,
      includeExited,
    }),
    [search, categoryFilter, statusFilter, departmentFilter, employerFilter, includeExited],
  );

  const staffQuery = useQuery({
    queryKey: staffQueryKeys.list(schoolId, staffListFilters),
    queryFn: ({ signal }) =>
      listStaff({ schoolId, ...staffListFilters, pageSize: 100 }, { signal }),
    enabled: Boolean(schoolId && effectiveView === "hub"),
  });

  const leaveRequestsQuery = useQuery({
    queryKey: staffQueryKeys.leaveRequests(schoolId, { status: leaveStatusFilter }),
    queryFn: ({ signal }) =>
      listLeaveRequests(
        { schoolId, status: leaveStatusFilter || undefined },
        { signal },
      ),
    enabled: Boolean(schoolId && effectiveView === "hub" && activeTab === "leave"),
  });

  const leaveBalancesQuery = useQuery({
    queryKey: staffQueryKeys.leaveBalances(schoolId, { year: balanceYear }),
    queryFn: ({ signal }) =>
      listLeaveBalances({ schoolId, year: balanceYear }, { signal }),
    enabled: Boolean(schoolId && effectiveView === "hub" && activeTab === "leave"),
  });

  const leaveTypesQuery = useQuery({
    queryKey: staffQueryKeys.leaveTypes(schoolId),
    queryFn: ({ signal }) => listLeaveTypes({ schoolId, signal }),
    enabled: Boolean(schoolId && effectiveView === "hub" && activeTab === "leave"),
  });

  const departmentsQuery = useQuery({
    queryKey: staffQueryKeys.departments(schoolId),
    queryFn: ({ signal }) => listDepartments({ schoolId, signal }),
    enabled: Boolean(schoolId && effectiveView === "hub" && activeTab === "structure"),
  });

  const rolesQuery = useQuery({
    queryKey: staffQueryKeys.roleAssignments(schoolId, { academicYearId: roleYearFilter }),
    queryFn: ({ signal }) =>
      listStaffRoleAssignments(
        { schoolId, academicYearId: roleYearFilter || undefined },
        { signal },
      ),
    enabled: Boolean(schoolId && effectiveView === "hub" && activeTab === "structure"),
  });

  const alertsQuery = useQuery({
    queryKey: staffQueryKeys.alerts(schoolId),
    queryFn: ({ signal }) => getStaffAlerts({ schoolId, signal }),
    enabled: Boolean(schoolId && effectiveView === "hub"),
  });

  const reportsQuery = useQuery({
    queryKey: staffQueryKeys.reports(schoolId),
    queryFn: ({ signal }) => getStaffReports({ schoolId, signal }),
    enabled: Boolean(schoolId && effectiveView === "hub" && activeTab === "reports"),
  });

  const cancelLeaveMutation = useMutation({
    mutationFn: (requestId) => cancelLeaveRequest({ schoolId, requestId }),
    onSuccess: () => {
      notifySuccess("Leave request cancelled");
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
    },
    onError: (err) => notifyError(err, "Unable to cancel leave request"),
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (roleRow) =>
      deleteStaffRoleAssignment({
        schoolId,
        staffId: roleRow.staffId,
        assignmentId: roleRow.id,
      }),
    onSuccess: () => {
      notifySuccess("Role assignment removed");
      setConfirmRemoveRole(null);
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
    },
    onError: (err) => notifyError(err, "Unable to remove role assignment"),
  });

  const sendDigestMutation = useMutation({
    mutationFn: () => getStaffAlerts({ schoolId, notify: true }),
    onSuccess: (res) => {
      notifySuccess(
        "HR alert digest sent",
        `${res?.alerts?.length || 0} active reminder(s) compiled`,
      );
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.alerts(schoolId) });
    },
    onError: (err) => notifyError(err, "Unable to dispatch HR alerts"),
  });

  const savePolicyMutation = useMutation({
    mutationFn: (payload) => updateStaffHrSettings({ schoolId, ...payload }),
    onSuccess: () => {
      notifySuccess("HR policy settings saved");
      setPolicyDraft(null);
      void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
    },
    onError: (err) => notifyError(err, "Unable to save HR settings"),
  });

  if (effectiveView === "directory") {
    return <PublicStaffDirectoryView schoolId={schoolId} />;
  }

  if (metaQuery.isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading staff and HR workspace…" />
      </PageContainer>
    );
  }

  if (effectiveView === "me") {
    return <SelfServiceView schoolId={schoolId} meta={meta} />;
  }

  if (metaQuery.isError) {
    return (
      <PageContainer>
        <RetryState
          title="Unable to load staff module"
          message={metaQuery.error?.message || "Failed to load HR metadata."}
          onRetry={() => void metaQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const staffList = staffQuery.data?.staff || [];
  const summary = staffQuery.data?.summary || {};
  const alertsData = alertsQuery.data || { alerts: [], summary: {} };
  const canManageHr = Boolean(capabilities.canManageHr) || hasDevAccess;
  const activeSettings = policyDraft || meta.settings || {};

  const tabs = [
    { key: "directory", label: "Directory", icon: Users, count: staffList.length },
    { key: "leave", label: "Leave management", icon: CalendarClock },
    { key: "structure", label: "Departments & roles", icon: Building2 },
    {
      key: "alerts",
      label: "Alerts & checklists",
      icon: AlertTriangle,
      count: alertsData.summary?.total || 0,
    },
    { key: "reports", label: "Reports & policy", icon: FileCheck2 },
  ];

  const invalidateAllStaff = () => {
    void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
  };

  const handleExportStaffCsv = () => {
    downloadCsvFile(
      "school-staff-directory.csv",
      [
        "Staff No",
        "Full Name",
        "Category",
        "Status",
        "Job Title",
        "Department",
        "Employer",
        "Contract",
        "Phone",
        "Email",
        "Date Joined",
      ],
      staffList.map((s) => [
        s.staffNo,
        s.fullName,
        STAFF_CATEGORY_LABELS[s.category] || s.category,
        STAFF_STATUS_LABELS[s.status] || s.status,
        s.currentEmployment?.jobTitle || "",
        s.currentEmployment?.departmentName || "",
        s.currentEmployment?.employerType || "",
        s.currentEmployment?.contractType || "",
        s.phone || "",
        s.email || "",
        s.dateJoined || "",
      ]),
    );
    notifySuccess("Staff directory CSV exported");
  };

  return (
    <PageContainer className="space-y-6">
      <header className="flex flex-col gap-4 border-b border-line pb-5 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-forest">Human Resources & Operations</p>
          <h1 className="mt-1 text-2xl font-bold tracking-tight text-deep sm:text-3xl">
            Teachers & Staff
          </h1>
          <p className="mt-1 text-sm text-muted">
            Unified staff records feeding timetable allocations, attendance, co-curricular patrons, and access control.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/staff/me"
            className="inline-flex min-h-10 items-center justify-center rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-deep transition-colors hover:bg-soft"
          >
            My profile
          </Link>
          <Button type="button" variant="outline" onClick={() => setLeaveModalOpen(true)}>
            <CalendarClock aria-hidden="true" className="mr-1.5 size-4" />
            Request leave
          </Button>
          {canManageHr ? (
            <Button type="button" onClick={() => setShowAddStaffModal(true)}>
              <UserPlus aria-hidden="true" className="mr-1.5 size-4" />
              Add staff
            </Button>
          ) : null}
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <MetricCard
          label="Active staff"
          value={summary.totalActive}
          detail="Currently in active duty"
          active={statusFilter === "ACTIVE" && !categoryFilter}
          onClick={() => {
            setActiveTab("directory");
            setCategoryFilter("");
            setStatusFilter((cur) => (cur === "ACTIVE" ? "" : "ACTIVE"));
          }}
        />
        <MetricCard
          label="Teaching staff"
          value={summary.teaching}
          detail="TSC, BOM & interns"
          active={categoryFilter === "TEACHING"}
          onClick={() => {
            setActiveTab("directory");
            setStatusFilter("");
            setCategoryFilter((cur) => (cur === "TEACHING" ? "" : "TEACHING"));
          }}
        />
        <MetricCard
          label="Admin & support"
          value={Number(summary.admin || 0) + Number(summary.support || 0)}
          detail={`${summary.admin || 0} admin · ${summary.support || 0} support`}
          active={categoryFilter === "ADMIN" || categoryFilter === "SUPPORT"}
          onClick={() => {
            setActiveTab("directory");
            setStatusFilter("");
            setCategoryFilter((cur) => (cur === "ADMIN" ? "" : "ADMIN"));
          }}
        />
        <MetricCard
          label="On leave"
          value={summary.onLeave}
          detail="Synced to daily staff attendance"
          active={statusFilter === "ON_LEAVE"}
          onClick={() => {
            setActiveTab("directory");
            setCategoryFilter("");
            setStatusFilter((cur) => (cur === "ON_LEAVE" ? "" : "ON_LEAVE"));
          }}
        />
      </div>

      <SectionTabs tabs={tabs} activeTab={activeTab} onChange={setActiveTab} />

      {activeTab === "directory" ? (
        <section className="space-y-4">
          <div className="grid gap-3 md:grid-cols-[1.5fr_repeat(4,1fr)]">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted"
              />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search name, staff no, TSC, or job title…"
                aria-label="Search staff directory"
                className={cn(inputControlClass, "pl-10")}
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => setCategoryFilter(e.target.value)}
              aria-label="Filter by category"
              className={selectControlClass}
            >
              <option value="">All categories</option>
              {Object.entries(STAFF_CATEGORY_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              aria-label="Filter by status"
              className={selectControlClass}
            >
              <option value="">All active & leave statuses</option>
              {Object.entries(STAFF_STATUS_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>

            <select
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              aria-label="Filter by department"
              className={selectControlClass}
            >
              <option value="">All departments</option>
              {(meta.departments || []).map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>

            <select
              value={employerFilter}
              onChange={(e) => setEmployerFilter(e.target.value)}
              aria-label="Filter by employer"
              className={selectControlClass}
            >
              <option value="">All employers</option>
              {Object.entries(EMPLOYER_TYPE_LABELS).map(([k, lbl]) => (
                <option key={k} value={k}>
                  {lbl}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="flex items-center gap-2 text-xs font-medium text-deep">
              <input
                type="checkbox"
                checked={includeExited}
                onChange={(e) => setIncludeExited(e.target.checked)}
                className="size-4 rounded border-line text-forest focus:ring-forest"
              />
              Include exited staff (resigned, retired, terminated, deceased)
            </label>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleExportStaffCsv}
                disabled={staffList.length === 0}
                className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-surface px-3 text-xs font-semibold text-deep transition-colors hover:bg-soft disabled:opacity-50"
              >
                <Download aria-hidden="true" className="size-3.5" />
                Export CSV
              </button>
            </div>
          </div>

          {staffQuery.isLoading ? (
            <LoadingState label="Filtering staff records…" />
          ) : staffQuery.isError ? (
            <RetryState
              title="Unable to load staff list"
              message={staffQuery.error?.message}
              onRetry={() => void staffQuery.refetch()}
            />
          ) : staffList.length === 0 ? (
            <div className="rounded-2xl border border-line bg-surface px-6 py-12 text-center">
              <Users aria-hidden="true" className="mx-auto size-8 text-muted" />
              <p className="mt-3 text-sm font-semibold text-deep">No staff records match these filters</p>
              <p className="mt-1 text-xs text-muted">
                Reset filters or add a new staff profile to begin onboarding.
              </p>
            </div>
          ) : (
            <>
              <div className="grid gap-3 md:hidden">
                {staffList.map((person) => (
                  <article
                    key={person.id}
                    className="rounded-2xl border border-line bg-surface p-4"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <Link
                          to={`/staff/${person.id}`}
                          className="block truncate text-base font-semibold text-deep hover:text-forest"
                        >
                          {person.fullName}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted tabular-nums">
                          {person.staffNo} · {STAFF_CATEGORY_LABELS[person.category] || person.category}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "shrink-0 text-xs font-semibold",
                          getStaffStatusTone(person.status),
                        )}
                      >
                        {STAFF_STATUS_LABELS[person.status] || person.status}
                      </span>
                    </div>
                    <p className="mt-2 text-xs text-deep">
                      {person.currentEmployment?.jobTitle || "Unassigned role"}
                      {person.currentEmployment?.departmentName
                        ? ` · ${person.currentEmployment.departmentName}`
                        : ""}
                    </p>
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-line-soft pt-3">
                      <span className="text-xs text-muted tabular-nums">
                        {person.phone || person.email || "No contact"}
                      </span>
                      <div className="flex items-center gap-3">
                        {canManageHr ? (
                          <button
                            type="button"
                            onClick={() => setStatusModalProfile(person)}
                            className="text-xs font-semibold text-muted hover:text-deep"
                          >
                            Status
                          </button>
                        ) : null}
                        <Link
                          to={`/staff/${person.id}`}
                          className="text-xs font-semibold text-forest hover:underline"
                        >
                          Open file
                        </Link>
                      </div>
                    </div>
                  </article>
                ))}
              </div>

              <div className="hidden overflow-x-auto rounded-2xl border border-line bg-surface md:block">
                <table className="w-full border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-line bg-page/60 text-xs font-semibold text-muted">
                      <th className="px-4 py-3">Staff member</th>
                      <th className="px-4 py-3">Role & department</th>
                      <th className="px-4 py-3">Employer & contract</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Status</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {staffList.map((person) => (
                      <tr key={person.id} className="hover:bg-page/40">
                        <td className="px-4 py-3.5">
                          <Link
                            to={`/staff/${person.id}`}
                            className="font-semibold text-deep hover:text-forest"
                          >
                            {person.fullName}
                          </Link>
                          <p className="mt-0.5 text-xs text-muted tabular-nums">
                            {person.staffNo} · {STAFF_CATEGORY_LABELS[person.category] || person.category}
                            {person.branchName ? ` · ${person.branchName}` : ""}
                          </p>
                        </td>
                        <td className="px-4 py-3.5">
                          <p className="font-medium text-deep">
                            {person.currentEmployment?.jobTitle || "—"}
                          </p>
                          <p className="mt-0.5 text-xs text-muted">
                            {person.currentEmployment?.departmentName || "Unassigned department"}
                          </p>
                        </td>
                        <td className="px-4 py-3.5 text-xs text-deep">
                          {person.currentEmployment ? (
                            <>
                              <p className="font-medium">
                                {EMPLOYER_TYPE_LABELS[person.currentEmployment.employerType] ||
                                  person.currentEmployment.employerType}{" "}
                                ·{" "}
                                {CONTRACT_TYPE_LABELS[person.currentEmployment.contractType] ||
                                  person.currentEmployment.contractType}
                              </p>
                              <p className="mt-0.5 text-muted tabular-nums">
                                {person.currentEmployment.tscNumber
                                  ? `${person.currentEmployment.tscNumber} · `
                                  : ""}
                                {person.currentEmployment.endDate
                                  ? `Ends ${formatStaffDate(person.currentEmployment.endDate)}`
                                  : `Since ${formatStaffDate(person.currentEmployment.startDate)}`}
                              </p>
                            </>
                          ) : (
                            <span className="text-muted">No active contract</span>
                          )}
                        </td>
                        <td className="px-4 py-3.5 text-xs">
                          <p className="font-medium text-deep tabular-nums">
                            {person.phone || "—"}
                          </p>
                          <p className="mt-0.5 text-muted">{person.email || "—"}</p>
                        </td>
                        <td className="px-4 py-3.5">
                          <span
                            className={cn(
                              "text-xs font-semibold",
                              getStaffStatusTone(person.status),
                            )}
                          >
                            {STAFF_STATUS_LABELS[person.status] || person.status}
                          </span>
                        </td>
                        <td className="px-4 py-3.5 text-right">
                          <div className="inline-flex items-center gap-3">
                            {canManageHr ? (
                              <button
                                type="button"
                                onClick={() => setStatusModalProfile(person)}
                                className="text-xs font-semibold text-muted hover:text-deep"
                              >
                                Status
                              </button>
                            ) : null}
                            <Link
                              to={`/staff/${person.id}`}
                              className="text-xs font-semibold text-forest hover:underline"
                            >
                              View profile
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </section>
      ) : null}

      {activeTab === "leave" ? (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={leaveStatusFilter}
                onChange={(e) => setLeaveStatusFilter(e.target.value)}
                aria-label="Filter leave requests by status"
                className={cn(selectControlClass, "w-44")}
              >
                <option value="">All statuses</option>
                {Object.entries(LEAVE_STATUS_LABELS).map(([k, lbl]) => (
                  <option key={k} value={k}>
                    {lbl}
                  </option>
                ))}
              </select>
              <select
                value={balanceYear}
                onChange={(e) => setBalanceYear(Number(e.target.value))}
                aria-label="Leave balance year"
                className={cn(selectControlClass, "w-32")}
              >
                {[new Date().getFullYear() - 1, new Date().getFullYear(), new Date().getFullYear() + 1].map(
                  (yr) => (
                    <option key={yr} value={yr}>
                      {yr}
                    </option>
                  ),
                )}
              </select>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canManageHr ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setLeaveTypeModalTarget({ create: true })}
                >
                  <Plus aria-hidden="true" className="mr-1.5 size-4" />
                  Add leave type
                </Button>
              ) : null}
              <Button type="button" onClick={() => setLeaveModalOpen(true)}>
                <Plus aria-hidden="true" className="mr-1.5 size-4" />
                Submit leave request
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
              Leave requests & approval queue
            </h2>
            {leaveRequestsQuery.isLoading ? (
              <LoadingState label="Loading leave requests…" />
            ) : (leaveRequestsQuery.data?.leaveRequests || []).length === 0 ? (
              <p className="mt-4 text-xs text-muted">No leave requests match this filter.</p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {(leaveRequestsQuery.data?.leaveRequests || []).map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-x-2 text-sm">
                        <Link
                          to={`/staff/${req.staffProfileId}`}
                          className="font-semibold text-deep hover:text-forest"
                        >
                          {req.staffName}
                        </Link>
                        <span className="text-muted">·</span>
                        <span className="font-medium text-deep">{req.leaveTypeName}</span>
                        <span className="text-muted">·</span>
                        <span className={cn("text-xs font-semibold", getLeaveStatusTone(req.status))}>
                          {LEAVE_STAGE_LABELS[req.approvalStage] ||
                            LEAVE_STATUS_LABELS[req.status] ||
                            req.status}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted tabular-nums">
                        {formatStaffDate(req.startDate)} – {formatStaffDate(req.endDate)} ({req.daysRequested}d)
                        {req.departmentName ? ` · ${req.departmentName}` : ""}
                        {req.coverStaffName ? ` · Cover: ${req.coverStaffName}` : ""}
                      </p>
                      <p className="mt-1 text-xs text-deep">{req.reason}</p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      {req.status === "PENDING" ? (
                        <>
                          <Button
                            type="button"
                            size="sm"
                            onClick={() =>
                              setLeaveReviewTarget({ request: req, decision: "APPROVE" })
                            }
                          >
                            Approve
                          </Button>
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() =>
                              setLeaveReviewTarget({ request: req, decision: "REJECT" })
                            }
                          >
                            Reject
                          </Button>
                        </>
                      ) : null}
                      {req.status === "PENDING" || req.status === "APPROVED" ? (
                        <button
                          type="button"
                          disabled={cancelLeaveMutation.isPending}
                          onClick={() => cancelLeaveMutation.mutate(req.id)}
                          className="text-xs font-semibold text-error hover:underline"
                        >
                          Cancel
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                Staff leave balances ({balanceYear})
              </h2>
              {leaveBalancesQuery.isLoading ? (
                <LoadingState label="Loading leave balances…" />
              ) : (
                <div className="mt-3 max-h-96 overflow-y-auto">
                  <table className="w-full border-collapse text-left text-xs">
                    <thead>
                      <tr className="border-b border-line text-muted">
                        <th className="py-2 pr-3 font-semibold">Staff</th>
                        <th className="py-2 pr-3 font-semibold">Type</th>
                        <th className="py-2 pr-3 font-semibold">Entitled</th>
                        <th className="py-2 pr-3 font-semibold">Used</th>
                        <th className="py-2 pr-3 font-semibold">Remaining</th>
                        {canManageHr ? <th className="py-2 text-right font-semibold">Action</th> : null}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-soft">
                      {(leaveBalancesQuery.data?.balances || []).slice(0, 40).map((bal) => (
                        <tr key={bal.id}>
                          <td className="py-2.5 pr-3 font-medium text-deep">{bal.staffName}</td>
                          <td className="py-2.5 pr-3 text-muted">{bal.leaveTypeName}</td>
                          <td className="py-2.5 pr-3 tabular-nums">
                            {bal.entitledDays}
                            {bal.carriedForwardDays ? ` (+${bal.carriedForwardDays})` : ""}
                          </td>
                          <td className="py-2.5 pr-3 tabular-nums">{bal.usedDays}</td>
                          <td className="py-2.5 pr-3 font-semibold text-forest tabular-nums">
                            {bal.remainingDays}d
                          </td>
                          {canManageHr ? (
                            <td className="py-2.5 text-right">
                              <button
                                type="button"
                                onClick={() => setBalanceAdjustTarget(bal)}
                                className="font-semibold text-forest hover:underline"
                              >
                                Adjust
                              </button>
                            </td>
                          ) : null}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>

            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                Leave types & entitlements
              </h2>
              <div className="mt-3 divide-y divide-line-soft">
                {(leaveTypesQuery.data?.leaveTypes || meta.leaveTypes || []).map((lt) => (
                  <div key={lt.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="text-sm font-medium text-deep">
                        {lt.name}{" "}
                        <span className="text-xs text-muted tabular-nums">({lt.annualDays}d/yr)</span>
                      </p>
                      <p className="text-xs text-muted">
                        {lt.isPaid ? "Paid" : "Unpaid"} ·{" "}
                        {lt.requiresApproval ? "Requires approval" : "Auto-approved"}
                        {lt.allowCarryOver ? ` · Carry-over max ${lt.maxCarryOverDays}d` : ""}
                      </p>
                    </div>
                    {canManageHr ? (
                      <button
                        type="button"
                        onClick={() => setLeaveTypeModalTarget({ leaveType: lt })}
                        aria-label={`Edit ${lt.name}`}
                        className="rounded-lg p-1.5 text-muted hover:bg-soft hover:text-deep"
                      >
                        <Pencil aria-hidden="true" className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            </div>
          </div>
        </section>
      ) : null}

      {activeTab === "structure" ? (
        <section className="space-y-6">
          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-3">
              <div>
                <h2 className="text-sm font-semibold text-deep">Academic & operational departments</h2>
                <p className="text-xs text-muted">
                  Assigning a Head of Department routes departmental leave approvals to them first.
                </p>
              </div>
              {canManageHr ? (
                <Button
                  type="button"
                  size="sm"
                  onClick={() => setDeptModalTarget({ create: true })}
                >
                  <Plus aria-hidden="true" className="mr-1.5 size-4" />
                  Add department
                </Button>
              ) : null}
            </div>

            {departmentsQuery.isLoading ? (
              <LoadingState label="Loading departments…" />
            ) : (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {(departmentsQuery.data?.departments || meta.departments || []).map((dept) => (
                  <article
                    key={dept.id}
                    className="rounded-xl border border-line-soft bg-page/50 p-4"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-semibold text-deep">
                          {dept.name}
                          {dept.code ? (
                            <span className="ml-1.5 text-xs font-normal text-muted">
                              ({dept.code})
                            </span>
                          ) : null}
                        </h3>
                        <p className="mt-1 text-xs text-muted">
                          HOD: <strong className="text-deep">{dept.headStaffName || "Unassigned"}</strong>
                        </p>
                      </div>
                      {canManageHr ? (
                        <button
                          type="button"
                          onClick={() => setDeptModalTarget({ department: dept })}
                          aria-label={`Edit ${dept.name}`}
                          className="rounded-lg p-1.5 text-muted hover:bg-surface hover:text-deep"
                        >
                          <Pencil aria-hidden="true" className="size-3.5" />
                        </button>
                      ) : null}
                    </div>
                    <p className="mt-2 text-xs text-muted tabular-nums">
                      {dept.staffCount ?? 0} active staff assigned
                    </p>
                  </article>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-3">
              <div>
                <h2 className="text-sm font-semibold text-deep">Yearly role assignments</h2>
                <p className="text-xs text-muted">
                  Class teachers, HODs, club patrons, sports coaches, and boarding masters.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <select
                  value={roleYearFilter}
                  onChange={(e) => setRoleYearFilter(e.target.value)}
                  aria-label="Filter role assignments by academic year"
                  className={cn(selectControlClass, "w-44")}
                >
                  <option value="">All academic years</option>
                  {(meta.academicYears || []).map((y) => (
                    <option key={y.id} value={y.id}>
                      {y.name}
                    </option>
                  ))}
                </select>
                {canManageHr ? (
                  <>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={() => setRollForwardOpen(true)}
                    >
                      <RefreshCw aria-hidden="true" className="mr-1.5 size-3.5" />
                      Roll forward roles
                    </Button>
                    <Button type="button" size="sm" onClick={() => setRoleModalOpen(true)}>
                      <Plus aria-hidden="true" className="mr-1.5 size-4" />
                      Assign role
                    </Button>
                  </>
                ) : null}
              </div>
            </div>

            {rolesQuery.isLoading ? (
              <LoadingState label="Loading role assignments…" />
            ) : (rolesQuery.data?.roleAssignments || []).length === 0 ? (
              <p className="mt-4 text-xs text-muted">No role assignments recorded for this year.</p>
            ) : (
              <div className="mt-3 overflow-x-auto">
                <table className="w-full border-collapse text-left text-xs">
                  <thead>
                    <tr className="border-b border-line text-muted">
                      <th className="py-2.5 pr-4 font-semibold">Staff member</th>
                      <th className="py-2.5 pr-4 font-semibold">Role</th>
                      <th className="py-2.5 pr-4 font-semibold">Scope</th>
                      <th className="py-2.5 pr-4 font-semibold">Academic year</th>
                      {canManageHr ? <th className="py-2.5 text-right font-semibold">Actions</th> : null}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {(rolesQuery.data?.roleAssignments || []).map((r) => (
                      <tr key={r.id}>
                        <td className="py-2.5 pr-4">
                          <Link
                            to={`/staff/${r.staffId}`}
                            className="font-semibold text-deep hover:text-forest"
                          >
                            {r.staffName}
                          </Link>
                        </td>
                        <td className="py-2.5 pr-4 font-medium text-deep">
                          {STAFF_ROLE_LABELS[r.role] || r.role}
                          {r.customTitle ? ` · ${r.customTitle}` : ""}
                        </td>
                        <td className="py-2.5 pr-4 text-muted">
                          {[r.className, r.streamName, r.departmentName, r.activityName]
                            .filter(Boolean)
                            .join(" · ") || "Whole school"}
                        </td>
                        <td className="py-2.5 pr-4 text-muted tabular-nums">
                          {r.academicYearName || "—"}
                        </td>
                        {canManageHr ? (
                          <td className="py-2.5 text-right">
                            <button
                              type="button"
                              onClick={() => setConfirmRemoveRole(r)}
                              className="font-semibold text-error hover:underline"
                            >
                              Remove
                            </button>
                          </td>
                        ) : null}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>
      ) : null}

      {activeTab === "alerts" ? (
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <MetricCard label="Total alerts" value={alertsData.summary?.total} />
            <MetricCard
              label="Expiring contracts"
              value={alertsData.summary?.contractsExpiring}
            />
            <MetricCard label="Probation reviews" value={alertsData.summary?.probationEnding} />
            <MetricCard
              label="Expiring certs/docs"
              value={alertsData.summary?.documentsExpiring}
            />
            <MetricCard
              label="Overdue leave"
              value={alertsData.summary?.overdueLeaveRequests}
            />
          </div>

          <div className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-3">
              <div>
                <h2 className="text-sm font-semibold text-deep">Actionable HR reminders</h2>
                <p className="text-xs text-muted">
                  Contracts, probation dates, expiring licenses/certificates, retirement milestones, and overdue leave.
                </p>
              </div>
              {canManageHr ? (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={sendDigestMutation.isPending}
                  onClick={() => sendDigestMutation.mutate()}
                >
                  <BellRing aria-hidden="true" className="mr-1.5 size-3.5" />
                  {sendDigestMutation.isPending ? "Sending…" : "Send HR digest notification"}
                </Button>
              ) : null}
            </div>

            {alertsData.alerts.length === 0 ? (
              <div className="py-8 text-center">
                <CheckCircle2 aria-hidden="true" className="mx-auto size-7 text-forest" />
                <p className="mt-2 text-sm font-semibold text-deep">All HR milestones are on track</p>
              </div>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {alertsData.alerts.map((alert) => (
                  <div
                    key={alert.id}
                    className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                  >
                    <div>
                      <p className="text-sm font-semibold text-deep">
                        <span
                          className={cn(
                            "mr-2 text-xs font-bold",
                            alert.severity === "HIGH"
                              ? "text-error"
                              : alert.severity === "MEDIUM"
                                ? "text-warning"
                                : "text-muted",
                          )}
                        >
                          {alert.severity}
                        </span>
                        {alert.title}
                      </p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {alert.staffName} ({alert.staffNo}) · Due {formatStaffDate(alert.dueDate)} ·{" "}
                        {alert.detail}
                      </p>
                    </div>
                    {alert.staffId ? (
                      <Link
                        to={`/staff/${alert.staffId}`}
                        className="text-xs font-semibold text-forest hover:underline"
                      >
                        Review staff file
                      </Link>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </div>
        </section>
      ) : null}

      {activeTab === "reports" ? (
        <section className="space-y-6">
          {reportsQuery.isLoading ? (
            <LoadingState label="Generating HR reports…" />
          ) : reportsQuery.isError ? (
            <RetryState
              title="Unable to generate HR reports"
              message={reportsQuery.error?.message}
              onRetry={() => void reportsQuery.refetch()}
            />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <p className="text-xs text-muted">
                  Live headcount, contract expiry, leave utilization, turnover, and timetable workload metrics.
                </p>
                <div className="flex flex-wrap items-center gap-2 print:hidden">
                  <Button type="button" variant="outline" size="sm" onClick={handleExportStaffCsv}>
                    <Download aria-hidden="true" className="mr-1.5 size-3.5" />
                    Export staff CSV
                  </Button>
                  <Button type="button" variant="outline" size="sm" onClick={() => window.print()}>
                    <Printer aria-hidden="true" className="mr-1.5 size-3.5" />
                    Print summary
                  </Button>
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <MetricCard
                  label="Total staff files"
                  value={reportsQuery.data?.headcount?.totalProfiles}
                  detail={`${reportsQuery.data?.headcount?.activeCount || 0} active`}
                />
                <MetricCard
                  label={`Joiners (${reportsQuery.data?.turnover?.year || ""})`}
                  value={reportsQuery.data?.turnover?.joiners}
                  detail="Hired this year"
                />
                <MetricCard
                  label={`Leavers (${reportsQuery.data?.turnover?.year || ""})`}
                  value={reportsQuery.data?.turnover?.leavers}
                  detail={`Turnover ${reportsQuery.data?.turnover?.turnoverRatePercent || 0}%`}
                />
                <MetricCard
                  label="Expiring contracts"
                  value={reportsQuery.data?.expiringContracts?.length || 0}
                  detail={`Within ${activeSettings.contractAlertDays || 60} days`}
                />
              </div>

              <div className="grid gap-6 lg:grid-cols-2">
                <div className="rounded-2xl border border-line bg-surface p-5">
                  <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                    Headcount by department & employer
                  </h2>
                  <div className="mt-4 grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-muted">Departments</p>
                      <dl className="mt-2 space-y-1.5 text-xs">
                        {(reportsQuery.data?.headcount?.byDepartment || []).map((row) => (
                          <div key={row.department} className="flex justify-between">
                            <dt className="text-deep">{row.department}</dt>
                            <dd className="font-semibold text-deep tabular-nums">{row.count}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-muted">Employer type</p>
                      <dl className="mt-2 space-y-1.5 text-xs">
                        {(reportsQuery.data?.headcount?.byEmployer || []).map((row) => (
                          <div key={row.employerType} className="flex justify-between">
                            <dt className="text-deep">
                              {EMPLOYER_TYPE_LABELS[row.employerType] || row.employerType}
                            </dt>
                            <dd className="font-semibold text-deep tabular-nums">{row.count}</dd>
                          </div>
                        ))}
                      </dl>
                    </div>
                  </div>
                </div>

                <div className="rounded-2xl border border-line bg-surface p-5">
                  <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                    Leave utilization (approved days)
                  </h2>
                  {(reportsQuery.data?.leaveUtilization || []).length === 0 ? (
                    <p className="mt-4 text-xs text-muted">No approved leave taken yet this year.</p>
                  ) : (
                    <div className="mt-3 divide-y divide-line-soft text-xs">
                      {(reportsQuery.data?.leaveUtilization || []).map((row) => (
                        <div key={row.leaveType} className="flex items-center justify-between py-2">
                          <span className="font-medium text-deep">{row.leaveType}</span>
                          <span className="text-muted tabular-nums">
                            {row.requestsCount} request(s) ·{" "}
                            <strong className="text-deep">{row.daysTaken} days</strong>
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              <div className="rounded-2xl border border-line bg-surface p-5">
                <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                  Teaching workload & responsibilities
                </h2>
                {(reportsQuery.data?.teachingLoads || []).length === 0 ? (
                  <p className="mt-4 text-xs text-muted">No timetable teaching allocations linked yet.</p>
                ) : (
                  <div className="mt-3 overflow-x-auto">
                    <table className="w-full border-collapse text-left text-xs">
                      <thead>
                        <tr className="border-b border-line text-muted">
                          <th className="py-2 pr-4 font-semibold">Teacher / Staff</th>
                          <th className="py-2 pr-4 font-semibold">Lessons / week</th>
                          <th className="py-2 pr-4 font-semibold">Subjects</th>
                          <th className="py-2 pr-4 font-semibold">Classes</th>
                          <th className="py-2 font-semibold">School roles</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-soft">
                        {(reportsQuery.data?.teachingLoads || []).map((row) => (
                          <tr key={row.staffId}>
                            <td className="py-2.5 pr-4">
                              <Link
                                to={`/staff/${row.staffId}`}
                                className="font-semibold text-deep hover:text-forest"
                              >
                                {row.staffName}
                              </Link>
                            </td>
                            <td className="py-2.5 pr-4 font-semibold text-deep tabular-nums">
                              {row.totalLessonsPerWeek}
                            </td>
                            <td className="py-2.5 pr-4 text-muted">
                              {row.subjects?.join(", ") || "—"}
                            </td>
                            <td className="py-2.5 pr-4 text-muted">
                              {row.classes?.join(", ") || "—"}
                            </td>
                            <td className="py-2.5 text-muted">
                              {(row.roles || [])
                                .map((r) => STAFF_ROLE_LABELS[r] || r)
                                .join(" · ") || "—"}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {canManageHr ? (
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    savePolicyMutation.mutate(activeSettings);
                  }}
                  className="rounded-2xl border border-line bg-surface p-5 print:hidden"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft pb-3">
                    <div className="flex items-center gap-2">
                      <Settings2 aria-hidden="true" className="size-4 text-forest" />
                      <h2 className="text-sm font-semibold text-deep">HR policy & alert settings</h2>
                    </div>
                    <Button type="submit" size="sm" disabled={savePolicyMutation.isPending}>
                      {savePolicyMutation.isPending ? "Saving…" : "Save HR policy"}
                    </Button>
                  </div>

                  <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                    <div>
                      <label htmlFor="hr-ret" className="mb-1 block text-xs font-semibold text-deep">
                        Retirement age (years)
                      </label>
                      <input
                        id="hr-ret"
                        type="number"
                        min="45"
                        max="80"
                        value={activeSettings.retirementAge ?? 60}
                        onChange={(e) =>
                          setPolicyDraft({
                            ...activeSettings,
                            retirementAge: Number(e.target.value),
                          })
                        }
                        className={inputControlClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="hr-con" className="mb-1 block text-xs font-semibold text-deep">
                        Contract expiry alert (days)
                      </label>
                      <input
                        id="hr-con"
                        type="number"
                        min="7"
                        max="180"
                        value={activeSettings.contractAlertDays ?? 60}
                        onChange={(e) =>
                          setPolicyDraft({
                            ...activeSettings,
                            contractAlertDays: Number(e.target.value),
                          })
                        }
                        className={inputControlClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="hr-doc" className="mb-1 block text-xs font-semibold text-deep">
                        Document/cert alert (days)
                      </label>
                      <input
                        id="hr-doc"
                        type="number"
                        min="7"
                        max="180"
                        value={activeSettings.documentAlertDays ?? 60}
                        onChange={(e) =>
                          setPolicyDraft({
                            ...activeSettings,
                            documentAlertDays: Number(e.target.value),
                          })
                        }
                        className={inputControlClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="hr-lvh" className="mb-1 block text-xs font-semibold text-deep">
                        Overdue leave alert (hours)
                      </label>
                      <input
                        id="hr-lvh"
                        type="number"
                        min="12"
                        max="240"
                        value={activeSettings.overdueLeaveHours ?? 72}
                        onChange={(e) =>
                          setPolicyDraft({
                            ...activeSettings,
                            overdueLeaveHours: Number(e.target.value),
                          })
                        }
                        className={inputControlClass}
                      />
                    </div>
                  </div>

                  <div className="mt-4 flex flex-wrap gap-6">
                    <label className="flex items-center gap-2 text-xs font-semibold text-deep">
                      <input
                        type="checkbox"
                        checked={Boolean(activeSettings.twoLevelLeaveApproval)}
                        onChange={(e) =>
                          setPolicyDraft({
                            ...activeSettings,
                            twoLevelLeaveApproval: e.target.checked,
                          })
                        }
                        className="size-4 rounded border-line text-forest"
                      />
                      Require two-level leave approval (HOD then HR/Principal)
                    </label>
                    <label className="flex items-center gap-2 text-xs font-semibold text-deep">
                      <input
                        type="checkbox"
                        checked={Boolean(activeSettings.publicDirectoryEnabled)}
                        onChange={(e) =>
                          setPolicyDraft({
                            ...activeSettings,
                            publicDirectoryEnabled: e.target.checked,
                          })
                        }
                        className="size-4 rounded border-line text-forest"
                      />
                      Enable public staff directory for parents & students
                    </label>
                  </div>
                </form>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {showAddStaffModal ? (
        <StaffFormModal
          schoolId={schoolId}
          meta={meta}
          onClose={() => setShowAddStaffModal(false)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {statusModalProfile ? (
        <StatusChangeModal
          schoolId={schoolId}
          profile={statusModalProfile}
          exitChecklistItems={meta.exitChecklistItems || []}
          onClose={() => setStatusModalProfile(null)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {deptModalTarget ? (
        <DepartmentModal
          schoolId={schoolId}
          initialDepartment={deptModalTarget.department || null}
          staffOptions={meta.staffOptions || []}
          onClose={() => setDeptModalTarget(null)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {roleModalOpen ? (
        <RoleAssignmentModal
          schoolId={schoolId}
          meta={meta}
          onClose={() => setRoleModalOpen(false)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {rollForwardOpen ? (
        <RollForwardRolesModal
          schoolId={schoolId}
          academicYears={meta.academicYears || []}
          onClose={() => setRollForwardOpen(false)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {leaveModalOpen ? (
        <LeaveRequestModal
          schoolId={schoolId}
          canSelectStaff={canManageHr}
          fixedStaffId={capabilities.myStaffId || ""}
          meta={meta}
          onClose={() => setLeaveModalOpen(false)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {leaveTypeModalTarget ? (
        <LeaveTypeModal
          schoolId={schoolId}
          initialLeaveType={leaveTypeModalTarget.leaveType || null}
          onClose={() => setLeaveTypeModalTarget(null)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {leaveReviewTarget ? (
        <LeaveReviewModal
          schoolId={schoolId}
          request={leaveReviewTarget.request}
          decision={leaveReviewTarget.decision}
          staffOptions={meta.staffOptions || []}
          onClose={() => setLeaveReviewTarget(null)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {balanceAdjustTarget ? (
        <LeaveBalanceAdjustModal
          schoolId={schoolId}
          balance={balanceAdjustTarget}
          onClose={() => setBalanceAdjustTarget(null)}
          onCompleted={invalidateAllStaff}
        />
      ) : null}

      {confirmRemoveRole ? (
        <ConfirmationDialog
          title="Remove role assignment?"
          message={`Remove ${STAFF_ROLE_LABELS[confirmRemoveRole.role] || confirmRemoveRole.role} from ${confirmRemoveRole.staffName}?`}
          confirmLabel="Remove assignment"
          variant="danger"
          onCancel={() => setConfirmRemoveRole(null)}
          onConfirm={() => deleteRoleMutation.mutate(confirmRemoveRole)}
        />
      ) : null}
    </PageContainer>
  );
}
