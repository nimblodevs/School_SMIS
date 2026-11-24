import { useMemo, useState } from "react";
import { Link, useParams, useSearchParams } from "react-router-dom";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  AlertTriangle,
  ArrowLeft,
  Award,
  Bell,
  CalendarDays,
  Check,
  ClipboardCheck,
  Clock,
  Pencil,
  Plus,
  Search,
  Trash2,
  Trophy,
  UserCheck,
  UserPlus,
  Users,
  X,
} from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { cn } from "../../lib/cn.js";
import {
  addActivityMember,
  addEventParticipant,
  assignActivityStaff,
  bulkAddActivityMembers,
  createActivityAchievement,
  createActivityEvent,
  createActivitySession,
  deleteActivityEvent,
  deleteActivitySession,
  getActivity,
  getCocurricularMetadata,
  getSessionAttendance,
  listEventParticipants,
  notifyActivityEvent,
  recordSessionAttendance,
  removeActivityStaff,
  removeEventParticipant,
  updateActivity,
  updateActivityEvent,
  updateActivityMember,
  updateEventParticipant,
  withdrawActivityMember,
} from "../../lib/cocurricularApi.js";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import { useAuth } from "../../lib/useAuth.js";
import {
  CocurricularModal,
  CocurricularModalFooter,
  CocurricularModalSection,
} from "./CocurricularModal.jsx";
import {
  ACTIVITY_STATUS_LABELS,
  ACTIVITY_TYPE_LABELS,
  ATTENDANCE_STATUS_LABELS,
  EVENT_LEVEL_LABELS,
  EVENT_TYPE_LABELS,
  MEMBER_ROLE_LABELS,
  STAFF_ROLE_LABELS,
  cocurricularQueryKeys,
  formatShortDate,
  inputControlClass,
  selectControlClass,
  textareaControlClass,
} from "./cocurricularConstants.jsx";

const STAFF_ROLE_HINTS = {
  PATRON: "Full oversight of members, sessions, and events",
  COACH: "Leads practice schedules, fixtures, and roll call",
  ASSISTANT: "Supports session roll call and logistics",
};

const MEMBER_ROLE_HINTS = {
  MEMBER: "Standard club or squad participant",
  CAPTAIN: "Student team captain or club lead",
  OFFICIAL: "Student coordinator, secretary, or kit steward",
};

function ClashWarningsBanner({ warnings, onDismiss }) {
  if (!warnings?.length) return null;
  return (
    <div
      role="status"
      className="flex items-start justify-between gap-3 rounded-2xl border border-amber-500/35 bg-amber-50/80 px-4 py-3 text-xs text-amber-950 dark:bg-amber-950/30 dark:text-amber-200"
    >
      <div className="flex items-start gap-2.5">
        <AlertTriangle
          aria-hidden="true"
          className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300"
        />
        <div className="space-y-1">
          <p className="font-semibold">
            Schedule overlap notice (non-blocking)
          </p>
          <ul className="list-disc space-y-0.5 pl-4">
            {warnings.map((w, idx) => (
              <li key={`${w.studentId || idx}-${w.date}-${idx}`}>
                {w.message}
              </li>
            ))}
          </ul>
        </div>
      </div>
      <button
        type="button"
        onClick={onDismiss}
        aria-label="Dismiss clash warning"
        className="grid size-7 shrink-0 place-items-center rounded-lg hover:bg-black/5 dark:hover:bg-white/10"
      >
        <X aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}

function sessionsTimeOverlap(dateA, startA, endA, dateB, startB, endB) {
  const dayA = String(dateA || "").slice(0, 10);
  const dayB = String(dateB || "").slice(0, 10);
  if (!dayA || !dayB || dayA !== dayB) return false;
  const sA = String(startA || "").slice(0, 5);
  const eA = String(endA || "").slice(0, 5);
  const sB = String(startB || "").slice(0, 5);
  const eB = String(endB || "").slice(0, 5);
  if (!sA || !eA || !sB || !eB || sA >= eA || sB >= eB) return false;
  return sA < eB && sB < eA;
}

function formatSessionDuration(startTime, endTime) {
  const s = String(startTime || "").slice(0, 5);
  const e = String(endTime || "").slice(0, 5);
  if (!s || !e || s >= e) return "";
  const [sh, sm] = s.split(":").map(Number);
  const [eh, em] = e.split(":").map(Number);
  if ([sh, sm, eh, em].some(Number.isNaN)) return "";
  const diff = eh * 60 + em - (sh * 60 + sm);
  if (diff <= 0) return "";
  const hours = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hours && mins) return `${hours} hr ${mins} min`;
  if (hours) return `${hours} hr`;
  return `${mins} min`;
}

function EditActivityModal({
  activity,
  schoolId,
  terms,
  classes,
  onClose,
  onSaved,
}) {
  const [name, setName] = useState(activity.name || "");
  const [type, setType] = useState(activity.type || "CLUB");
  const [status, setStatus] = useState(activity.status || "ACTIVE");
  const [maxMembers, setMaxMembers] = useState(
    activity.maxMembers != null ? String(activity.maxMembers) : "",
  );
  const [minClassLevelId, setMinClassLevelId] = useState(
    activity.minClassLevelId || "",
  );
  const [selectedTermIds, setSelectedTermIds] = useState(() =>
    (activity.terms || []).map((t) => t.termId),
  );
  const [description, setDescription] = useState(activity.description || "");
  const [formError, setFormError] = useState("");

  const updateMutation = useMutation({
    mutationFn: (payload) => updateActivity(activity.id, payload, { schoolId }),
    onSuccess: () => {
      notifySuccess("Activity updated.");
      onSaved?.();
      onClose();
    },
    onError: (err) => {
      setFormError(err?.message || "Unable to update activity.");
      notifyError(err);
    },
  });

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = name.trim();
    if (trimmed.length < 2) {
      setFormError("Enter an activity name of at least 2 characters.");
      return;
    }
    setFormError("");
    updateMutation.mutate({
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
      icon={Pencil}
      eyebrow="Activity settings"
      title={`Edit ${activity.name}`}
      subtitle="Update activity settings, capacity limits, or active terms."
      onClose={onClose}
      footer={
        <CocurricularModalFooter
          hint={
            <span className="tabular-nums">
              {selectedTermIds.length}{" "}
              {selectedTermIds.length === 1 ? "term" : "terms"} active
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
            form="edit-activity-form"
            disabled={updateMutation.isPending}
            className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
          >
            {updateMutation.isPending ? "Saving…" : "Save changes"}
          </button>
        </CocurricularModalFooter>
      }
    >
      <form
        id="edit-activity-form"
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
                {Object.entries(ACTIVITY_TYPE_LABELS).map(([val, lbl]) => (
                  <option key={val} value={val}>
                    {lbl}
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
                {Object.entries(ACTIVITY_STATUS_LABELS).map(([val, lbl]) => (
                  <option key={val} value={val}>
                    {lbl}
                  </option>
                ))}
              </select>
            </label>
          </div>
        </CocurricularModalSection>

        <CocurricularModalSection
          divided
          title="Capacity & eligibility"
          description="Control squad size or restrict to senior classes."
        >
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="grid gap-1.5 text-xs font-semibold text-deep">
              Member capacity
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
              Minimum class level
              <select
                value={minClassLevelId}
                onChange={(e) => setMinClassLevelId(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All classes</option>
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
                      onChange={() =>
                        setSelectedTermIds((prev) =>
                          prev.includes(term.id)
                            ? prev.filter((id) => id !== term.id)
                            : [...prev, term.id],
                        )
                      }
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
              className={textareaControlClass}
            />
          </label>
        </CocurricularModalSection>
      </form>
    </CocurricularModal>
  );
}

function EventParticipantsModal({
  event,
  schoolId,
  eligibleStudents,
  canManage,
  onClose,
  onChanged,
}) {
  const queryClient = useQueryClient();
  const [studentId, setStudentId] = useState("");
  const [roleOrPosition, setRoleOrPosition] = useState("");
  const [guardianConsent, setGuardianConsent] = useState(false);

  const participantsQuery = useQuery({
    queryKey: cocurricularQueryKeys.eventParticipants(schoolId, event.id),
    queryFn: ({ signal }) =>
      listEventParticipants(event.id, { schoolId, signal }),
    enabled: Boolean(schoolId && event.id),
  });

  const participants = participantsQuery.data?.participants || [];
  const consentedCount = participants.filter((p) => p.guardianConsent).length;
  const existingIds = new Set(participants.map((p) => p.studentId));
  const selectableStudents = eligibleStudents.filter(
    (s) => !existingIds.has(s.id),
  );

  const addMutation = useMutation({
    mutationFn: (payload) => addEventParticipant(event.id, payload, { schoolId }),
    onSuccess: async () => {
      setStudentId("");
      setRoleOrPosition("");
      setGuardianConsent(false);
      notifySuccess("Participant added to event.");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: cocurricularQueryKeys.eventParticipants(schoolId, event.id),
        }),
        onChanged?.(),
      ]);
    },
    onError: notifyError,
  });

  const consentMutation = useMutation({
    mutationFn: ({ participantId, nextConsent }) =>
      updateEventParticipant(
        event.id,
        participantId,
        { guardianConsent: nextConsent },
        { schoolId },
      ),
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: cocurricularQueryKeys.eventParticipants(schoolId, event.id),
        }),
        onChanged?.(),
      ]);
    },
    onError: notifyError,
  });

  const removeMutation = useMutation({
    mutationFn: (participantId) =>
      removeEventParticipant(event.id, participantId, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Participant removed.");
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: cocurricularQueryKeys.eventParticipants(schoolId, event.id),
        }),
        onChanged?.(),
      ]);
    },
    onError: notifyError,
  });

  return (
    <CocurricularModal
      icon={Users}
      eyebrow="Event roster"
      title={event.title}
      subtitle={`${EVENT_TYPE_LABELS[event.type] || event.type} · ${formatShortDate(event.date)} · ${event.venue}`}
      onClose={onClose}
      footer={
        <CocurricularModalFooter
          hint={
            <span className="tabular-nums">
              {participants.length} participant
              {participants.length === 1 ? "" : "s"} · {consentedCount} consented
            </span>
          }
        >
          <button
            type="button"
            onClick={onClose}
            className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
          >
            Done
          </button>
        </CocurricularModalFooter>
      }
    >
      <div className="space-y-5">
        {canManage ? (
          <CocurricularModalSection
            title="Add participant"
            description="Assign a student and optional position or guardian consent status."
            className="border-b border-line-soft pb-5"
          >
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!studentId) return;
                addMutation.mutate({
                  studentId,
                  roleOrPosition: roleOrPosition.trim() || null,
                  guardianConsent,
                });
              }}
              className="space-y-3.5"
            >
              <div className="grid gap-3.5 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Student
                  <select
                    value={studentId}
                    onChange={(e) => setStudentId(e.target.value)}
                    required
                    className={selectControlClass}
                  >
                    <option value="">Select eligible student</option>
                    {selectableStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} ({s.admissionNo || "No adm"})
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Role / position (optional)
                  <input
                    type="text"
                    value={roleOrPosition}
                    onChange={(e) => setRoleOrPosition(e.target.value)}
                    placeholder="e.g. Striker, Debater, Soloist"
                    className={inputControlClass}
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs font-medium text-deep">
                  <input
                    type="checkbox"
                    checked={guardianConsent}
                    onChange={(e) => setGuardianConsent(e.target.checked)}
                    className="size-4 accent-forest"
                  />
                  Guardian consent received
                </label>
                <button
                  type="submit"
                  disabled={!studentId || addMutation.isPending}
                  className="min-h-10 whitespace-nowrap shrink-0 rounded-xl bg-forest px-4 text-xs font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50"
                >
                  {addMutation.isPending ? "Adding…" : "Add participant"}
                </button>
              </div>
            </form>
          </CocurricularModalSection>
        ) : null}

        <CocurricularModalSection
          title="Selected participants"
          action={
            participants.length > 0 ? (
              <span className="text-xs tabular-nums text-muted">
                {consentedCount} of {participants.length} consented
              </span>
            ) : null
          }
        >
          {participantsQuery.isPending ? (
            <LoadingState label="Loading participants…" />
          ) : participants.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted">
              No students selected for this event yet.
            </p>
          ) : (
            <ul className="divide-y divide-line-soft">
              {participants.map((p) => (
                <li
                  key={p.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-deep">{p.studentName}</p>
                    <p className="text-xs tabular-nums text-muted">
                      {p.admissionNo || "—"}
                      {p.roleOrPosition ? ` · ${p.roleOrPosition}` : ""}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <label className="flex cursor-pointer items-center gap-1.5 text-xs font-medium text-deep">
                      <input
                        type="checkbox"
                        checked={Boolean(p.guardianConsent)}
                        disabled={!canManage || consentMutation.isPending}
                        onChange={(e) =>
                          consentMutation.mutate({
                            participantId: p.id,
                            nextConsent: e.target.checked,
                          })
                        }
                        className="size-4 accent-forest"
                      />
                      Consent
                    </label>
                    {canManage ? (
                      <button
                        type="button"
                        onClick={() => removeMutation.mutate(p.id)}
                        aria-label={`Remove ${p.studentName}`}
                        className="grid size-8 place-items-center rounded-lg border border-line text-muted transition hover:border-error/40 hover:bg-error-soft hover:text-error focus-visible:ring-2 focus-visible:ring-error focus-visible:outline-none"
                      >
                        <Trash2 aria-hidden="true" className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                </li>
              ))}
            </ul>
          )}
        </CocurricularModalSection>
      </div>
    </CocurricularModal>
  );
}

