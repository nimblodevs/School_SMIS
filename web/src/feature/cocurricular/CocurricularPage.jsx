import { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Award,
  CalendarDays,
  Check,
  Plus,
  Search,
  Trash2,
  Trophy,
  Users,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { cn } from "../../lib/cn.js";
import {
  createActivity,
  deleteActivity,
  getCocurricularMetadata,
  getParentChildActivities,
  getStudentActivities,
  listActivities,
  listParentChildren,
} from "../../lib/cocurricularApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";
import { CocurricularHeader } from "./CocurricularHeader.jsx";
import {
  CocurricularModal,
  CocurricularModalFooter,
  CocurricularModalSection,
} from "./CocurricularModal.jsx";
import {
  ACTIVITY_STATUS_LABELS,
  ACTIVITY_TYPE_LABELS,
  EVENT_LEVEL_LABELS,
  EVENT_TYPE_LABELS,
  MEMBER_ROLE_LABELS,
  cocurricularQueryKeys,
  formatShortDate,
  inputControlClass,
  selectControlClass,
  textareaControlClass,
} from "./cocurricularConstants.jsx";

const numberFormatter = new Intl.NumberFormat("en-US");

function CreateActivityModal({
  schoolId,
  terms,
  classes,
  onClose,
  onCreated,
}) {
  const [name, setName] = useState("");
  const [type, setType] = useState("CLUB");
  const [status, setStatus] = useState("ACTIVE");
  const [maxMembers, setMaxMembers] = useState("");
  const [minClassLevelId, setMinClassLevelId] = useState("");
  const [selectedTermIds, setSelectedTermIds] = useState(() =>
    terms.slice(0, 1).map((t) => t.id),
  );
  const [description, setDescription] = useState("");
  const [formError, setFormError] = useState("");

  const createMutation = useMutation({
    mutationFn: (payload) => createActivity(payload, { schoolId }),
    onSuccess: (created) => {
      notifySuccess(`${created?.name || "Activity"} created.`);
      onCreated?.();
      onClose();
    },
    onError: (err) => {
      setFormError(err?.message || "Unable to create activity.");
      notifyError(err);
    },
  });

  const toggleTerm = (termId) => {
    setSelectedTermIds((prev) =>
      prev.includes(termId)
        ? prev.filter((id) => id !== termId)
        : [...prev, termId],
    );
  };

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setFormError("Enter an activity name of at least 2 characters.");
      return;
    }
    setFormError("");
    createMutation.mutate({
      name: trimmed,
      type,
      status,
      maxMembers: maxMembers.trim() ? Number(maxMembers) : null,
      minClassLevelId: minClassLevelId || null,
      termIds: selectedTermIds,
      description: description.trim() || null,
    });
  };

  return (
    <CocurricularModal
      icon={Trophy}
      eyebrow="Activity setup"
      title="New co-curricular activity"
      subtitle="Register a club, sports team, or arts program and choose which terms it runs."
      onClose={onClose}
      footer={
        <CocurricularModalFooter
          hint={
            <span className="tabular-nums">
              {selectedTermIds.length}{" "}
              {selectedTermIds.length === 1 ? "term" : "terms"} selected
            </span>
          }
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
          >
            Cancel
          </button>
          <button
            type="submit"
            form="create-activity-form"
            disabled={createMutation.isPending}
            className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
          >
            {createMutation.isPending ? "Creating…" : "Create activity"}
          </button>
        </CocurricularModalFooter>
      }
    >
      <form
        id="create-activity-form"
        onSubmit={handleSubmit}
        className="space-y-5"
      >
        {formError ? (
          <p
            role="alert"
            className="rounded-xl border border-error-border bg-error-soft px-3.5 py-2.5 text-xs font-medium text-error"
          >
            {formError}
          </p>
        ) : null}

        <CocurricularModalSection title="Basic details">
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-semibold text-deep sm:col-span-2">
              Activity name
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Robotics & Coding Club"
                required
                minLength={2}
                maxLength={120}
                className={inputControlClass}
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-deep">
              Category
              <select
                value={type}
                onChange={(e) => setType(e.target.value)}
                className={selectControlClass}
              >
                {Object.entries(ACTIVITY_TYPE_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-deep">
              Status
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value)}
                className={selectControlClass}
              >
                {Object.entries(ACTIVITY_STATUS_LABELS).map(([value, label]) => (
                  <option key={value} value={value}>
                    {label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </CocurricularModalSection>

        <CocurricularModalSection
          divided
          title="Capacity & eligibility"
          description="Leave blank for open enrollment across all class levels."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-semibold text-deep">
              Member capacity (optional)
              <input
                type="number"
                min={1}
                max={500}
                value={maxMembers}
                onChange={(e) => setMaxMembers(e.target.value)}
                placeholder="Unlimited"
                className={cn(inputControlClass, "tabular-nums")}
              />
            </label>

            <label className="grid gap-1.5 text-xs font-semibold text-deep">
              Minimum class level (optional)
              <select
                value={minClassLevelId}
                onChange={(e) => setMinClassLevelId(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All classes eligible</option>
                {classes.map((cls) => (
                  <option key={cls.id} value={cls.id}>
                    {cls.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </CocurricularModalSection>

        <CocurricularModalSection
          divided
          title="Active terms"
          description="Select each term this activity accepts members and holds sessions."
          action={
            terms.length ? (
              <span className="text-xs font-medium tabular-nums text-muted">
                {selectedTermIds.length} of {terms.length}
              </span>
            ) : null
          }
        >
          {terms.length ? (
            <div className="grid gap-2 sm:grid-cols-2">
              {terms.map((term) => {
                const checked = selectedTermIds.includes(term.id);
                return (
                  <label
                    key={term.id}
                    className={cn(
                      "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5 text-xs transition",
                      checked
                        ? "border-forest bg-mint-soft text-deep"
                        : "border-line bg-surface text-muted hover:border-line-strong hover:text-deep",
                    )}
                  >
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleTerm(term.id)}
                      className="sr-only"
                    />
                    <span className="min-w-0">
                      <span className="block truncate font-semibold text-deep">
                        {term.name}
                      </span>
                      {term.academicYearName ? (
                        <span className="block truncate text-[11px] text-muted">
                          {term.academicYearName}
                        </span>
                      ) : null}
                    </span>
                    <span
                      aria-hidden="true"
                      className={cn(
                        "grid size-5 shrink-0 place-items-center rounded-md border transition",
                        checked
                          ? "border-forest bg-forest text-on-forest"
                          : "border-line-strong bg-surface text-transparent",
                      )}
                    >
                      <Check className="size-3.5" />
                    </span>
                  </label>
                );
              })}
            </div>
          ) : (
            <p className="text-xs text-muted">
              No school terms configured yet.
            </p>
          )}
        </CocurricularModalSection>

        <CocurricularModalSection
          divided
          title="Description"
          action={
            <span className="text-[11px] tabular-nums text-muted">
              {description.length} / 1000
            </span>
          }
        >
          <label className="grid gap-1.5 text-xs font-semibold text-deep">
            <span className="sr-only">Description</span>
            <textarea
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              rows={3}
              maxLength={1000}
              placeholder="Brief overview of meeting focus, age group, or expectations."
              className={textareaControlClass}
            />
          </label>
        </CocurricularModalSection>
      </form>
    </CocurricularModal>
  );
}

function StudentParentPortalView({ user, schoolId }) {
  const isParent = user?.role === "PARENT";
  const [selectedChildId, setSelectedChildId] = useState("");
  const [typeFilter, setTypeFilter] = useState("");

  const metaQuery = useQuery({
    queryKey: cocurricularQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getCocurricularMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId) && !isParent && !user?.student?.id,
  });

  const childrenQuery = useQuery({
    queryKey: cocurricularQueryKeys.parentChildren(schoolId),
    queryFn: ({ signal }) => listParentChildren({ schoolId, signal }),
    enabled: Boolean(schoolId) && isParent,
  });

  const children = useMemo(() => childrenQuery.data || [], [childrenQuery.data]);
  const activeChildId = isParent
    ? selectedChildId || children[0]?.id || ""
    : user?.student?.id ||
      user?.studentId ||
      metaQuery.data?.students?.find((s) => s.userId === user?.id)?.id ||
      "";

  const profileQuery = useQuery({
    queryKey: isParent
      ? cocurricularQueryKeys.parentChildActivities(schoolId, activeChildId)
      : cocurricularQueryKeys.studentActivities(schoolId, activeChildId),
    queryFn: ({ signal }) =>
      isParent
        ? getParentChildActivities(activeChildId, { schoolId, signal })
        : getStudentActivities(activeChildId, { schoolId, signal }),
    enabled: Boolean(schoolId && activeChildId),
  });

  const directoryQuery = useQuery({
    queryKey: cocurricularQueryKeys.activities(schoolId, {
      status: "ACTIVE",
      type: typeFilter || undefined,
    }),
    queryFn: ({ signal }) =>
      listActivities(
        { schoolId, status: "ACTIVE", type: typeFilter || undefined },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });

  const data = profileQuery.data;
  const catalogItems = directoryQuery.data?.items || [];

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <header className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-[0.15em] text-forest">
              <Trophy aria-hidden="true" className="size-4" />
              Co-curricular
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-deep sm:text-3xl">
              {isParent
                ? "Children’s clubs, sports & events"
                : "My clubs, sports & achievements"}
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm text-muted">
              {isParent
                ? "Read-only summary of your linked children’s activities, practice schedule, trip consent status, and report card achievements."
                : "Track your active clubs and sports teams, upcoming practices, events, and earned awards."}
            </p>
          </div>

          {isParent && children.length > 0 ? (
            <label className="grid min-w-[220px] gap-1 text-xs font-semibold text-deep">
              Select child
              <select
                aria-label="Select child"
                value={activeChildId}
                onChange={(e) => setSelectedChildId(e.target.value)}
                className={selectControlClass}
              >
                {children.map((child) => (
                  <option key={child.id} value={child.id}>
                    {child.fullName}
                    {child.className ? ` · ${child.className}` : ""}
                  </option>
                ))}
              </select>
            </label>
          ) : null}
        </div>
      </header>

      {isParent && childrenQuery.isPending ? (
        <LoadingState label="Loading linked students…" />
      ) : isParent && children.length === 0 ? (
        <div className="rounded-3xl border border-line bg-surface p-8 text-center text-sm text-muted">
          No students are currently linked to your parent account.
        </div>
      ) : !activeChildId ? (
        <LoadingState label="Loading co-curricular profile…" />
      ) : profileQuery.isPending ? (
        <LoadingState label="Loading co-curricular records…" />
      ) : profileQuery.isError ? (
        <RetryState
          label="Unable to load co-curricular records"
          onRetry={() => profileQuery.refetch()}
        />
      ) : data ? (
        <>
          <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Active memberships
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {data.reportCardSection?.participations?.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted">Current enrolled groups</p>
            </article>
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Session attendance
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {data.attendanceSummary?.rate ?? 0}%
              </p>
              <p className="mt-1 text-xs tabular-nums text-muted">
                {data.attendanceSummary?.present || 0} of{" "}
                {data.attendanceSummary?.total || 0} recorded sessions
              </p>
            </article>
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Upcoming events
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {data.events?.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted">
                Fixtures, trips & showcases
              </p>
            </article>
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Achievements
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {data.achievements?.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted">Recorded awards</p>
            </article>
          </section>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <Users aria-hidden="true" className="size-4 text-forest" />
                Enrolled activities & history
              </h2>
              {data.memberships?.length ? (
                <ul className="mt-4 divide-y divide-line-soft">
                  {data.memberships.map((m) => (
                    <li
                      key={m.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-deep">
                          {m.activityName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {ACTIVITY_TYPE_LABELS[m.activityType] || m.activityType}{" "}
                          · {m.termName} ·{" "}
                          {MEMBER_ROLE_LABELS[m.role] || m.role}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "text-xs font-semibold",
                          m.status === "ACTIVE" ? "text-forest" : "text-muted",
                        )}
                      >
                        {m.status === "ACTIVE" ? "Active" : "Withdrawn"}
                      </span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  No activity memberships recorded yet.
                </p>
              )}
            </section>

            <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <CalendarDays
                  aria-hidden="true"
                  className="size-4 text-forest"
                />
                Upcoming sessions
              </h2>
              {data.upcomingSessions?.length ? (
                <ul className="mt-4 divide-y divide-line-soft">
                  {data.upcomingSessions.map((ses) => (
                    <li
                      key={ses.id}
                      className="flex flex-wrap items-center justify-between gap-2 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-deep">
                          {ses.activityName}
                        </p>
                        <p className="mt-0.5 text-xs text-muted">
                          {ses.venue}
                          {ses.notes ? ` · ${ses.notes}` : ""}
                        </p>
                      </div>
                      <div className="text-right text-xs tabular-nums text-muted">
                        <p className="font-semibold text-deep">
                          {formatShortDate(ses.date)}
                        </p>
                        <p>
                          {ses.startTime}–{ses.endTime}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  No upcoming practice sessions scheduled.
                </p>
              )}
            </section>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="text-base font-semibold text-deep">
                Events, fixtures & trips
              </h2>
              {data.events?.length ? (
                <ul className="mt-4 divide-y divide-line-soft">
                  {data.events.map((evt) => (
                    <li key={evt.id} className="space-y-1 py-3 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <p className="font-semibold text-deep">{evt.title}</p>
                        <span className="text-xs font-medium tabular-nums text-muted">
                          {formatShortDate(evt.date)}
                        </span>
                      </div>
                      <p className="text-xs text-muted">
                        {evt.activityName} ·{" "}
                        {EVENT_TYPE_LABELS[evt.type] || evt.type} ·{" "}
                        {EVENT_LEVEL_LABELS[evt.level] || evt.level} ·{" "}
                        {evt.venue}
                        {evt.opponentOrHost ? ` · vs ${evt.opponentOrHost}` : ""}
                      </p>
                      {evt.isParticipant ? (
                        <p className="text-xs font-medium text-deep">
                          Selected{evt.roleOrPosition ? ` (${evt.roleOrPosition})` : ""}
                          {evt.type === "TRIP"
                            ? evt.guardianConsent
                              ? " · Guardian consent confirmed"
                              : " · Guardian consent pending"
                            : ""}
                        </p>
                      ) : null}
                      {evt.result ? (
                        <p className="text-xs text-forest">Result: {evt.result}</p>
                      ) : null}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  No upcoming fixtures or trips listed.
                </p>
              )}
            </section>

            <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <Award aria-hidden="true" className="size-4 text-forest" />
                {data.reportCardSection?.sectionTitle ||
                  "Co-curricular participation & achievements"}
              </h2>
              <p className="mt-1 text-xs text-muted">
                Included on termly student report cards and co-curricular transcripts.
              </p>

              <div className="mt-4 rounded-2xl border border-line-soft bg-soft p-4">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Term summary
                </p>
                <p className="mt-1 text-sm text-deep tabular-nums">
                  {data.reportCardSection?.participations?.length || 0} active
                  group(s) · {data.reportCardSection?.sessionsAttended || 0}/
                  {data.reportCardSection?.sessionsRecorded || 0} sessions attended (
                  {data.reportCardSection?.attendanceRate ?? 0}%)
                </p>
              </div>

              {data.achievements?.length ? (
                <ul className="mt-4 divide-y divide-line-soft">
                  {data.achievements.map((ach) => (
                    <li key={ach.id} className="py-3 text-sm">
                      <div className="flex items-baseline justify-between gap-2">
                        <p className="font-semibold text-deep">{ach.title}</p>
                        <span className="text-xs tabular-nums text-muted">
                          {formatShortDate(ach.date)}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {[
                          ach.activityName,
                          EVENT_LEVEL_LABELS[ach.level] || ach.level,
                          ach.position,
                        ]
                          .filter(Boolean)
                          .join(" · ")}
                      </p>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  No individual awards recorded yet.
                </p>
              )}
            </section>
          </div>
        </>
      ) : null}

      <section className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-deep">
              School clubs & sports directory
            </h2>
            <p className="text-xs text-muted">
              Browse active clubs, sports teams, and arts groups. Contact the
              school patron or office to enroll.
            </p>
          </div>
          <select
            aria-label="Filter school activities by type"
            value={typeFilter}
            onChange={(e) => setTypeFilter(e.target.value)}
            className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-deep outline-none focus:border-forest"
          >
            <option value="">All types</option>
            {Object.entries(ACTIVITY_TYPE_LABELS).map(([val, lbl]) => (
              <option key={val} value={val}>
                {lbl}
              </option>
            ))}
          </select>
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {catalogItems.map((act) => (
            <article
              key={act.id}
              className="rounded-2xl border border-line-soft bg-page p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <h3 className="font-semibold text-deep">{act.name}</h3>
                <span className="text-xs font-medium text-muted">
                  {ACTIVITY_TYPE_LABELS[act.type] || act.type}
                </span>
              </div>
              {act.description ? (
                <p className="mt-1.5 line-clamp-2 text-xs leading-5 text-muted">
                  {act.description}
                </p>
              ) : null}
              <p className="mt-2 text-xs tabular-nums text-muted">
                {act.activeMembersCount || 0}
                {act.maxMembers ? ` / ${act.maxMembers}` : ""} members
                {act.staff?.length
                  ? ` · ${act.staff.map((s) => s.fullName).join(", ")}`
                  : ""}
              </p>
            </article>
          ))}
        </div>
      </section>
    </PageContainer>
  );
}

export function CocurricularPage() {
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const schoolId = user?.schoolId || "";
  const isPortalRole = ["STUDENT", "PARENT"].includes(user?.role);

  const isCoordinator =
    ["ADMIN", "SUPER_ADMIN", "BRANCH_ADMIN", "MANAGER"].includes(user?.role) ||
    (user?.role === "STAFF" &&
      user?.modulePermissions?.includes("COCURRICULAR"));

  const [search, setSearch] = useState("");
  const [typeFilter, setTypeFilter] = useState("");
  const [termFilter, setTermFilter] = useState("");
  const [statusFilter, setStatusFilter] = useState("");
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const metaQuery = useQuery({
    queryKey: cocurricularQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getCocurricularMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId) && !isPortalRole,
  });

  const activitiesQuery = useQuery({
    queryKey: cocurricularQueryKeys.activities(schoolId, {
      search: search.trim() || undefined,
      type: typeFilter || undefined,
      termId: termFilter || undefined,
      status: statusFilter || undefined,
    }),
    queryFn: ({ signal }) =>
      listActivities(
        {
          schoolId,
          search: search.trim() || undefined,
          type: typeFilter || undefined,
          termId: termFilter || undefined,
          status: statusFilter || undefined,
          pageSize: 100,
        },
        { signal },
      ),
    enabled: Boolean(schoolId) && !isPortalRole,
  });

  const deleteMutation = useMutation({
    mutationFn: (activityId) => deleteActivity(activityId, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Activity deleted.");
      setDeleteTarget(null);
      await queryClient.invalidateQueries({
        queryKey: cocurricularQueryKeys.all,
      });
    },
    onError: notifyError,
  });

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <div className="rounded-3xl border border-line bg-surface p-8 text-center text-sm text-muted">
          Choose a school in the top navigation to open Co-curricular activities.
        </div>
      </PageContainer>
    );
  }

  if (isPortalRole) {
    return <StudentParentPortalView user={user} schoolId={schoolId} />;
  }

  const terms = metaQuery.data?.terms || [];
  const classes = metaQuery.data?.classes || [];
  const activities = activitiesQuery.data?.items || [];

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <CocurricularHeader
        section="activities"
        action={
          isCoordinator ? (
            <button
              type="button"
              onClick={() => setIsCreateOpen(true)}
              className="inline-flex min-h-11 whitespace-nowrap shrink-0 items-center justify-center gap-2 rounded-xl bg-forest px-4 text-sm font-bold text-on-forest transition hover:bg-forest-dark focus-visible:ring-4 focus-visible:ring-mint focus-visible:outline-none sm:min-h-10"
            >
              <Plus aria-hidden="true" className="size-4" />
              New activity
            </button>
          ) : null
        }
      />

      <section className="space-y-4">
          <div className="grid gap-3 rounded-2xl border border-line bg-surface p-4 md:grid-cols-2 xl:grid-cols-4">
            <label className="relative flex items-center">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 size-4 text-muted"
              />
              <input
                type="search"
                aria-label="Search activities"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search clubs or sports…"
                className="h-10 w-full rounded-xl border border-line bg-surface pl-9 pr-3 text-sm text-deep outline-none focus:border-forest focus:ring-4 focus:ring-mint"
              />
            </label>

            <select
              aria-label="Filter by type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className={selectControlClass}
            >
              <option value="">All types</option>
              {Object.entries(ACTIVITY_TYPE_LABELS).map(([val, lbl]) => (
                <option key={val} value={val}>
                  {lbl}
                </option>
              ))}
            </select>

            <select
              aria-label="Filter by term"
              value={termFilter}
              onChange={(e) => setTermFilter(e.target.value)}
              className={selectControlClass}
            >
              <option value="">All terms</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.academicYearName ? ` · ${t.academicYearName}` : ""}
                </option>
              ))}
            </select>

            <div className="flex gap-2">
              <select
                aria-label="Filter by status"
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All statuses</option>
                {Object.entries(ACTIVITY_STATUS_LABELS).map(([val, lbl]) => (
                  <option key={val} value={val}>
                    {lbl}
                  </option>
                ))}
              </select>

              {(search || typeFilter || termFilter || statusFilter) ? (
                <button
                  type="button"
                  onClick={() => {
                    setSearch("");
                    setTypeFilter("");
                    setTermFilter("");
                    setStatusFilter("");
                  }}
                  className="min-h-10 whitespace-nowrap shrink-0 rounded-xl border border-line px-3 text-xs font-semibold text-muted hover:bg-soft hover:text-deep"
                >
                  Reset
                </button>
              ) : null}
            </div>
          </div>

          {activitiesQuery.isPending ? (
            <LoadingState label="Loading activities…" />
          ) : activitiesQuery.isError ? (
            <RetryState
              label="Unable to load activities"
              onRetry={() => activitiesQuery.refetch()}
            />
          ) : activities.length === 0 ? (
            <div className="rounded-3xl border border-dashed border-line bg-surface p-10 text-center">
              <p className="text-sm font-semibold text-deep">
                No activities match the current filters
              </p>
              <p className="mt-1 text-xs text-muted">
                Adjust filters or create a new club or sports team to get started.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto rounded-3xl border border-line bg-surface shadow-sm">
              <table className="w-full min-w-[720px] text-left text-sm">
                <thead className="border-b border-line-soft bg-page text-xs font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-5 py-3.5">Activity</th>
                    <th className="px-4 py-3.5">Type & terms</th>
                    <th className="px-4 py-3.5">Patrons / coaches</th>
                    <th className="px-4 py-3.5 text-right">Members</th>
                    <th className="px-4 py-3.5 text-right">Status</th>
                    <th className="px-5 py-3.5 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {activities.map((act) => (
                    <tr
                      key={act.id}
                      className="transition-colors hover:bg-page/60"
                    >
                      <td className="px-5 py-4 align-top">
                        <Link
                          to={`/cocurricular/${act.id}`}
                          className="font-semibold text-deep hover:text-forest hover:underline"
                        >
                          {act.name}
                        </Link>
                        {act.description ? (
                          <p className="mt-0.5 line-clamp-1 max-w-md text-xs text-muted">
                            {act.description}
                          </p>
                        ) : null}
                      </td>
                      <td className="px-4 py-4 align-top text-xs text-muted">
                        <p className="font-semibold text-deep">
                          {ACTIVITY_TYPE_LABELS[act.type] || act.type}
                        </p>
                        <p className="mt-0.5">
                          {act.terms?.length
                            ? act.terms.map((t) => t.termName).join(", ")
                            : "No terms assigned"}
                        </p>
                      </td>
                      <td className="px-4 py-4 align-top text-xs text-muted">
                        {act.staff?.length
                          ? act.staff.map((s) => s.fullName).join(", ")
                          : "Unassigned"}
                      </td>
                      <td className="px-4 py-4 text-right align-top text-xs font-semibold tabular-nums text-deep">
                        {numberFormatter.format(act.activeMembersCount || 0)}
                        {act.maxMembers
                          ? ` / ${numberFormatter.format(act.maxMembers)}`
                          : ""}
                      </td>
                      <td className="px-4 py-4 text-right align-top text-xs font-semibold">
                        <span
                          className={
                            act.status === "ACTIVE"
                              ? "text-forest"
                              : "text-muted"
                          }
                        >
                          {ACTIVITY_STATUS_LABELS[act.status] || act.status}
                        </span>
                      </td>
                      <td className="px-5 py-4 text-right align-top">
                        <div className="inline-flex items-center justify-end gap-2">
                          <Link
                            to={`/cocurricular/${act.id}`}
                            className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center rounded-lg border border-line px-3 text-xs font-semibold text-forest transition hover:bg-mint/30"
                          >
                            Open
                          </Link>
                          {isCoordinator ? (
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(act)}
                              aria-label={`Delete ${act.name}`}
                              className="grid size-9 place-items-center rounded-lg border border-line text-muted transition hover:border-error/40 hover:bg-error-soft hover:text-error"
                            >
                              <Trash2 aria-hidden="true" className="size-4" />
                            </button>
                          ) : null}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

      {isCreateOpen ? (
        <CreateActivityModal
          schoolId={schoolId}
          terms={terms}
          classes={classes}
          onClose={() => setIsCreateOpen(false)}
          onCreated={() =>
            queryClient.invalidateQueries({
              queryKey: cocurricularQueryKeys.all,
            })
          }
        />
      ) : null}

      {deleteTarget ? (
        <ConfirmationDialog
          title={`Delete ${deleteTarget.name}?`}
          description="This permanently removes the activity along with its memberships, sessions, and event records."
          confirmLabel="Delete activity"
          isDestructive
          isPending={deleteMutation.isPending}
          onConfirm={() => deleteMutation.mutate(deleteTarget.id)}
          onCancel={() => setDeleteTarget(null)}
        />
      ) : null}
    </PageContainer>
  );
}

export default CocurricularPage;
