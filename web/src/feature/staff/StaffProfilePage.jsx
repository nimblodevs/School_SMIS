import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Link, useParams } from "react-router-dom";
import {
  ArrowLeft,
  BookOpen,
  Briefcase,
  CheckSquare,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  GraduationCap,
  KeyRound,
  Pencil,
  PhoneCall,
  Plus,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { cn } from "../../lib/cn.js";
import { canAccessAllPagesInDevelopment } from "../../lib/developmentPageAccess.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";
import {
  approveStaffStatusChange,
  approveStaffStatutory,
  deleteStaffDocument,
  deleteStaffEmergencyContact,
  deleteStaffQualification,
  deleteStaffRoleAssignment,
  deleteStaffSpecialization,
  getStaffMetadata,
  getStaffProfile,
  getStaffStatutory,
  updateStaffChecklist,
} from "../../lib/staffApi.js";
import {
  AccountAccessModal,
  DocumentModal,
  EmergencyContactModal,
  EmploymentModal,
  QualificationModal,
  RoleAssignmentModal,
  SpecializationModal,
  StaffFormModal,
  StatusChangeModal,
  StatutoryModal,
} from "./StaffModals.jsx";
import {
  CONTRACT_TYPE_LABELS,
  DOCUMENT_TYPE_LABELS,
  EMPLOYER_TYPE_LABELS,
  QUALIFICATION_TYPE_LABELS,
  STAFF_CATEGORY_LABELS,
  STAFF_ROLE_LABELS,
  STAFF_STATUS_LABELS,
  formatStaffDate,
  getStaffStatusTone,
  staffQueryKeys,
} from "./staffConstants.js";

function isSafeDocumentUrl(url) {
  if (!url || typeof url !== "string") return false;
  const trimmed = url.trim();
  if (trimmed.startsWith("/uploads/") || trimmed.startsWith("/api/")) return true;
  if (/^data:(application\/pdf|image\/png|image\/jpeg|image\/webp);base64,[A-Za-z0-9+/=]+$/i.test(trimmed)) {
    return true;
  }
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

export function StaffProfilePage() {
  const { staffId } = useParams();
  const user = useAuth((state) => state.user);
  const schoolId = user?.schoolId || "dev-school-1";
  const hasDevAccess = canAccessAllPagesInDevelopment(user);
  const queryClient = useQueryClient();

  const [activeTab, setActiveTab] = useState("overview");
  const [revealStatutory, setRevealStatutory] = useState(false);

  const [editProfileOpen, setEditProfileOpen] = useState(false);
  const [statusModalOpen, setStatusModalOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [employmentModalTarget, setEmploymentModalTarget] = useState(null);
  const [qualModalOpen, setQualModalOpen] = useState(false);
  const [specModalOpen, setSpecModalOpen] = useState(false);
  const [roleModalOpen, setRoleModalOpen] = useState(false);
  const [docModalOpen, setDocModalOpen] = useState(false);
  const [contactModalOpen, setContactModalOpen] = useState(false);
  const [statutoryModalOpen, setStatutoryModalOpen] = useState(false);

  const metaQuery = useQuery({
    queryKey: staffQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getStaffMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const profileQuery = useQuery({
    queryKey: staffQueryKeys.detail(schoolId, staffId),
    queryFn: ({ signal }) => getStaffProfile({ schoolId, staffId, signal }),
    enabled: Boolean(schoolId && staffId),
  });

  const meta = metaQuery.data || {};
  const capabilities = meta.actorCapabilities || {};
  const canManageHr = Boolean(capabilities.canManageHr) || hasDevAccess;
  const canViewStatutory = Boolean(capabilities.canViewStatutory) || hasDevAccess;
  const canEditStatutory = Boolean(capabilities.canEditStatutory) || hasDevAccess;

  const statutoryQuery = useQuery({
    queryKey: staffQueryKeys.statutory(schoolId, staffId, revealStatutory),
    queryFn: ({ signal }) =>
      getStaffStatutory({ schoolId, staffId, reveal: revealStatutory, signal }),
    enabled: Boolean(schoolId && staffId && activeTab === "statutory" && canViewStatutory),
  });

  const invalidateStaff = () => {
    void queryClient.invalidateQueries({ queryKey: staffQueryKeys.detail(schoolId, staffId) });
    void queryClient.invalidateQueries({ queryKey: staffQueryKeys.statutory(schoolId, staffId, false) });
    void queryClient.invalidateQueries({ queryKey: staffQueryKeys.statutory(schoolId, staffId, true) });
    void queryClient.invalidateQueries({ queryKey: staffQueryKeys.all });
  };

  const checklistMutation = useMutation({
    mutationFn: ({ checklistType, items }) =>
      updateStaffChecklist({ schoolId, staffId, checklistType, items }),
    onSuccess: () => {
      notifySuccess("Checklist updated");
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to update checklist"),
  });

  const deleteQualMutation = useMutation({
    mutationFn: (qualId) => deleteStaffQualification({ schoolId, staffId, qualId }),
    onSuccess: () => {
      notifySuccess("Qualification removed");
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to remove qualification"),
  });

  const deleteSpecMutation = useMutation({
    mutationFn: (specId) => deleteStaffSpecialization({ schoolId, staffId, specId }),
    onSuccess: () => {
      notifySuccess("Subject specialization removed");
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to remove specialization"),
  });

  const deleteRoleMutation = useMutation({
    mutationFn: (assignmentId) =>
      deleteStaffRoleAssignment({ schoolId, staffId, assignmentId }),
    onSuccess: () => {
      notifySuccess("Role assignment removed");
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to remove role assignment"),
  });

  const deleteDocMutation = useMutation({
    mutationFn: (docId) => deleteStaffDocument({ schoolId, staffId, docId }),
    onSuccess: () => {
      notifySuccess("Document removed");
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to remove document"),
  });

  const deleteContactMutation = useMutation({
    mutationFn: (contactId) => deleteStaffEmergencyContact({ schoolId, staffId, contactId }),
    onSuccess: () => {
      notifySuccess("Emergency contact removed");
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to remove emergency contact"),
  });

  const approveBankMutation = useMutation({
    mutationFn: (decision) => approveStaffStatutory({ schoolId, staffId, decision }),
    onSuccess: (_res, decision) => {
      notifySuccess(
        decision === "APPROVE" ? "Bank account change approved" : "Pending bank change rejected",
      );
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to process bank change approval"),
  });

  const approveStatusMutation = useMutation({
    mutationFn: ({ changeId, decision }) =>
      approveStaffStatusChange({ schoolId, staffId, changeId, decision }),
    onSuccess: (_res, { decision }) => {
      notifySuccess(
        decision === "APPROVE"
          ? "Termination approved and access revoked"
          : "Pending termination rejected",
      );
      invalidateStaff();
    },
    onError: (err) => notifyError(err, "Unable to process status approval"),
  });

  if (profileQuery.isLoading || metaQuery.isLoading) {
    return (
      <PageContainer>
        <LoadingState label="Loading staff profile…" />
      </PageContainer>
    );
  }

  if (profileQuery.isError || !profileQuery.data?.profile) {
    return (
      <PageContainer>
        <RetryState
          title="Unable to load staff profile"
          message={profileQuery.error?.message || "Staff record could not be retrieved."}
          onRetry={() => void profileQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const data = profileQuery.data;
  const profile = data.profile;
  const employments = data.employments || [];
  const qualifications = data.qualifications || [];
  const specializations = data.specializations || [];
  const roleAssignments = data.roleAssignments || [];
  const documents = data.documents || [];
  const emergencyContacts = data.emergencyContacts || [];
  const statusChanges = data.statusChanges || [];
  const teachingLoad = data.teachingLoad || { totalLessonsPerWeek: 0, allocations: [] };
  const account = data.account || null;
  const statutory = statutoryQuery.data?.statutory || data.statutory || {};

  const tabs = [
    { key: "overview", label: "Overview & checklists", icon: CheckSquare },
    { key: "employment", label: "Employment", icon: Briefcase },
    { key: "qualifications", label: "Qualifications & subjects", icon: GraduationCap },
    { key: "roles", label: "Roles & teaching load", icon: BookOpen },
    { key: "documents", label: "Documents & contacts", icon: FileText },
    { key: "statutory", label: "Statutory & bank", icon: KeyRound },
    { key: "history", label: "Status history", icon: ShieldAlert },
  ];

  return (
    <PageContainer className="space-y-6">
      <header className="space-y-4 border-b border-line pb-5">
        <Link
          to="/staff"
          className="inline-flex items-center gap-1.5 text-xs font-semibold text-forest hover:underline"
        >
          <ArrowLeft aria-hidden="true" className="size-3.5" />
          Back to Teachers & Staff
        </Link>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-deep sm:text-3xl">
              {profile.fullName}
            </h1>
            <p className="mt-1 text-xs text-muted sm:text-sm">
              {profile.staffNo} · {STAFF_CATEGORY_LABELS[profile.category] || profile.category}
              {profile.branchName ? ` · ${profile.branchName}` : ""}
              {profile.currentEmployment?.jobTitle ? ` · ${profile.currentEmployment.jobTitle}` : ""}
              {" · "}
              <span className={cn("font-semibold", getStaffStatusTone(profile.status))}>
                {STAFF_STATUS_LABELS[profile.status] || profile.status}
              </span>
            </p>
          </div>

          {canManageHr ? (
            <div className="flex flex-wrap items-center gap-2">
              <Button type="button" variant="outline" onClick={() => setAccountModalOpen(true)}>
                <KeyRound aria-hidden="true" className="mr-1.5 size-4" />
                {account ? "Account & access" : "Create login"}
              </Button>
              <Button type="button" variant="outline" onClick={() => setStatusModalOpen(true)}>
                <ShieldAlert aria-hidden="true" className="mr-1.5 size-4" />
                Change status
              </Button>
              <Button type="button" onClick={() => setEditProfileOpen(true)}>
                <Pencil aria-hidden="true" className="mr-1.5 size-4" />
                Edit profile
              </Button>
            </div>
          ) : null}
        </div>
      </header>

      <div
        role="tablist"
        aria-label="Staff profile sections"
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
              onClick={() => setActiveTab(tab.key)}
              className={cn(
                "inline-flex min-h-10 items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold transition-colors sm:text-sm",
                active
                  ? "border-forest bg-forest text-on-forest"
                  : "border-line bg-surface text-deep hover:border-line-strong hover:bg-soft",
              )}
            >
              <Icon aria-hidden="true" className="size-4 shrink-0" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {activeTab === "overview" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
              Personal & identity details
            </h2>
            <dl className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Full name</dt>
                <dd className="font-medium text-deep">{profile.fullName}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">National ID</dt>
                <dd className="font-medium text-deep tabular-nums">
                  {profile.nationalId || profile.nationalIdMasked || "—"}
                </dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Phone</dt>
                <dd className="font-medium text-deep tabular-nums">{profile.phone || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Email</dt>
                <dd className="font-medium text-deep">{profile.email || "—"}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Date of birth</dt>
                <dd className="font-medium text-deep tabular-nums">
                  {formatStaffDate(profile.dateOfBirth)}
                </dd>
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
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Login account</dt>
                <dd className="font-medium text-deep">
                  {account
                    ? `${account.role} · ${account.isActive ? "Active" : "Disabled"}`
                    : "Not provisioned"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="space-y-6">
            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                Onboarding checklist
              </h2>
              <div className="mt-3 space-y-2.5">
                {(meta.onboardingChecklistItems || []).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 text-sm text-deep"
                  >
                    <input
                      type="checkbox"
                      disabled={!canManageHr || checklistMutation.isPending}
                      checked={Boolean(profile.onboardingChecklist?.[item.key])}
                      onChange={(e) =>
                        checklistMutation.mutate({
                          checklistType: "ONBOARDING",
                          items: {
                            ...(profile.onboardingChecklist || {}),
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="size-4 rounded border-line text-forest focus:ring-forest"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-line bg-surface p-5">
              <h2 className="border-b border-line-soft pb-3 text-sm font-semibold text-deep">
                Offboarding / exit clearance checklist
              </h2>
              <div className="mt-3 space-y-2.5">
                {(meta.exitChecklistItems || []).map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center gap-2.5 text-sm text-deep"
                  >
                    <input
                      type="checkbox"
                      disabled={!canManageHr || checklistMutation.isPending}
                      checked={Boolean(profile.exitChecklist?.[item.key])}
                      onChange={(e) =>
                        checklistMutation.mutate({
                          checklistType: "EXIT",
                          items: {
                            ...(profile.exitChecklist || {}),
                            [item.key]: e.target.checked,
                          },
                        })
                      }
                      className="size-4 rounded border-line text-forest focus:ring-forest"
                    />
                    <span>{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          </section>
        </div>
      ) : null}

      {activeTab === "employment" ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-soft pb-3">
            <div>
              <h2 className="text-sm font-semibold text-deep">Employment contracts & history</h2>
              <p className="text-xs text-muted">
                Preserves historical appointments, promotions, probation dates, and TSC details.
              </p>
            </div>
            {canManageHr ? (
              <Button
                type="button"
                size="sm"
                onClick={() => setEmploymentModalTarget({ create: true })}
              >
                <Plus aria-hidden="true" className="mr-1.5 size-4" />
                Add contract
              </Button>
            ) : null}
          </div>

          {employments.length === 0 ? (
            <p className="mt-4 text-xs text-muted">No employment records recorded yet.</p>
          ) : (
            <div className="mt-3 divide-y divide-line-soft">
              {employments.map((emp) => (
                <div
                  key={emp.id}
                  className="flex flex-col gap-2 py-3.5 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-deep">
                      {emp.jobTitle}{" "}
                      <span
                        className={cn(
                          "ml-1.5 text-xs font-semibold",
                          emp.isCurrent ? "text-forest" : "text-muted",
                        )}
                      >
                        {emp.isCurrent ? "· Current" : "· Historical"}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      {EMPLOYER_TYPE_LABELS[emp.employerType] || emp.employerType} ·{" "}
                      {CONTRACT_TYPE_LABELS[emp.contractType] || emp.contractType}
                      {emp.departmentName ? ` · ${emp.departmentName}` : ""}
                      {emp.tscNumber ? ` · TSC ${emp.tscNumber}` : ""}
                    </p>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      {formatStaffDate(emp.startDate)} –{" "}
                      {emp.endDate ? formatStaffDate(emp.endDate) : "Open-ended"}
                      {emp.probationEndDate
                        ? ` · Probation ends ${formatStaffDate(emp.probationEndDate)}`
                        : ""}
                    </p>
                  </div>
                  {canManageHr ? (
                    <button
                      type="button"
                      onClick={() => setEmploymentModalTarget({ employment: emp })}
                      className="self-start text-xs font-semibold text-forest hover:underline sm:self-center"
                    >
                      Edit contract
                    </button>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "qualifications" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
              <h2 className="text-sm font-semibold text-deep">Qualifications & certifications</h2>
              {canManageHr ? (
                <Button type="button" size="sm" onClick={() => setQualModalOpen(true)}>
                  <Plus aria-hidden="true" className="mr-1.5 size-4" />
                  Add credential
                </Button>
              ) : null}
            </div>
            {qualifications.length === 0 ? (
              <p className="mt-4 text-xs text-muted">No qualifications recorded.</p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {qualifications.map((q) => (
                  <div key={q.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-deep">{q.title}</p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {QUALIFICATION_TYPE_LABELS[q.type] || q.type} · {q.institution} ·{" "}
                        {q.yearAwarded}
                        {q.registrationNo ? ` · Reg ${q.registrationNo}` : ""}
                        {q.expiresAt ? ` · Expires ${formatStaffDate(q.expiresAt)}` : ""}
                      </p>
                    </div>
                    {canManageHr ? (
                      <button
                        type="button"
                        onClick={() => deleteQualMutation.mutate(q.id)}
                        aria-label={`Remove ${q.title}`}
                        className="p-1 text-error hover:opacity-80"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
              <h2 className="text-sm font-semibold text-deep">Subject specializations</h2>
              {canManageHr ? (
                <Button type="button" size="sm" onClick={() => setSpecModalOpen(true)}>
                  <Plus aria-hidden="true" className="mr-1.5 size-4" />
                  Add subject
                </Button>
              ) : null}
            </div>
            {specializations.length === 0 ? (
              <p className="mt-4 text-xs text-muted">No teaching subject specializations linked.</p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {specializations.map((sp) => (
                  <div key={sp.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-deep">
                        {sp.subjectName}
                        {sp.isPrimary ? " · Primary specialist" : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted">{sp.level}</p>
                    </div>
                    {canManageHr ? (
                      <button
                        type="button"
                        onClick={() => deleteSpecMutation.mutate(sp.id)}
                        aria-label={`Remove ${sp.subjectName}`}
                        className="p-1 text-error hover:opacity-80"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === "roles" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
              <h2 className="text-sm font-semibold text-deep">School role assignments</h2>
              {canManageHr ? (
                <Button type="button" size="sm" onClick={() => setRoleModalOpen(true)}>
                  <Plus aria-hidden="true" className="mr-1.5 size-4" />
                  Assign role
                </Button>
              ) : null}
            </div>
            {roleAssignments.length === 0 ? (
              <p className="mt-4 text-xs text-muted">No school duties assigned.</p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {roleAssignments.map((r) => (
                  <div key={r.id} className="flex items-center justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-deep">
                        {STAFF_ROLE_LABELS[r.role] || r.role}
                        {r.customTitle ? ` · ${r.customTitle}` : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {r.academicYearName || "Academic year"} ·{" "}
                        {[r.className, r.streamName, r.departmentName, r.activityName]
                          .filter(Boolean)
                          .join(" · ") || "School-wide"}
                      </p>
                    </div>
                    {canManageHr ? (
                      <button
                        type="button"
                        onClick={() => deleteRoleMutation.mutate(r.id)}
                        aria-label={`Remove ${r.role}`}
                        className="p-1 text-error hover:opacity-80"
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                      </button>
                    ) : null}
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
              <h2 className="text-sm font-semibold text-deep">Timetable teaching load</h2>
              <span className="text-xs font-semibold text-forest tabular-nums">
                {teachingLoad.totalLessonsPerWeek || 0} lessons / week
              </span>
            </div>
            {(teachingLoad.allocations || []).length === 0 ? (
              <p className="mt-4 text-xs text-muted">
                No timetable subject allocations currently assigned.
              </p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {teachingLoad.allocations.map((a) => (
                  <div key={a.id} className="flex items-center justify-between py-2.5 text-sm">
                    <div>
                      <p className="font-medium text-deep">{a.subjectName}</p>
                      <p className="text-xs text-muted">
                        {[a.className, a.streamName].filter(Boolean).join(" · ")}
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-deep tabular-nums">
                      {a.lessonsPerWeek} lessons/wk
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === "documents" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
              <h2 className="text-sm font-semibold text-deep">HR documents & certificates</h2>
              {canManageHr ? (
                <Button type="button" size="sm" onClick={() => setDocModalOpen(true)}>
                  <Plus aria-hidden="true" className="mr-1.5 size-4" />
                  Add document
                </Button>
              ) : null}
            </div>
            {documents.length === 0 ? (
              <p className="mt-4 text-xs text-muted">No documents uploaded to HR file.</p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {documents.map((doc) => {
                  const safeUrl = isSafeDocumentUrl(doc.fileUrl);
                  return (
                    <div key={doc.id} className="flex items-start justify-between gap-3 py-3">
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-deep">{doc.title}</p>
                        <p className="mt-0.5 text-xs text-muted tabular-nums">
                          {DOCUMENT_TYPE_LABELS[doc.type] || doc.type}
                          {doc.expiresAt ? ` · Expires ${formatStaffDate(doc.expiresAt)}` : ""}
                        </p>
                        {safeUrl ? (
                          <a
                            href={doc.fileUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs font-semibold text-forest hover:underline"
                          >
                            Open file
                            <ExternalLink aria-hidden="true" className="size-3" />
                          </a>
                        ) : null}
                      </div>
                      {canManageHr ? (
                        <button
                          type="button"
                          onClick={() => deleteDocMutation.mutate(doc.id)}
                          aria-label={`Remove ${doc.title}`}
                          className="p-1 text-error hover:opacity-80"
                        >
                          <Trash2 aria-hidden="true" className="size-4" />
                        </button>
                      ) : null}
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          <section className="rounded-2xl border border-line bg-surface p-5">
            <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
              <h2 className="text-sm font-semibold text-deep">Emergency contacts</h2>
              <Button type="button" size="sm" onClick={() => setContactModalOpen(true)}>
                <Plus aria-hidden="true" className="mr-1.5 size-4" />
                Add contact
              </Button>
            </div>
            {emergencyContacts.length === 0 ? (
              <p className="mt-4 text-xs text-muted">No emergency contacts recorded.</p>
            ) : (
              <div className="mt-3 divide-y divide-line-soft">
                {emergencyContacts.map((ec) => (
                  <div key={ec.id} className="flex items-start justify-between gap-3 py-3">
                    <div>
                      <p className="text-sm font-semibold text-deep">
                        {ec.name}
                        {ec.isPrimary ? " · Primary" : ""}
                      </p>
                      <p className="mt-0.5 text-xs text-muted tabular-nums">
                        {ec.relationship} · {ec.phone}
                        {ec.altPhone ? ` / ${ec.altPhone}` : ""}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => deleteContactMutation.mutate(ec.id)}
                      aria-label={`Remove ${ec.name}`}
                      className="p-1 text-error hover:opacity-80"
                    >
                      <Trash2 aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>
      ) : null}

      {activeTab === "statutory" ? (
        <section className="space-y-5 rounded-2xl border border-line bg-surface p-5">
          {!canViewStatutory ? (
            <div className="py-6 text-center">
              <KeyRound aria-hidden="true" className="mx-auto size-7 text-muted" />
              <p className="mt-2 text-sm font-semibold text-deep">
                Restricted statutory & payroll vault
              </p>
              <p className="mt-1 text-xs text-muted">
                Access to KRA PIN, NSSF, SHA, and bank details requires Admin, Manager, Bursar, or explicit HR statutory permission.
              </p>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-3">
                <div>
                  <h2 className="text-sm font-semibold text-deep">
                    Statutory numbers & salary bank account
                  </h2>
                  <p className="text-xs text-muted">
                    Masked by default. Every reveal and modification is logged in the security audit trail.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setRevealStatutory((r) => !r)}
                  >
                    {revealStatutory ? (
                      <>
                        <EyeOff aria-hidden="true" className="mr-1.5 size-4" />
                        Hide numbers
                      </>
                    ) : (
                      <>
                        <Eye aria-hidden="true" className="mr-1.5 size-4" />
                        Reveal numbers
                      </>
                    )}
                  </Button>
                  {canEditStatutory ? (
                    <Button type="button" size="sm" onClick={() => setStatutoryModalOpen(true)}>
                      <Pencil aria-hidden="true" className="mr-1.5 size-4" />
                      Update statutory / bank
                    </Button>
                  ) : null}
                </div>
              </div>

              <dl className="grid gap-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
                <div>
                  <dt className="text-xs font-medium text-muted">KRA PIN</dt>
                  <dd className="mt-1 font-semibold text-deep tabular-nums">
                    {(revealStatutory && statutory.kraPin) || statutory.kraPinMasked || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">NSSF number</dt>
                  <dd className="mt-1 font-semibold text-deep tabular-nums">
                    {(revealStatutory && statutory.nssfNo) || statutory.nssfNoMasked || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">SHA / SHIF number</dt>
                  <dd className="mt-1 font-semibold text-deep tabular-nums">
                    {(revealStatutory && statutory.shaNo) || statutory.shaNoMasked || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Bank & branch</dt>
                  <dd className="mt-1 font-semibold text-deep">
                    {[statutory.bankName, statutory.bankBranch].filter(Boolean).join(" · ") || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Account holder</dt>
                  <dd className="mt-1 font-semibold text-deep">
                    {statutory.bankAccountName || "—"}
                  </dd>
                </div>
                <div>
                  <dt className="text-xs font-medium text-muted">Bank account number</dt>
                  <dd className="mt-1 font-semibold text-deep tabular-nums">
                    {(revealStatutory && statutory.bankAccount) ||
                      statutory.bankAccountMasked ||
                      "—"}
                  </dd>
                </div>
              </dl>

              {statutory.pendingBankChange ? (
                <div className="rounded-xl border border-warning/40 bg-page/70 p-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div>
                      <p className="text-xs font-bold text-warning">
                        Pending two-person bank change approval
                      </p>
                      <p className="mt-1 text-sm font-semibold text-deep">
                        {statutory.pendingBankChange.bankName} ({statutory.pendingBankChange.bankBranch}) ·{" "}
                        <span className="tabular-nums">
                          {statutory.pendingBankChange.bankAccountMasked}
                        </span>
                      </p>
                      <p className="mt-0.5 text-xs text-muted">
                        Reason: {statutory.pendingBankChange.reason}
                      </p>
                    </div>
                    {canEditStatutory ? (
                      <div className="flex gap-2">
                        <Button
                          type="button"
                          size="sm"
                          disabled={approveBankMutation.isPending}
                          onClick={() => approveBankMutation.mutate("APPROVE")}
                        >
                          Approve bank change
                        </Button>
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={approveBankMutation.isPending}
                          onClick={() => approveBankMutation.mutate("REJECT")}
                        >
                          Reject
                        </Button>
                      </div>
                    ) : null}
                  </div>
                </div>
              ) : null}
            </>
          )}
        </section>
      ) : null}

      {activeTab === "history" ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center justify-between gap-2 border-b border-line-soft pb-3">
            <h2 className="text-sm font-semibold text-deep">Lifecycle & status history</h2>
            {canManageHr ? (
              <Button type="button" size="sm" onClick={() => setStatusModalOpen(true)}>
                Change status
              </Button>
            ) : null}
          </div>
          {statusChanges.length === 0 ? (
            <p className="mt-4 text-xs text-muted">No status transitions recorded.</p>
          ) : (
            <div className="mt-3 divide-y divide-line-soft">
              {statusChanges.map((sc) => (
                <div
                  key={sc.id}
                  className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div>
                    <p className="text-sm font-semibold text-deep">
                      {STAFF_STATUS_LABELS[sc.fromStatus] || sc.fromStatus} →{" "}
                      {STAFF_STATUS_LABELS[sc.toStatus] || sc.toStatus}
                      <span
                        className={cn(
                          "ml-2 text-xs font-semibold",
                          sc.approvalStatus === "PENDING" ? "text-warning" : "text-muted",
                        )}
                      >
                        · {sc.approvalStatus}
                      </span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted tabular-nums">
                      Effective {formatStaffDate(sc.effectiveDate)} · {sc.reason}
                    </p>
                  </div>
                  {sc.approvalStatus === "PENDING" && canManageHr ? (
                    <div className="flex gap-2">
                      <Button
                        type="button"
                        size="sm"
                        disabled={approveStatusMutation.isPending}
                        onClick={() =>
                          approveStatusMutation.mutate({ changeId: sc.id, decision: "APPROVE" })
                        }
                      >
                        Approve termination
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        disabled={approveStatusMutation.isPending}
                        onClick={() =>
                          approveStatusMutation.mutate({ changeId: sc.id, decision: "REJECT" })
                        }
                      >
                        Reject
                      </Button>
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          )}
        </section>
      ) : null}

      {editProfileOpen ? (
        <StaffFormModal
          schoolId={schoolId}
          initialProfile={profile}
          meta={meta}
          onClose={() => setEditProfileOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {statusModalOpen ? (
        <StatusChangeModal
          schoolId={schoolId}
          profile={profile}
          exitChecklistItems={meta.exitChecklistItems || []}
          onClose={() => setStatusModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {accountModalOpen ? (
        <AccountAccessModal
          schoolId={schoolId}
          profile={profile}
          account={account}
          onClose={() => setAccountModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {employmentModalTarget ? (
        <EmploymentModal
          schoolId={schoolId}
          staffId={staffId}
          initialEmployment={employmentModalTarget.employment || null}
          meta={meta}
          onClose={() => setEmploymentModalTarget(null)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {qualModalOpen ? (
        <QualificationModal
          schoolId={schoolId}
          staffId={staffId}
          onClose={() => setQualModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {specModalOpen ? (
        <SpecializationModal
          schoolId={schoolId}
          staffId={staffId}
          subjects={meta.subjects || []}
          onClose={() => setSpecModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {roleModalOpen ? (
        <RoleAssignmentModal
          schoolId={schoolId}
          initialStaffId={staffId}
          meta={meta}
          onClose={() => setRoleModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {docModalOpen ? (
        <DocumentModal
          schoolId={schoolId}
          staffId={staffId}
          onClose={() => setDocModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {contactModalOpen ? (
        <EmergencyContactModal
          schoolId={schoolId}
          staffId={staffId}
          onClose={() => setContactModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}

      {statutoryModalOpen ? (
        <StatutoryModal
          schoolId={schoolId}
          staffId={staffId}
          initialStatutory={statutory}
          onClose={() => setStatutoryModalOpen(false)}
          onCompleted={invalidateStaff}
        />
      ) : null}
    </PageContainer>
  );
}