export function ActivityDetailPage() {
  const { activityId } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const user = useAuth((state) => state.user);
  const queryClient = useQueryClient();
  const schoolId = user?.schoolId || "";

  const tabFromUrl = searchParams.get("tab") || "members";
  const sessionFromUrl = searchParams.get("sessionId") || "";
  const [activeTab, setActiveTab] = useState(tabFromUrl);
  const [selectedSessionId, setSelectedSessionId] = useState(sessionFromUrl);
  const [memberTermFilter, setMemberTermFilter] = useState("");
  const [memberStatusFilter, setMemberStatusFilter] = useState("ACTIVE");
  const [clashWarnings, setClashWarnings] = useState([]);

  // Modals
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [isAddMemberOpen, setIsAddMemberOpen] = useState(false);
  const [isBulkAddOpen, setIsBulkAddOpen] = useState(false);
  const [isAssignStaffOpen, setIsAssignStaffOpen] = useState(false);
  const [isNewSessionOpen, setIsNewSessionOpen] = useState(false);
  const [isNewEventOpen, setIsNewEventOpen] = useState(false);
  const [participantsModalEvent, setParticipantsModalEvent] = useState(null);
  const [resultModalEvent, setResultModalEvent] = useState(null);
  const [isNewAchievementOpen, setIsNewAchievementOpen] = useState(false);
  const [confirmState, setConfirmState] = useState(null);

  // Sub-form states
  const [memberStudentSearch, setMemberStudentSearch] = useState("");
  const [memberStudentId, setMemberStudentId] = useState("");
  const [memberTermId, setMemberTermId] = useState("");
  const [memberRole, setMemberRole] = useState("MEMBER");

  const [bulkTermId, setBulkTermId] = useState("");
  const [bulkClassId, setBulkClassId] = useState("");
  const [bulkStreamId, setBulkStreamId] = useState("");
  const [bulkRole, setBulkRole] = useState("MEMBER");

  const [staffCandidateKey, setStaffCandidateKey] = useState("");
  const [staffRole, setStaffRole] = useState("PATRON");

  const [sesTermId, setSesTermId] = useState("");
  const [sesDate, setSesDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [sesStartTime, setSesStartTime] = useState("16:00");
  const [sesEndTime, setSesEndTime] = useState("17:30");
  const [sesVenue, setSesVenue] = useState("");
  const [sesNotes, setSesNotes] = useState("");

  const [evtTermId, setEvtTermId] = useState("");
  const [evtTitle, setEvtTitle] = useState("");
  const [evtType, setEvtType] = useState("MATCH");
  const [evtLevel, setEvtLevel] = useState("INTER_SCHOOL");
  const [evtDate, setEvtDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [evtVenue, setEvtVenue] = useState("");
  const [evtOpponent, setEvtOpponent] = useState("");
  const [evtNotes, setEvtNotes] = useState("");
  const [evtNotify, setEvtNotify] = useState(true);
  const [resultDraft, setResultDraft] = useState("");

  const [achTitle, setAchTitle] = useState("");
  const [achLevel, setAchLevel] = useState("INTER_SCHOOL");
  const [achPosition, setAchPosition] = useState("");
  const [achDate, setAchDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [achTermId, setAchTermId] = useState("");
  const [achEventId, setAchEventId] = useState("");
  const [achStudentId, setAchStudentId] = useState("");
  const [achNotes, setAchNotes] = useState("");

  // Session Attendance draft overrides keyed by session ID
  const [attendanceDraftBySession, setAttendanceDraftBySession] = useState({});

  const activityQuery = useQuery({
    queryKey: cocurricularQueryKeys.activity(schoolId, activityId),
    queryFn: ({ signal }) => getActivity(activityId, { schoolId, signal }),
    enabled: Boolean(schoolId && activityId),
  });

  const metaQuery = useQuery({
    queryKey: cocurricularQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getCocurricularMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const activity = activityQuery.data;
  const terms = useMemo(() => metaQuery.data?.terms || [], [metaQuery.data]);
  const classes = useMemo(() => metaQuery.data?.classes || [], [metaQuery.data]);
  const staffCandidates = useMemo(
    () => metaQuery.data?.staffCandidates || [],
    [metaQuery.data],
  );
  const eligibleStudents = useMemo(
    () => metaQuery.data?.students || [],
    [metaQuery.data],
  );

  const filteredAddMemberStudents = useMemo(() => {
    const q = memberStudentSearch.trim().toLowerCase();
    if (!q) return eligibleStudents;
    return eligibleStudents.filter((s) =>
      `${s.fullName || ""} ${s.admissionNo || ""}`.toLowerCase().includes(q),
    );
  }, [eligibleStudents, memberStudentSearch]);

  const selectedAddMemberStudent = useMemo(
    () => eligibleStudents.find((s) => s.id === memberStudentId) || null,
    [eligibleStudents, memberStudentId],
  );

  const bulkEligiblePreviewCount = useMemo(() => {
    if (!bulkClassId) return 0;
    return eligibleStudents.filter((s) => {
      if (s.classLevelId !== bulkClassId) return false;
      if (bulkStreamId && s.streamId && s.streamId !== bulkStreamId) {
        return false;
      }
      return true;
    }).length;
  }, [eligibleStudents, bulkClassId, bulkStreamId]);

  const defaultTermId =
    activity?.terms?.[0]?.termId || terms[0]?.id || "";

  const conflictingActivitySessions = useMemo(() => {
    const sessions = activity?.sessions || [];
    if (!sesDate || !sesStartTime || !sesEndTime || sesStartTime >= sesEndTime) {
      return [];
    }
    return sessions.filter((ses) =>
      sessionsTimeOverlap(
        sesDate,
        sesStartTime,
        sesEndTime,
        ses.date,
        ses.startTime,
        ses.endTime,
      ),
    );
  }, [activity?.sessions, sesDate, sesStartTime, sesEndTime]);

  const overlappingSessionIds = useMemo(() => {
    const sessions = activity?.sessions || [];
    const ids = new Set();
    for (let i = 0; i < sessions.length; i += 1) {
      for (let j = i + 1; j < sessions.length; j += 1) {
        if (
          sessionsTimeOverlap(
            sessions[i].date,
            sessions[i].startTime,
            sessions[i].endTime,
            sessions[j].date,
            sessions[j].startTime,
            sessions[j].endTime,
          )
        ) {
          ids.add(sessions[i].id);
          ids.add(sessions[j].id);
        }
      }
    }
    return ids;
  }, [activity?.sessions]);

  const effectiveSessionId = useMemo(() => {
    const sessions = activity?.sessions || [];
    if (
      selectedSessionId &&
      (!activity || sessions.some((ses) => ses.id === selectedSessionId))
    ) {
      return selectedSessionId;
    }
    return sessions[0]?.id || "";
  }, [activity, selectedSessionId]);

  const attendanceQuery = useQuery({
    queryKey: cocurricularQueryKeys.sessionAttendance(
      schoolId,
      effectiveSessionId,
    ),
    queryFn: ({ signal }) =>
      getSessionAttendance(effectiveSessionId, { schoolId, signal }),
    enabled: Boolean(
      schoolId && activeTab === "sessions" && effectiveSessionId,
    ),
  });

  const attendanceDraft = useMemo(() => {
    const base = {};
    for (const row of attendanceQuery.data?.roster || []) {
      if (row.status) base[row.studentId] = row.status;
    }
    const overrides = effectiveSessionId
      ? attendanceDraftBySession[effectiveSessionId]
      : null;
    return overrides ? { ...base, ...overrides } : base;
  }, [attendanceQuery.data, attendanceDraftBySession, effectiveSessionId]);

  const invalidateAll = () =>
    queryClient.invalidateQueries({ queryKey: cocurricularQueryKeys.all });

  const addMemberMutation = useMutation({
    mutationFn: (payload) =>
      addActivityMember(activityId, payload, { schoolId }),
    onSuccess: async (res) => {
      setIsAddMemberOpen(false);
      setMemberStudentSearch("");
      setMemberStudentId("");
      if (res?.warnings?.length) {
        setClashWarnings(res.warnings);
      }
      notifySuccess("Student added to activity.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const bulkAddMutation = useMutation({
    mutationFn: (payload) =>
      bulkAddActivityMembers(activityId, payload, { schoolId }),
    onSuccess: async (res) => {
      setIsBulkAddOpen(false);
      if (res?.warnings?.length) {
        setClashWarnings(res.warnings);
      }
      notifySuccess(
        `Added ${res?.addedCount || 0} student(s)${
          res?.skippedAlreadyEnrolled
            ? ` · ${res.skippedAlreadyEnrolled} already enrolled`
            : ""
        }.`,
      );
      await invalidateAll();
    },
    onError: notifyError,
  });

  const updateMemberRoleMutation = useMutation({
    mutationFn: ({ membershipId, role }) =>
      updateActivityMember(activityId, membershipId, { role }, { schoolId }),
    onSuccess: async () => {
      notifySuccess("Member role updated.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const withdrawMemberMutation = useMutation({
    mutationFn: (membershipId) =>
      withdrawActivityMember(activityId, membershipId, { schoolId }),
    onSuccess: async () => {
      setConfirmState(null);
      notifySuccess("Member withdrawn.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const assignStaffMutation = useMutation({
    mutationFn: (payload) =>
      assignActivityStaff(activityId, payload, { schoolId }),
    onSuccess: async () => {
      setIsAssignStaffOpen(false);
      setStaffCandidateKey("");
      notifySuccess("Patron/coach assigned.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const removeStaffMutation = useMutation({
    mutationFn: (staffAssignmentId) =>
      removeActivityStaff(activityId, staffAssignmentId, { schoolId }),
    onSuccess: async () => {
      setConfirmState(null);
      notifySuccess("Staff assignment removed.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const createSessionMutation = useMutation({
    mutationFn: (payload) =>
      createActivitySession(activityId, payload, { schoolId }),
    onSuccess: async (res) => {
      setIsNewSessionOpen(false);
      setSesVenue("");
      setSesNotes("");
      if (res?.session?.id) setSelectedSessionId(res.session.id);
      if (res?.warnings?.length) setClashWarnings(res.warnings);
      notifySuccess("Practice session scheduled.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const deleteSessionMutation = useMutation({
    mutationFn: (sessionId) =>
      deleteActivitySession(activityId, sessionId, { schoolId }),
    onSuccess: async () => {
      setConfirmState(null);
      setSelectedSessionId("");
      notifySuccess("Session deleted.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const saveAttendanceMutation = useMutation({
    mutationFn: ({ sessionId, records }) =>
      recordSessionAttendance(sessionId, records, { schoolId }),
    onSuccess: async (_res, variables) => {
      setAttendanceDraftBySession((prev) => {
        if (!variables?.sessionId || !prev[variables.sessionId]) return prev;
        const next = { ...prev };
        delete next[variables.sessionId];
        return next;
      });
      notifySuccess("Session attendance saved.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const createEventMutation = useMutation({
    mutationFn: (payload) =>
      createActivityEvent(activityId, payload, { schoolId }),
    onSuccess: async (res) => {
      setIsNewEventOpen(false);
      setEvtTitle("");
      setEvtVenue("");
      setEvtOpponent("");
      setEvtNotes("");
      notifySuccess(
        res?.notification
          ? "Event created and email notice sent."
          : "Event created.",
      );
      await invalidateAll();
    },
    onError: notifyError,
  });

  const updateEventResultMutation = useMutation({
    mutationFn: ({ eventId, result }) =>
      updateActivityEvent(activityId, eventId, { result }, { schoolId }),
    onSuccess: async () => {
      setResultModalEvent(null);
      notifySuccess("Event result updated.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const notifyEventMutation = useMutation({
    mutationFn: (eventId) =>
      notifyActivityEvent(activityId, eventId, { schoolId }),
    onSuccess: async (res) => {
      notifySuccess(
        `Email notice queued for ${res?.deliveredCount ?? 0} recipient(s).`,
      );
      await invalidateAll();
    },
    onError: notifyError,
  });

  const deleteEventMutation = useMutation({
    mutationFn: (eventId) =>
      deleteActivityEvent(activityId, eventId, { schoolId }),
    onSuccess: async () => {
      setConfirmState(null);
      notifySuccess("Event deleted.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  const createAchievementMutation = useMutation({
    mutationFn: (payload) =>
      createActivityAchievement(activityId, payload, { schoolId }),
    onSuccess: async () => {
      setIsNewAchievementOpen(false);
      setAchTitle("");
      setAchPosition("");
      setAchNotes("");
      notifySuccess("Achievement recorded.");
      await invalidateAll();
    },
    onError: notifyError,
  });

  if (activityQuery.isPending) {
    return (
      <PageContainer width="wide">
        <LoadingState label="Loading activity details…" />
      </PageContainer>
    );
  }

  if (activityQuery.isError || !activity) {
    return (
      <PageContainer width="wide">
        <RetryState
          label="Activity details unavailable"
          onRetry={() => activityQuery.refetch()}
        />
      </PageContainer>
    );
  }

  const activeMembers = (activity.members || []).filter(
    (m) => m.status === "ACTIVE",
  );
  const filteredMembers = (activity.members || []).filter((m) => {
    if (memberTermFilter && m.termId !== memberTermFilter) return false;
    if (memberStatusFilter && m.status !== memberStatusFilter) return false;
    return true;
  });

  const bulkStreams =
    classes.find((c) => c.id === bulkClassId)?.streams || [];

  const switchTab = (tabId) => {
    setActiveTab(tabId);
    const next = new URLSearchParams(searchParams);
    next.set("tab", tabId);
    setSearchParams(next, { replace: true });
  };

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <div className="flex flex-wrap items-center justify-between gap-2.5">
        <Link
          to="/cocurricular"
          className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Back to activities
        </Link>

        {activity.canManage ? (
          <button
            type="button"
            onClick={() => setIsEditOpen(true)}
            className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-2 rounded-xl border border-line bg-surface px-3.5 text-sm font-semibold text-forest transition hover:bg-mint/30"
          >
            <Pencil aria-hidden="true" className="size-4" />
            Edit activity
          </button>
        ) : null}
      </div>

      <header className="rounded-3xl border border-line bg-surface p-5 shadow-sm sm:p-7">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <p className="text-xs font-bold uppercase tracking-[0.15em] text-forest">
              {ACTIVITY_TYPE_LABELS[activity.type] || activity.type} ·{" "}
              {ACTIVITY_STATUS_LABELS[activity.status] || activity.status}
            </p>
            <h1 className="mt-2 break-words text-2xl font-semibold tracking-tight text-deep sm:text-3xl">
              {activity.name}
            </h1>
            {activity.description ? (
              <p className="mt-2 max-w-3xl text-sm leading-6 text-muted">
                {activity.description}
              </p>
            ) : null}
            <p className="mt-3 text-xs text-muted">
              Terms:{" "}
              {activity.terms?.length
                ? activity.terms.map((t) => t.termName).join(", ")
                : "All terms"}
              {activity.minClassLevelName
                ? ` · Min class: ${activity.minClassLevelName}`
                : ""}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-3 rounded-2xl border border-line-soft bg-page px-4 py-3 text-center">
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Members
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-deep">
                {activeMembers.length}
                {activity.maxMembers ? `/${activity.maxMembers}` : ""}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Sessions
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-deep">
                {activity.sessions?.length || 0}
              </p>
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                Events
              </p>
              <p className="mt-0.5 text-lg font-bold tabular-nums text-deep">
                {activity.events?.length || 0}
              </p>
            </div>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Activity workspace tabs"
          className="-mx-1 mt-5 flex gap-1 overflow-x-auto border-t border-line-soft px-1 pt-3"
        >
          {[
            { id: "members", label: "Members" },
            { id: "staff", label: "Patrons & coaches" },
            { id: "sessions", label: "Sessions & attendance" },
            { id: "events", label: "Events & trips" },
            { id: "achievements", label: "Achievements" },
          ].map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              onClick={() => switchTab(tab.id)}
              className={cn(
                "min-h-10 whitespace-nowrap shrink-0 rounded-xl px-4 text-sm font-semibold transition",
                activeTab === tab.id
                  ? "bg-forest text-on-forest"
                  : "text-muted hover:bg-soft hover:text-deep",
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </header>

      <ClashWarningsBanner
        warnings={clashWarnings}
        onDismiss={() => setClashWarnings([])}
      />

      {activeTab === "members" ? (
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filter members by term"
                value={memberTermFilter}
                onChange={(e) => setMemberTermFilter(e.target.value)}
                className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-deep outline-none focus:border-forest"
              >
                <option value="">All terms</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
              <select
                aria-label="Filter members by status"
                value={memberStatusFilter}
                onChange={(e) => setMemberStatusFilter(e.target.value)}
                className="h-10 rounded-xl border border-line bg-surface px-3 text-xs font-medium text-deep outline-none focus:border-forest"
              >
                <option value="">All statuses</option>
                <option value="ACTIVE">Active</option>
                <option value="WITHDRAWN">Withdrawn</option>
              </select>
            </div>

            {activity.canManage ? (
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setBulkTermId(defaultTermId);
                    setIsBulkAddOpen(true);
                  }}
                  className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-forest hover:bg-mint/20"
                >
                  <Users aria-hidden="true" className="size-4" />
                  Bulk add by class
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMemberStudentSearch("");
                    setMemberStudentId("");
                    setMemberTermId(defaultTermId);
                    setIsAddMemberOpen(true);
                  }}
                  className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3.5 text-xs font-bold text-on-forest hover:bg-forest-dark"
                >
                  <UserPlus aria-hidden="true" className="size-4" />
                  Add student
                </button>
              </div>
            ) : null}
          </div>

          {filteredMembers.length === 0 ? (
            <p className="py-8 text-center text-sm text-muted">
              No members match the selected term or status filter.
            </p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-left text-sm">
                <thead className="border-b border-line-soft text-xs font-semibold uppercase tracking-wide text-muted">
                  <tr>
                    <th className="py-2.5 pr-4">Student</th>
                    <th className="px-3 py-2.5">Class</th>
                    <th className="px-3 py-2.5">Term</th>
                    <th className="px-3 py-2.5">Role</th>
                    <th className="px-3 py-2.5">Status</th>
                    {activity.canManage ? (
                      <th className="py-2.5 pl-3 text-right">Actions</th>
                    ) : null}
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-soft">
                  {filteredMembers.map((m) => (
                    <tr key={m.id}>
                      <td className="py-3 pr-4">
                        <p className="font-semibold text-deep">
                          {m.studentName}
                        </p>
                        <p className="text-xs tabular-nums text-muted">
                          {m.admissionNo || "—"}
                        </p>
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">
                        {[m.className, m.streamName].filter(Boolean).join(" · ") ||
                          "—"}
                      </td>
                      <td className="px-3 py-3 text-xs text-muted">
                        {m.termName}
                      </td>
                      <td className="px-3 py-3">
                        {activity.canManage && m.status === "ACTIVE" ? (
                          <select
                            aria-label={`Role for ${m.studentName}`}
                            value={m.role}
                            onChange={(e) =>
                              updateMemberRoleMutation.mutate({
                                membershipId: m.id,
                                role: e.target.value,
                              })
                            }
                            className="h-8 rounded-lg border border-line bg-surface px-2 text-xs font-medium text-deep outline-none focus:border-forest"
                          >
                            {Object.entries(MEMBER_ROLE_LABELS).map(
                              ([val, lbl]) => (
                                <option key={val} value={val}>
                                  {lbl}
                                </option>
                              ),
                            )}
                          </select>
                        ) : (
                          <span className="text-xs text-deep">
                            {MEMBER_ROLE_LABELS[m.role] || m.role}
                          </span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-xs font-semibold">
                        <span
                          className={
                            m.status === "ACTIVE" ? "text-forest" : "text-muted"
                          }
                        >
                          {m.status === "ACTIVE" ? "Active" : "Withdrawn"}
                        </span>
                      </td>
                      {activity.canManage ? (
                        <td className="py-3 pl-3 text-right">
                          {m.status === "ACTIVE" ? (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmState({
                                  type: "withdraw-member",
                                  id: m.id,
                                  title: `Withdraw ${m.studentName}?`,
                                  description:
                                    "The student will be marked withdrawn for this term while keeping historical attendance records.",
                                })
                              }
                              className="inline-flex min-h-8 items-center rounded-lg border border-line px-2.5 text-xs font-semibold text-error hover:bg-error-soft"
                            >
                              Withdraw
                            </button>
                          ) : (
                            <span className="text-xs text-muted">—</span>
                          )}
                        </td>
                      ) : null}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      ) : null}

      {activeTab === "staff" ? (
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-deep">
                Assigned patrons & coaches
              </h2>
              <p className="text-xs text-muted">
                Assigned teachers and coaches can manage members, take session
                attendance, and schedule events for this activity.
              </p>
            </div>
            {activity.isCoordinator ? (
              <button
                type="button"
                onClick={() => setIsAssignStaffOpen(true)}
                className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3.5 text-xs font-bold text-on-forest hover:bg-forest-dark"
              >
                <UserCheck aria-hidden="true" className="size-4" />
                Assign patron / coach
              </button>
            ) : null}
          </div>

          {activity.staff?.length ? (
            <ul className="divide-y divide-line-soft">
              {activity.staff.map((s) => (
                <li
                  key={s.id}
                  className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-deep">{s.fullName}</p>
                    <p className="text-xs text-muted">
                      {STAFF_ROLE_LABELS[s.role] || s.role}
                      {s.jobTitle ? ` · ${s.jobTitle}` : ""}
                    </p>
                  </div>
                  {activity.isCoordinator ? (
                    <button
                      type="button"
                      onClick={() =>
                        setConfirmState({
                          type: "remove-staff",
                          id: s.id,
                          title: `Remove ${s.fullName}?`,
                          description:
                            "They will no longer have patron or coach access to manage this activity.",
                        })
                      }
                      className="inline-flex min-h-9 items-center rounded-lg border border-line px-3 text-xs font-semibold text-error hover:bg-error-soft"
                    >
                      Remove
                    </button>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-6 text-center text-sm text-muted">
              No patrons or coaches assigned yet.
            </p>
          )}
        </section>
      ) : null}

      {activeTab === "sessions" ? (
        <section className="grid gap-6 lg:grid-cols-[0.95fr_1.05fr]">
          <div className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <CalendarDays
                  aria-hidden="true"
                  className="size-4 text-forest"
                />
                Practice sessions
              </h2>
              {activity.canManage ? (
                <button
                  type="button"
                  onClick={() => {
                    setSesTermId(defaultTermId);
                    setIsNewSessionOpen(true);
                  }}
                  className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3 text-xs font-bold text-on-forest hover:bg-forest-dark"
                >
                  <Plus aria-hidden="true" className="size-3.5" />
                  Schedule session
                </button>
              ) : null}
            </div>

            {activity.sessions?.length ? (
              <ul className="space-y-2.5">
                {activity.sessions.map((ses) => {
                  const isSelected = ses.id === effectiveSessionId;
                  return (
                    <li
                      key={ses.id}
                      className={cn(
                        "rounded-2xl border p-3.5 transition",
                        isSelected
                          ? "border-forest bg-mint/20"
                          : "border-line-soft bg-page",
                      )}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => setSelectedSessionId(ses.id)}
                          className="min-w-0 flex-1 text-left"
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-semibold tabular-nums text-deep">
                              {formatShortDate(ses.date)} · {ses.startTime}–
                              {ses.endTime}
                            </p>
                            {overlappingSessionIds.has(ses.id) ? (
                              <span
                                title="Overlaps with another session for this activity"
                                className="inline-flex items-center gap-1 text-[11px] font-semibold text-amber-700 dark:text-amber-300"
                              >
                                <AlertTriangle
                                  aria-hidden="true"
                                  className="size-3.5 shrink-0"
                                />
                                Time conflict
                              </span>
                            ) : null}
                          </div>
                          <p className="mt-0.5 text-xs text-muted">
                            {ses.venue}
                            {ses.notes ? ` · ${ses.notes}` : ""}
                          </p>
                          <p className="mt-1.5 text-xs tabular-nums text-muted">
                            Roll call:{" "}
                            {ses.attendanceSummary?.total
                              ? `${ses.attendanceSummary.present} present, ${ses.attendanceSummary.absent} absent`
                              : "Not marked yet"}
                          </p>
                        </button>
                        {activity.canManage ? (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                type: "delete-session",
                                id: ses.id,
                                title: "Delete practice session?",
                                description:
                                  "This deletes the scheduled session and any recorded attendance for this date.",
                              })
                            }
                            aria-label={`Delete session on ${ses.date}`}
                            className="grid size-8 shrink-0 place-items-center rounded-lg text-muted hover:bg-error-soft hover:text-error"
                          >
                            <Trash2 aria-hidden="true" className="size-3.5" />
                          </button>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <p className="py-8 text-center text-sm text-muted">
                No sessions scheduled yet.
              </p>
            )}
          </div>

          <div className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                  <ClipboardCheck
                    aria-hidden="true"
                    className="size-4 text-forest"
                  />
                  Session attendance register
                </h2>
                <p className="text-xs text-muted">
                  Kept separate from daily class attendance.
                </p>
              </div>
              {activity.canManage &&
              attendanceQuery.data?.roster?.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    const next = {};
                    for (const r of attendanceQuery.data.roster) {
                      next[r.studentId] = "PRESENT";
                    }
                    setAttendanceDraftBySession((prev) => ({
                      ...prev,
                      [effectiveSessionId]: next,
                    }));
                  }}
                  className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/20"
                >
                  <Check aria-hidden="true" className="size-3.5" />
                  Mark all present
                </button>
              ) : null}
            </div>

            {!effectiveSessionId ? (
              <p className="py-10 text-center text-sm text-muted">
                Select a practice session on the left to view or record
                attendance.
              </p>
            ) : attendanceQuery.isPending ? (
              <LoadingState label="Loading session roster…" />
            ) : attendanceQuery.isError ? (
              <RetryState
                label="Unable to load session attendance"
                onRetry={() => attendanceQuery.refetch()}
              />
            ) : attendanceQuery.data ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-line-soft bg-page px-4 py-3 text-xs">
                  <p className="font-semibold tabular-nums text-deep">
                    {formatShortDate(attendanceQuery.data.session.date)} ·{" "}
                    {attendanceQuery.data.session.startTime}–
                    {attendanceQuery.data.session.endTime} ·{" "}
                    {attendanceQuery.data.session.venue}
                  </p>
                  <p className="mt-1 tabular-nums text-muted">
                    Summary: {attendanceQuery.data.summary.present} Present ·{" "}
                    {attendanceQuery.data.summary.absent} Absent ·{" "}
                    {attendanceQuery.data.summary.excused} Excused (
                    {attendanceQuery.data.summary.rate}%)
                  </p>
                </div>

                {attendanceQuery.data.roster.length === 0 ? (
                  <p className="py-6 text-center text-sm text-muted">
                    No active members enrolled for this session’s term.
                  </p>
                ) : (
                  <>
                    <ul className="divide-y divide-line-soft">
                      {attendanceQuery.data.roster.map((row) => {
                        const current =
                          attendanceDraft[row.studentId] || "PRESENT";
                        return (
                          <li
                            key={row.studentId}
                            className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm"
                          >
                            <div className="min-w-0">
                              <p className="font-semibold text-deep">
                                {row.studentName}
                              </p>
                              <p className="text-xs tabular-nums text-muted">
                                {row.admissionNo || "—"} ·{" "}
                                {MEMBER_ROLE_LABELS[row.role] || row.role}
                              </p>
                            </div>
                            <div
                              role="group"
                              aria-label={`Attendance status for ${row.studentName}`}
                              className="inline-flex rounded-xl border border-line bg-page p-0.5"
                            >
                              {["PRESENT", "ABSENT", "EXCUSED"].map((st) => (
                                <button
                                  key={st}
                                  type="button"
                                  disabled={!activity.canManage}
                                  onClick={() =>
                                    setAttendanceDraftBySession((prev) => ({
                                      ...prev,
                                      [effectiveSessionId]: {
                                        ...(prev[effectiveSessionId] || {}),
                                        [row.studentId]: st,
                                      },
                                    }))
                                  }
                                  className={cn(
                                    "rounded-lg px-2.5 py-1 text-xs font-semibold transition",
                                    current === st
                                      ? st === "PRESENT"
                                        ? "bg-forest text-on-forest"
                                        : st === "ABSENT"
                                          ? "bg-error text-on-error"
                                          : "bg-deep text-surface"
                                      : "text-muted hover:text-deep",
                                  )}
                                >
                                  {ATTENDANCE_STATUS_LABELS[st]}
                                </button>
                              ))}
                            </div>
                          </li>
                        );
                      })}
                    </ul>

                    {activity.canManage ? (
                      <div className="flex justify-end border-t border-line-soft pt-3">
                        <button
                          type="button"
                          disabled={saveAttendanceMutation.isPending}
                          onClick={() => {
                            const records = attendanceQuery.data.roster.map(
                              (r) => ({
                                studentId: r.studentId,
                                status:
                                  attendanceDraft[r.studentId] || "PRESENT",
                              }),
                            );
                            saveAttendanceMutation.mutate({
                              sessionId: effectiveSessionId,
                              records,
                            });
                          }}
                          className="min-h-10 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-xs font-bold text-on-forest hover:bg-forest-dark disabled:opacity-50"
                        >
                          {saveAttendanceMutation.isPending
                            ? "Saving…"
                            : "Save attendance"}
                        </button>
                      </div>
                    ) : null}
                  </>
                )}
              </div>
            ) : null}
          </div>
        </section>
      ) : null}

      {activeTab === "events" ? (
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-base font-semibold text-deep">
                Events, fixtures & trips
              </h2>
              <p className="text-xs text-muted">
                Track matches, competitions, trips with guardian consent, and
                send email announcements.
              </p>
            </div>
            {activity.canManage ? (
              <button
                type="button"
                onClick={() => {
                  setEvtTermId(defaultTermId);
                  setIsNewEventOpen(true);
                }}
                className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3.5 text-xs font-bold text-on-forest hover:bg-forest-dark"
              >
                <Plus aria-hidden="true" className="size-4" />
                New event
              </button>
            ) : null}
          </div>

          {activity.events?.length ? (
            <div className="space-y-3">
              {activity.events.map((evt) => (
                <article
                  key={evt.id}
                  className="flex flex-col justify-between gap-4 rounded-2xl border border-line-soft bg-page p-4 lg:flex-row lg:items-center"
                >
                  <div className="min-w-0 space-y-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <h3 className="text-sm font-semibold text-deep">
                        {evt.title}
                      </h3>
                      <span className="text-xs text-muted">
                        · {EVENT_TYPE_LABELS[evt.type] || evt.type} ·{" "}
                        {EVENT_LEVEL_LABELS[evt.level] || evt.level}
                      </span>
                    </div>
                    <p className="text-xs tabular-nums text-muted">
                      {formatShortDate(evt.date)} · {evt.venue}
                      {evt.opponentOrHost
                        ? ` · Opponent/Host: ${evt.opponentOrHost}`
                        : ""}
                    </p>
                    <p className="text-xs tabular-nums text-muted">
                      Participants: {evt.participantSummary?.total || 0} (
                      {evt.participantSummary?.consented || 0} consent confirmed)
                      {evt.notifiedAt
                        ? ` · Notified ${formatShortDate(evt.notifiedAt)}`
                        : " · Not notified yet"}
                    </p>
                    {evt.result ? (
                      <p className="text-xs font-semibold text-forest">
                        Result: {evt.result}
                      </p>
                    ) : null}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setParticipantsModalEvent(evt)}
                      className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-soft"
                    >
                      Participants ({evt.participantSummary?.total || 0})
                    </button>

                    {activity.canManage ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setResultModalEvent(evt);
                            setResultDraft(evt.result || "");
                          }}
                          className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-deep hover:bg-soft"
                        >
                          Result
                        </button>
                        <button
                          type="button"
                          disabled={notifyEventMutation.isPending}
                          onClick={() => notifyEventMutation.mutate(evt.id)}
                          className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-forest hover:bg-mint/20 disabled:opacity-50"
                        >
                          <Bell aria-hidden="true" className="size-3.5" />
                          Notify
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setConfirmState({
                              type: "delete-event",
                              id: evt.id,
                              title: `Delete ${evt.title}?`,
                              description:
                                "This removes the event and its participant list.",
                            })
                          }
                          aria-label={`Delete ${evt.title}`}
                          className="grid size-9 place-items-center rounded-lg border border-line bg-surface text-muted hover:border-error/40 hover:bg-error-soft hover:text-error"
                        >
                          <Trash2 aria-hidden="true" className="size-3.5" />
                        </button>
                      </>
                    ) : null}
                  </div>
                </article>
              ))}
            </div>
          ) : (
            <p className="py-8 text-center text-sm text-muted">
              No fixtures, competitions, or trips recorded yet.
            </p>
          )}
        </section>
      ) : null}

      {activeTab === "achievements" ? (
        <section className="space-y-4 rounded-3xl border border-line bg-surface p-5 shadow-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <Award aria-hidden="true" className="size-4 text-forest" />
                Achievements & awards
              </h2>
              <p className="text-xs text-muted">
                Individual awards automatically feed student report cards and
                transcripts.
              </p>
            </div>
            {activity.canManage ? (
              <button
                type="button"
                onClick={() => {
                  setAchTermId(defaultTermId);
                  setIsNewAchievementOpen(true);
                }}
                className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-1.5 rounded-xl bg-forest px-3.5 text-xs font-bold text-on-forest hover:bg-forest-dark"
              >
                <Plus aria-hidden="true" className="size-4" />
                Record achievement
              </button>
            ) : null}
          </div>

          {activity.achievements?.length ? (
            <ul className="divide-y divide-line-soft">
              {activity.achievements.map((ach) => (
                <li
                  key={ach.id}
                  className="flex flex-wrap items-baseline justify-between gap-2 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-deep">{ach.title}</p>
                    <p className="mt-0.5 text-xs text-muted">
                      {ach.studentName || "Team award"} ·{" "}
                      {EVENT_LEVEL_LABELS[ach.level] || ach.level}
                      {ach.position ? ` · ${ach.position}` : ""}
                      {ach.termName ? ` · ${ach.termName}` : ""}
                    </p>
                    {ach.notes ? (
                      <p className="mt-1 text-xs text-muted">{ach.notes}</p>
                    ) : null}
                  </div>
                  <span className="text-xs tabular-nums text-muted">
                    {formatShortDate(ach.date)}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="py-8 text-center text-sm text-muted">
              No achievements recorded for this activity yet.
            </p>
          )}
        </section>
      ) : null}

      {isEditOpen ? (
        <EditActivityModal
          activity={activity}
          schoolId={schoolId}
          terms={terms}
          classes={classes}
          onClose={() => setIsEditOpen(false)}
          onSaved={invalidateAll}
        />
      ) : null}

      {isAddMemberOpen ? (
        <CocurricularModal
          icon={UserPlus}
          eyebrow="Roster enrollment"
          title="Add student member"
          subtitle="Only active, non-suspended enrolled students can join."
          maxWidth="max-w-xl"
          onClose={() => {
            setIsAddMemberOpen(false);
            setMemberStudentSearch("");
          }}
          footer={
            <CocurricularModalFooter
              hint={
                selectedAddMemberStudent ? (
                  <span>
                    Selected:{" "}
                    <strong className="font-semibold text-deep">
                      {selectedAddMemberStudent.fullName}
                    </strong>
                  </span>
                ) : (
                  <span>Select a student to continue</span>
                )
              }
            >
              <button
                type="button"
                onClick={() => {
                  setIsAddMemberOpen(false);
                  setMemberStudentSearch("");
                }}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="add-member-form"
                disabled={
                  !memberStudentId ||
                  !memberTermId ||
                  addMemberMutation.isPending
                }
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {addMemberMutation.isPending ? "Adding…" : "Add member"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <form
            id="add-member-form"
            onSubmit={(e) => {
              e.preventDefault();
              addMemberMutation.mutate({
                studentId: memberStudentId,
                termId: memberTermId,
                role: memberRole,
              });
            }}
            className="space-y-5"
          >
            <CocurricularModalSection title="Find student">
              <div className="grid gap-1.5">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Search student
                  <div className="relative flex items-center">
                    <Search
                      aria-hidden="true"
                      className="pointer-events-none absolute left-3.5 size-4 text-muted"
                    />
                    <input
                      type="search"
                      value={memberStudentSearch}
                      onChange={(e) => {
                        const nextSearch = e.target.value;
                        setMemberStudentSearch(nextSearch);
                        const q = nextSearch.trim().toLowerCase();
                        if (q) {
                          const matches = eligibleStudents.filter((s) =>
                            `${s.fullName || ""} ${s.admissionNo || ""}`
                              .toLowerCase()
                              .includes(q),
                          );
                          if (matches.length === 1) {
                            setMemberStudentId(matches[0].id);
                          } else if (
                            memberStudentId &&
                            !matches.some((m) => m.id === memberStudentId)
                          ) {
                            setMemberStudentId("");
                          }
                        }
                      }}
                      placeholder="Search by name or admission number…"
                      className={cn(
                        inputControlClass,
                        "pl-10",
                        memberStudentSearch ? "pr-9" : "",
                      )}
                    />
                    {memberStudentSearch ? (
                      <button
                        type="button"
                        onClick={() => setMemberStudentSearch("")}
                        aria-label="Clear student search"
                        className="absolute right-2 grid size-7 place-items-center rounded-lg text-muted transition hover:bg-soft hover:text-deep"
                      >
                        <X aria-hidden="true" className="size-3.5" />
                      </button>
                    ) : null}
                  </div>
                </label>
                <p className="text-[11px] tabular-nums text-muted">
                  {memberStudentSearch.trim()
                    ? `${filteredAddMemberStudents.length} of ${eligibleStudents.length} eligible student(s) match`
                    : `${eligibleStudents.length} eligible student(s) available`}
                </p>
              </div>

              <label className="grid gap-1.5 text-xs font-semibold text-deep">
                Student
                <select
                  value={memberStudentId}
                  onChange={(e) => setMemberStudentId(e.target.value)}
                  required
                  className={selectControlClass}
                >
                  <option value="">
                    {filteredAddMemberStudents.length === 0
                      ? "No matching students"
                      : "Select eligible student"}
                  </option>
                  {filteredAddMemberStudents.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.fullName} · {s.admissionNo || "No adm"}
                      {s.className ? ` · ${s.className}` : ""}
                    </option>
                  ))}
                </select>
              </label>

              {selectedAddMemberStudent ? (
                <div className="flex items-center justify-between gap-3 rounded-xl bg-mint-soft/75 px-3.5 py-2.5 text-xs">
                  <div className="min-w-0">
                    <p className="truncate font-semibold text-deep">
                      {selectedAddMemberStudent.fullName}
                    </p>
                    <p className="truncate tabular-nums text-muted">
                      {selectedAddMemberStudent.admissionNo || "No admission no"}
                      {selectedAddMemberStudent.className
                        ? ` · ${selectedAddMemberStudent.className}`
                        : ""}
                    </p>
                  </div>
                  <span className="shrink-0 text-[11px] font-semibold text-forest">
                    Eligible
                  </span>
                </div>
              ) : null}
            </CocurricularModalSection>

            <CocurricularModalSection divided title="Enrollment terms & role">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Term
                  <select
                    value={memberTermId}
                    onChange={(e) => setMemberTermId(e.target.value)}
                    required
                    className={selectControlClass}
                  >
                    <option value="">Select term</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Member role
                  <select
                    value={memberRole}
                    onChange={(e) => setMemberRole(e.target.value)}
                    className={selectControlClass}
                  >
                    {Object.entries(MEMBER_ROLE_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <p className="text-[11px] text-muted">
                {MEMBER_ROLE_HINTS[memberRole]}
              </p>
            </CocurricularModalSection>
          </form>
        </CocurricularModal>
      ) : null}

      {isBulkAddOpen ? (
        <CocurricularModal
          icon={Users}
          eyebrow="Batch enrollment"
          title="Bulk add by class or stream"
          subtitle="Enrolls active, non-suspended students matching the chosen cohort who are not yet registered for the term."
          maxWidth="max-w-xl"
          onClose={() => setIsBulkAddOpen(false)}
          footer={
            <CocurricularModalFooter
              hint={
                bulkClassId ? (
                  <span className="tabular-nums">
                    {bulkEligiblePreviewCount} eligible student
                    {bulkEligiblePreviewCount === 1 ? "" : "s"} in cohort
                  </span>
                ) : (
                  <span>Choose a class to preview cohort size</span>
                )
              }
            >
              <button
                type="button"
                onClick={() => setIsBulkAddOpen(false)}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="bulk-add-form"
                disabled={
                  !bulkTermId ||
                  (!bulkClassId && !bulkStreamId) ||
                  bulkAddMutation.isPending
                }
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {bulkAddMutation.isPending ? "Enrolling…" : "Enroll class"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <form
            id="bulk-add-form"
            onSubmit={(e) => {
              e.preventDefault();
              bulkAddMutation.mutate({
                termId: bulkTermId,
                ...(bulkClassId ? { classLevelId: bulkClassId } : {}),
                ...(bulkStreamId ? { streamId: bulkStreamId } : {}),
                role: bulkRole,
              });
            }}
            className="space-y-5"
          >
            <CocurricularModalSection title="Target cohort">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Class
                  <select
                    value={bulkClassId}
                    onChange={(e) => {
                      setBulkClassId(e.target.value);
                      setBulkStreamId("");
                    }}
                    required
                    className={selectControlClass}
                  >
                    <option value="">Select class</option>
                    {classes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Stream (optional)
                  <select
                    value={bulkStreamId}
                    onChange={(e) => setBulkStreamId(e.target.value)}
                    disabled={!bulkClassId}
                    className={selectControlClass}
                  >
                    <option value="">All streams in class</option>
                    {bulkStreams.map((st) => (
                      <option key={st.id} value={st.id}>
                        {st.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </CocurricularModalSection>

            <CocurricularModalSection
              divided
              title="Enrollment settings"
              description="Students already enrolled in this term are automatically skipped."
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Term
                  <select
                    value={bulkTermId}
                    onChange={(e) => setBulkTermId(e.target.value)}
                    required
                    className={selectControlClass}
                  >
                    <option value="">Select term</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Role
                  <select
                    value={bulkRole}
                    onChange={(e) => setBulkRole(e.target.value)}
                    className={selectControlClass}
                  >
                    {Object.entries(MEMBER_ROLE_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </CocurricularModalSection>
          </form>
        </CocurricularModal>
      ) : null}

      {isAssignStaffOpen ? (
        <CocurricularModal
          icon={UserCheck}
          eyebrow="Staff leadership"
          title="Assign patron or coach"
          subtitle="Assigned teachers or staff can take session attendance and manage this activity."
          maxWidth="max-w-lg"
          onClose={() => setIsAssignStaffOpen(false)}
          footer={
            <CocurricularModalFooter
              hint={<span>Grants activity management & roll-call access</span>}
            >
              <button
                type="button"
                onClick={() => setIsAssignStaffOpen(false)}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="assign-staff-form"
                disabled={!staffCandidateKey || assignStaffMutation.isPending}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {assignStaffMutation.isPending ? "Assigning…" : "Assign"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <form
            id="assign-staff-form"
            onSubmit={(e) => {
              e.preventDefault();
              const chosen = staffCandidates.find(
                (c) => c.id === staffCandidateKey,
              );
              if (!chosen) return;
              assignStaffMutation.mutate({
                ...(chosen.teacherId ? { teacherId: chosen.teacherId } : {}),
                ...(chosen.staffId ? { staffId: chosen.staffId } : {}),
                role: staffRole,
              });
            }}
            className="space-y-5"
          >
            <CocurricularModalSection title="Select staff member">
              <label className="grid gap-1.5 text-xs font-semibold text-deep">
                Teacher or staff member
                <select
                  value={staffCandidateKey}
                  onChange={(e) => setStaffCandidateKey(e.target.value)}
                  required
                  className={selectControlClass}
                >
                  <option value="">Select staff or teacher</option>
                  {staffCandidates.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.fullName} · {c.subtitle}
                    </option>
                  ))}
                </select>
              </label>
            </CocurricularModalSection>

            <CocurricularModalSection divided title="Responsibility role">
              <label className="grid gap-1.5 text-xs font-semibold text-deep">
                Role
                <select
                  value={staffRole}
                  onChange={(e) => setStaffRole(e.target.value)}
                  className={selectControlClass}
                >
                  {Object.entries(STAFF_ROLE_LABELS).map(([val, lbl]) => (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  ))}
                </select>
              </label>
              <p className="text-[11px] text-muted">
                {STAFF_ROLE_HINTS[staffRole]}
              </p>
            </CocurricularModalSection>
          </form>
        </CocurricularModal>
      ) : null}

      {isNewSessionOpen ? (
        <CocurricularModal
          icon={CalendarDays}
          eyebrow="Practice schedule"
          title="Schedule practice session"
          subtitle="Schedule a practice or meeting. Overlapping sessions trigger a non-blocking notice."
          maxWidth="max-w-xl"
          onClose={() => setIsNewSessionOpen(false)}
          footer={
            <CocurricularModalFooter
              hint={
                formatSessionDuration(sesStartTime, sesEndTime) ? (
                  <span className="inline-flex items-center gap-1.5 tabular-nums">
                    <Clock aria-hidden="true" className="size-3.5 text-forest" />
                    Duration: {formatSessionDuration(sesStartTime, sesEndTime)}
                  </span>
                ) : null
              }
            >
              <button
                type="button"
                onClick={() => setIsNewSessionOpen(false)}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="new-session-form"
                disabled={
                  createSessionMutation.isPending ||
                  Boolean(
                    sesStartTime && sesEndTime && sesStartTime >= sesEndTime,
                  )
                }
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {createSessionMutation.isPending
                  ? "Saving…"
                  : "Schedule session"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <form
            id="new-session-form"
            onSubmit={(e) => {
              e.preventDefault();
              createSessionMutation.mutate({
                termId: sesTermId || null,
                date: sesDate,
                startTime: sesStartTime,
                endTime: sesEndTime,
                venue: sesVenue.trim(),
                notes: sesNotes.trim() || null,
              });
            }}
            className="space-y-5"
          >
            <CocurricularModalSection title="Date & time window">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Term
                  <select
                    value={sesTermId}
                    onChange={(e) => setSesTermId(e.target.value)}
                    className={selectControlClass}
                  >
                    <option value="">General / unassigned</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Date
                  <input
                    type="date"
                    value={sesDate}
                    onChange={(e) => setSesDate(e.target.value)}
                    required
                    className={cn(inputControlClass, "tabular-nums")}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  <span className="inline-flex items-center gap-1.5">
                    Start time
                    {conflictingActivitySessions.length > 0 ? (
                      <AlertTriangle
                        aria-hidden="true"
                        className="size-3.5 text-amber-600 dark:text-amber-300"
                      />
                    ) : null}
                  </span>
                  <input
                    type="time"
                    value={sesStartTime}
                    onChange={(e) => setSesStartTime(e.target.value)}
                    required
                    aria-invalid={
                      conflictingActivitySessions.length > 0
                        ? "true"
                        : undefined
                    }
                    className={cn(
                      inputControlClass,
                      "tabular-nums",
                      conflictingActivitySessions.length > 0 &&
                        "border-amber-500/70 focus:border-amber-600 focus:ring-amber-500/20",
                    )}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  <span className="inline-flex items-center gap-1.5">
                    End time
                    {conflictingActivitySessions.length > 0 ? (
                      <AlertTriangle
                        aria-hidden="true"
                        className="size-3.5 text-amber-600 dark:text-amber-300"
                      />
                    ) : null}
                  </span>
                  <input
                    type="time"
                    value={sesEndTime}
                    onChange={(e) => setSesEndTime(e.target.value)}
                    required
                    aria-invalid={
                      conflictingActivitySessions.length > 0
                        ? "true"
                        : undefined
                    }
                    className={cn(
                      inputControlClass,
                      "tabular-nums",
                      conflictingActivitySessions.length > 0 &&
                        "border-amber-500/70 focus:border-amber-600 focus:ring-amber-500/20",
                    )}
                  />
                </label>
              </div>

              {sesStartTime && sesEndTime && sesStartTime >= sesEndTime ? (
                <p
                  role="alert"
                  className="rounded-xl border border-error-border bg-error-soft px-3.5 py-2.5 text-xs font-medium text-error"
                >
                  End time must be after start time.
                </p>
              ) : null}

              {conflictingActivitySessions.length > 0 ? (
                <div
                  role="status"
                  className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-warning-soft/80 px-3.5 py-3 text-xs text-amber-950 dark:text-amber-200"
                >
                  <AlertTriangle
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-300"
                  />
                  <div className="space-y-1">
                    <p className="font-semibold">
                      Time conflict with existing session
                      {conflictingActivitySessions.length > 1 ? "s" : ""} for
                      this activity
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4 tabular-nums">
                      {conflictingActivitySessions.map((ses) => (
                        <li key={ses.id}>
                          {formatShortDate(ses.date)} · {ses.startTime}–
                          {ses.endTime}
                          {ses.venue ? ` · ${ses.venue}` : ""}
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>
              ) : null}
            </CocurricularModalSection>

            <CocurricularModalSection divided title="Location & notes">
              <div className="grid gap-4">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Venue
                  <input
                    type="text"
                    value={sesVenue}
                    onChange={(e) => setSesVenue(e.target.value)}
                    placeholder="e.g. Main Sports Pitch"
                    required
                    className={inputControlClass}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Notes (optional)
                  <input
                    type="text"
                    value={sesNotes}
                    onChange={(e) => setSesNotes(e.target.value)}
                    placeholder="e.g. Fitness drills and tactical review"
                    className={inputControlClass}
                  />
                </label>
              </div>
            </CocurricularModalSection>
          </form>
        </CocurricularModal>
      ) : null}

      {isNewEventOpen ? (
        <CocurricularModal
          icon={Trophy}
          eyebrow="Events & fixtures"
          title="New event or fixture"
          subtitle="Record an upcoming match, competition, trip, or performance."
          onClose={() => setIsNewEventOpen(false)}
          footer={
            <CocurricularModalFooter
              hint={
                <span>
                  {evtNotify
                    ? "Email announcement will be sent on save"
                    : "Saved without sending email notice"}
                </span>
              }
            >
              <button
                type="button"
                onClick={() => setIsNewEventOpen(false)}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="new-event-form"
                disabled={createEventMutation.isPending}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {createEventMutation.isPending ? "Creating…" : "Create event"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <form
            id="new-event-form"
            onSubmit={(e) => {
              e.preventDefault();
              createEventMutation.mutate({
                termId: evtTermId || null,
                title: evtTitle.trim(),
                type: evtType,
                level: evtLevel,
                date: evtDate,
                venue: evtVenue.trim(),
                opponentOrHost: evtOpponent.trim() || null,
                notes: evtNotes.trim() || null,
                notify: evtNotify,
              });
            }}
            className="space-y-5"
          >
            <CocurricularModalSection title="Event overview">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep sm:col-span-2">
                  Event title
                  <input
                    type="text"
                    value={evtTitle}
                    onChange={(e) => setEvtTitle(e.target.value)}
                    required
                    placeholder="e.g. Regional Science & Robotics Trip"
                    className={inputControlClass}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Type
                  <select
                    value={evtType}
                    onChange={(e) => setEvtType(e.target.value)}
                    className={selectControlClass}
                  >
                    {Object.entries(EVENT_TYPE_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Level
                  <select
                    value={evtLevel}
                    onChange={(e) => setEvtLevel(e.target.value)}
                    className={selectControlClass}
                  >
                    {Object.entries(EVENT_LEVEL_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </CocurricularModalSection>

            <CocurricularModalSection divided title="Schedule & venue">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Date
                  <input
                    type="date"
                    value={evtDate}
                    onChange={(e) => setEvtDate(e.target.value)}
                    required
                    className={cn(inputControlClass, "tabular-nums")}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Term
                  <select
                    value={evtTermId}
                    onChange={(e) => setEvtTermId(e.target.value)}
                    className={selectControlClass}
                  >
                    <option value="">General</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Venue
                  <input
                    type="text"
                    value={evtVenue}
                    onChange={(e) => setEvtVenue(e.target.value)}
                    required
                    placeholder="e.g. Nyayo Stadium"
                    className={inputControlClass}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Opponent / host (optional)
                  <input
                    type="text"
                    value={evtOpponent}
                    onChange={(e) => setEvtOpponent(e.target.value)}
                    placeholder="e.g. Nairobi School"
                    className={inputControlClass}
                  />
                </label>
              </div>
            </CocurricularModalSection>

            <CocurricularModalSection divided title="Trip details & notice">
              <label className="grid gap-1.5 text-xs font-semibold text-deep">
                Notes / trip details (optional)
                <textarea
                  value={evtNotes}
                  onChange={(e) => setEvtNotes(e.target.value)}
                  rows={2}
                  placeholder="Departure time, kit requirements, or consent reminders."
                  className={textareaControlClass}
                />
              </label>
              <label
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-xs transition",
                  evtNotify
                    ? "border-forest bg-mint-soft text-deep"
                    : "border-line bg-surface text-deep hover:border-line-strong",
                )}
              >
                <span className="font-semibold">
                  Send email event notice to active members and parents
                </span>
                <input
                  type="checkbox"
                  checked={evtNotify}
                  onChange={(e) => setEvtNotify(e.target.checked)}
                  className="size-4 shrink-0 accent-forest"
                />
              </label>
            </CocurricularModalSection>
          </form>
        </CocurricularModal>
      ) : null}

      {participantsModalEvent ? (
        <EventParticipantsModal
          event={participantsModalEvent}
          schoolId={schoolId}
          eligibleStudents={eligibleStudents}
          canManage={activity.canManage}
          onClose={() => setParticipantsModalEvent(null)}
          onChanged={invalidateAll}
        />
      ) : null}

      {resultModalEvent ? (
        <CocurricularModal
          icon={Trophy}
          eyebrow="Event outcome"
          title={`Record result · ${resultModalEvent.title}`}
          subtitle={`${EVENT_TYPE_LABELS[resultModalEvent.type] || resultModalEvent.type} · ${formatShortDate(resultModalEvent.date)} · ${resultModalEvent.venue}`}
          onClose={() => setResultModalEvent(null)}
          maxWidth="max-w-lg"
          footer={
            <CocurricularModalFooter>
              <button
                type="button"
                onClick={() => setResultModalEvent(null)}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={updateEventResultMutation.isPending}
                onClick={() =>
                  updateEventResultMutation.mutate({
                    eventId: resultModalEvent.id,
                    result: resultDraft.trim() || null,
                  })
                }
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {updateEventResultMutation.isPending
                  ? "Saving…"
                  : "Save result"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <div className="space-y-4">
            {resultModalEvent.opponentOrHost ? (
              <p className="text-xs text-muted">
                Opponent / host:{" "}
                <span className="font-semibold text-deep">
                  {resultModalEvent.opponentOrHost}
                </span>
              </p>
            ) : null}
            <label className="grid gap-1.5 text-xs font-semibold text-deep">
              Outcome / score / placement
              <input
                type="text"
                value={resultDraft}
                onChange={(e) => setResultDraft(e.target.value)}
                placeholder="e.g. Won 3–1 or 2nd Place Overall"
                className={inputControlClass}
              />
            </label>
          </div>
        </CocurricularModal>
      ) : null}

      {isNewAchievementOpen ? (
        <CocurricularModal
          icon={Award}
          eyebrow="Awards & recognition"
          title="Record achievement"
          subtitle="Assign an award to an individual student or leave Recipient blank for a team award."
          onClose={() => setIsNewAchievementOpen(false)}
          footer={
            <CocurricularModalFooter
              hint={
                <span>
                  {achStudentId
                    ? "Recorded as an individual student award"
                    : "Recorded as a team / activity award"}
                </span>
              }
            >
              <button
                type="button"
                onClick={() => setIsNewAchievementOpen(false)}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none sm:min-h-10"
              >
                Cancel
              </button>
              <button
                type="submit"
                form="new-achievement-form"
                disabled={createAchievementMutation.isPending}
                className="min-h-11 whitespace-nowrap shrink-0 rounded-xl bg-forest px-5 text-sm font-semibold text-on-forest transition hover:bg-forest-dark focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none disabled:opacity-50 sm:min-h-10"
              >
                {createAchievementMutation.isPending ? "Saving…" : "Save award"}
              </button>
            </CocurricularModalFooter>
          }
        >
          <form
            id="new-achievement-form"
            onSubmit={(e) => {
              e.preventDefault();
              createAchievementMutation.mutate({
                title: achTitle.trim(),
                level: achLevel,
                position: achPosition.trim() || null,
                date: achDate,
                termId: achTermId || null,
                eventId: achEventId || null,
                studentId: achStudentId || null,
                notes: achNotes.trim() || null,
              });
            }}
            className="space-y-5"
          >
            <CocurricularModalSection title="Award details">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep sm:col-span-2">
                  Award title
                  <input
                    type="text"
                    value={achTitle}
                    onChange={(e) => setAchTitle(e.target.value)}
                    required
                    placeholder="e.g. Best Autonomous Robot Design"
                    className={inputControlClass}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Position / medal (optional)
                  <input
                    type="text"
                    value={achPosition}
                    onChange={(e) => setAchPosition(e.target.value)}
                    placeholder="e.g. Gold Medal, 1st Place"
                    className={inputControlClass}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Level
                  <select
                    value={achLevel}
                    onChange={(e) => setAchLevel(e.target.value)}
                    className={selectControlClass}
                  >
                    {Object.entries(EVENT_LEVEL_LABELS).map(([val, lbl]) => (
                      <option key={val} value={val}>
                        {lbl}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Date
                  <input
                    type="date"
                    value={achDate}
                    onChange={(e) => setAchDate(e.target.value)}
                    required
                    className={cn(inputControlClass, "tabular-nums")}
                  />
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Term
                  <select
                    value={achTermId}
                    onChange={(e) => setAchTermId(e.target.value)}
                    className={selectControlClass}
                  >
                    <option value="">Optional</option>
                    {terms.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.name}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </CocurricularModalSection>

            <CocurricularModalSection divided title="Recipient & context">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Recipient (optional)
                  <select
                    value={achStudentId}
                    onChange={(e) => setAchStudentId(e.target.value)}
                    className={selectControlClass}
                  >
                    <option value="">Team / activity award</option>
                    {eligibleStudents.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep">
                  Linked event (optional)
                  <select
                    value={achEventId}
                    onChange={(e) => setAchEventId(e.target.value)}
                    className={selectControlClass}
                  >
                    <option value="">None</option>
                    {(activity.events || []).map((ev) => (
                      <option key={ev.id} value={ev.id}>
                        {ev.title}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="grid gap-1.5 text-xs font-semibold text-deep sm:col-span-2">
                  Notes (optional)
                  <input
                    type="text"
                    value={achNotes}
                    onChange={(e) => setAchNotes(e.target.value)}
                    placeholder="Citation, judges' remarks, or trophy reference."
                    className={inputControlClass}
                  />
                </label>
              </div>
            </CocurricularModalSection>
          </form>
        </CocurricularModal>
      ) : null}

      {confirmState ? (
        <ConfirmationDialog
          title={confirmState.title}
          description={confirmState.description}
          confirmLabel="Confirm"
          isDestructive
          isPending={
            withdrawMemberMutation.isPending ||
            removeStaffMutation.isPending ||
            deleteSessionMutation.isPending ||
            deleteEventMutation.isPending
          }
          onConfirm={() => {
            if (confirmState.type === "withdraw-member") {
              withdrawMemberMutation.mutate(confirmState.id);
            } else if (confirmState.type === "remove-staff") {
              removeStaffMutation.mutate(confirmState.id);
            } else if (confirmState.type === "delete-session") {
              deleteSessionMutation.mutate(confirmState.id);
            } else if (confirmState.type === "delete-event") {
              deleteEventMutation.mutate(confirmState.id);
            }
          }}
          onCancel={() => setConfirmState(null)}
        />
      ) : null}
    </PageContainer>
  );
}

export default ActivityDetailPage;
