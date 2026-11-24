import { useState } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BadgeCheck,
  CalendarClock,
  LogOut,
  ShieldAlert,
  Tag,
  UserCheck,
  UserPlus,
  Users,
} from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  addToBlacklist,
  checkInVisit,
  checkOutVisit,
  createPickup,
  createStudentGuardian,
  createVisitPurpose,
  createVisitor,
  denyVisit,
  listStudentGuardians,
  preRegisterVisit,
  searchVisitors,
  updateStudentGuardian,
  updateVisitPurpose,
  updateVisitor,
  walkInCheckIn,
} from "../../lib/visitorsApi.js";
import {
  VisitorModal,
  VisitorModalFooter,
  VisitorModalSection,
} from "./VisitorModal.jsx";
import {
  PICKUP_REASON_LABELS,
  VISITOR_ID_TYPE_LABELS,
  inputControlClass,
  selectControlClass,
  textareaControlClass,
  toLocalDateTimeInput,
  visitorQueryKeys,
} from "./visitorConstants.js";

function FieldLabel({ htmlFor, label, required = false, children, hint = "" }) {
  return (
    <div>
      <label
        htmlFor={htmlFor}
        className="mb-1.5 block text-xs font-semibold text-deep"
      >
        {label}
        {required ? <span className="ml-0.5 text-error">*</span> : null}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function ModalSecondaryButton({ onClick, disabled = false, children = "Cancel" }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-3 focus-visible:ring-forest/20 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 sm:h-10 sm:w-auto"
    >
      {children}
    </button>
  );
}

export function WalkInOrPreRegisterModal({
  mode = "walk-in",
  schoolId,
  actor,
  purposes = [],
  hosts = [],
  students = [],
  initialVisitor = null,
  onClose,
  onCompleted,
}) {
  const isPreRegister = mode === "pre-register";
  const isTeacher = actor?.role === "TEACHER";
  const activePurposes = purposes.filter((p) => p.isActive !== false);

  const [visitorMode, setVisitorMode] = useState(
    initialVisitor ? "existing" : "new",
  );
  const [lookupTerm, setLookupTerm] = useState("");
  const [selectedVisitorId, setSelectedVisitorId] = useState(
    initialVisitor?.id || "",
  );
  const [fullName, setFullName] = useState("");
  const [idType, setIdType] = useState("NATIONAL_ID");
  const [idNumber, setIdNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [email, setEmail] = useState("");
  const [company, setCompany] = useState("");

  const [purposeId, setPurposeId] = useState(activePurposes[0]?.id || "");
  const [hostType, setHostType] = useState("STAFF");
  const [hostStaffId, setHostStaffId] = useState(
    isTeacher ? actor?.id || "" : hosts[0]?.id || "",
  );
  const [hostStudentId, setHostStudentId] = useState(students[0]?.id || "");
  const [expectedAt, setExpectedAt] = useState(() => toLocalDateTimeInput());
  const [badgeNumber, setBadgeNumber] = useState("");
  const [vehiclePlate, setVehiclePlate] = useState("");
  const [itemsDeclared, setItemsDeclared] = useState("");
  const [notes, setNotes] = useState("");

  const lookupQuery = useQuery({
    queryKey: visitorQueryKeys.directory(schoolId, { lookupTerm }),
    queryFn: ({ signal }) =>
      searchVisitors(
        { schoolId, search: lookupTerm, page: 1, pageSize: 12 },
        { signal },
      ),
    enabled: Boolean(schoolId) && visitorMode === "existing",
  });

  const matchedVisitors = lookupQuery.data?.visitors || [];
  const selectedVisitor =
    initialVisitor?.id === selectedVisitorId
      ? initialVisitor
      : matchedVisitors.find((v) => v.id === selectedVisitorId) || null;

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        schoolId,
        purposeId,
        hostStaffId: hostType === "STAFF" && hostStaffId ? hostStaffId : null,
        hostStudentId:
          hostType === "STUDENT" && hostStudentId ? hostStudentId : null,
        vehiclePlate: vehiclePlate.trim() || null,
        itemsDeclared: itemsDeclared.trim() || null,
        notes: notes.trim() || null,
        ...(visitorMode === "existing"
          ? { visitorId: selectedVisitorId }
          : {
              fullName: fullName.trim(),
              idType,
              idNumber: idNumber.trim(),
              phone: phone.trim(),
              email: email.trim() || null,
              company: company.trim() || null,
            }),
      };

      if (isPreRegister) {
        return preRegisterVisit({
          ...payload,
          expectedAt: new Date(expectedAt).toISOString(),
        });
      }
      return walkInCheckIn({
        ...payload,
        badgeNumber: badgeNumber.trim() || null,
      });
    },
    onSuccess: () => {
      notifySuccess(
        isPreRegister
          ? "Visitor pre-registered for scheduled arrival."
          : "Visitor checked in and badge assigned.",
      );
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  const canSubmit =
    Boolean(purposeId) &&
    (!isPreRegister || Boolean(expectedAt)) &&
    (visitorMode === "existing"
      ? Boolean(selectedVisitorId)
      : fullName.trim().length >= 2 &&
        idNumber.trim().length >= 3 &&
        phone.trim().length >= 7);

  return (
    <VisitorModal
      icon={isPreRegister ? CalendarClock : UserPlus}
      eyebrow={isPreRegister ? "Expected arrival" : "Gate reception"}
      title={isPreRegister ? "Pre-register a visitor" : "Walk-in check-in"}
      subtitle={
        isPreRegister
          ? "Schedule an expected guest so gate staff can confirm and issue a badge on arrival."
          : "Verify ID details, assign a host, and issue a visitor pass immediately."
      }
      onClose={onClose}
      footer={
        <VisitorModalFooter
          hint={
            selectedVisitor?.isBlacklisted
              ? "Warning: this visitor is flagged on the school watchlist."
              : null
          }
        >
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="visit-entry-form"
            disabled={!canSubmit || mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending
              ? isPreRegister
                ? "Scheduling…"
                : "Checking in…"
              : isPreRegister
                ? "Schedule visit"
                : "Check in visitor"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="visit-entry-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
        className="space-y-5"
      >
        <VisitorModalSection
          title="Visitor identity"
          description="Use an existing profile or register a first-time guest."
          action={
            <div className="inline-flex rounded-xl border border-line bg-page p-0.5">
              <button
                type="button"
                onClick={() => setVisitorMode("new")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  visitorMode === "new"
                    ? "bg-surface text-deep shadow-xs"
                    : "text-muted hover:text-deep"
                }`}
              >
                New / ID entry
              </button>
              <button
                type="button"
                onClick={() => setVisitorMode("existing")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  visitorMode === "existing"
                    ? "bg-surface text-deep shadow-xs"
                    : "text-muted hover:text-deep"
                }`}
              >
                Returning guest
              </button>
            </div>
          }
        >
          {visitorMode === "existing" ? (
            <div className="space-y-3">
              <FieldLabel
                htmlFor="visitor-lookup-search"
                label="Search returning visitors"
              >
                <input
                  id="visitor-lookup-search"
                  type="search"
                  value={lookupTerm}
                  onChange={(e) => setLookupTerm(e.target.value)}
                  placeholder="Name, phone, ID number, or organization…"
                  className={inputControlClass}
                />
              </FieldLabel>
              <FieldLabel
                htmlFor="visitor-lookup-select"
                label="Select visitor"
                required
              >
                <select
                  id="visitor-lookup-select"
                  value={selectedVisitorId}
                  onChange={(e) => setSelectedVisitorId(e.target.value)}
                  className={selectControlClass}
                >
                  <option value="">Choose a visitor profile…</option>
                  {initialVisitor &&
                  !matchedVisitors.some((v) => v.id === initialVisitor.id) ? (
                    <option value={initialVisitor.id}>
                      {initialVisitor.fullName} ·{" "}
                      {initialVisitor.maskedIdNumber || initialVisitor.idNumber}
                    </option>
                  ) : null}
                  {matchedVisitors.map((visitor) => (
                    <option key={visitor.id} value={visitor.id}>
                      {visitor.fullName} ·{" "}
                      {visitor.maskedIdNumber || visitor.idNumber}
                      {visitor.isBlacklisted ? " (WATCHLIST)" : ""}
                    </option>
                  ))}
                </select>
              </FieldLabel>
              {selectedVisitor?.isBlacklisted ? (
                <div className="flex items-start gap-2.5 rounded-xl border border-error/30 bg-error-soft px-3.5 py-2.5 text-xs text-error">
                  <ShieldAlert
                    aria-hidden="true"
                    className="mt-0.5 size-4 shrink-0"
                  />
                  <span>
                    This visitor is currently on the school watchlist. Gate
                    entry will be blocked by policy.
                  </span>
                </div>
              ) : null}
            </div>
          ) : (
            <div className="grid gap-3.5 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="visitor-fullname" label="Full name" required>
                  <input
                    id="visitor-fullname"
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="e.g. Samuel Njoroge"
                    className={inputControlClass}
                  />
                </FieldLabel>
              </div>
              <FieldLabel htmlFor="visitor-id-type" label="ID document" required>
                <select
                  id="visitor-id-type"
                  value={idType}
                  onChange={(e) => setIdType(e.target.value)}
                  className={selectControlClass}
                >
                  {Object.entries(VISITOR_ID_TYPE_LABELS).map(([val, label]) => (
                    <option key={val} value={val}>
                      {label}
                    </option>
                  ))}
                </select>
              </FieldLabel>
              <FieldLabel htmlFor="visitor-id-number" label="ID number" required>
                <input
                  id="visitor-id-number"
                  type="text"
                  required
                  value={idNumber}
                  onChange={(e) => setIdNumber(e.target.value)}
                  placeholder="National ID / Passport"
                  className={inputControlClass}
                />
              </FieldLabel>
              <FieldLabel htmlFor="visitor-phone" label="Phone number" required>
                <input
                  id="visitor-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+2547..."
                  className={inputControlClass}
                />
              </FieldLabel>
              <FieldLabel htmlFor="visitor-company" label="Organization / company">
                <input
                  id="visitor-company"
                  type="text"
                  value={company}
                  onChange={(e) => setCompany(e.target.value)}
                  placeholder="Optional"
                  className={inputControlClass}
                />
              </FieldLabel>
              <div className="sm:col-span-2">
                <FieldLabel htmlFor="visitor-email" label="Email address">
                  <input
                    id="visitor-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="Optional"
                    className={inputControlClass}
                  />
                </FieldLabel>
              </div>
            </div>
          )}
        </VisitorModalSection>

        <VisitorModalSection
          divided
          title="Visit details"
          description="Specify who the visitor is meeting and their reason for entry."
        >
          <div className="grid gap-3.5 sm:grid-cols-2">
            <FieldLabel htmlFor="visit-purpose" label="Purpose of visit" required>
              <select
                id="visit-purpose"
                value={purposeId}
                onChange={(e) => setPurposeId(e.target.value)}
                className={selectControlClass}
              >
                {activePurposes.map((purpose) => (
                  <option key={purpose.id} value={purpose.id}>
                    {purpose.label}
                  </option>
                ))}
              </select>
            </FieldLabel>

            {isPreRegister ? (
              <FieldLabel
                htmlFor="visit-expected-at"
                label="Expected arrival"
                required
              >
                <input
                  id="visit-expected-at"
                  type="datetime-local"
                  required
                  value={expectedAt}
                  onChange={(e) => setExpectedAt(e.target.value)}
                  className={inputControlClass}
                />
              </FieldLabel>
            ) : (
              <FieldLabel
                htmlFor="visit-badge"
                label="Badge number override"
                hint="Leave blank to auto-assign next badge."
              >
                <input
                  id="visit-badge"
                  type="text"
                  value={badgeNumber}
                  onChange={(e) => setBadgeNumber(e.target.value)}
                  placeholder="Auto-assigned"
                  className={inputControlClass}
                />
              </FieldLabel>
            )}

            <FieldLabel htmlFor="visit-host-type" label="Visiting">
              <select
                id="visit-host-type"
                value={hostType}
                disabled={isTeacher}
                onChange={(e) => setHostType(e.target.value)}
                className={selectControlClass}
              >
                <option value="STAFF">Staff / Teacher host</option>
                <option value="STUDENT">Student</option>
                <option value="GENERAL">General reception / no host</option>
              </select>
            </FieldLabel>

            {hostType === "STAFF" ? (
              <FieldLabel htmlFor="visit-host-staff" label="Staff host">
                <select
                  id="visit-host-staff"
                  value={hostStaffId}
                  disabled={isTeacher}
                  onChange={(e) => setHostStaffId(e.target.value)}
                  className={selectControlClass}
                >
                  <option value="">Select host…</option>
                  {hosts.map((host) => (
                    <option key={host.id} value={host.id}>
                      {host.fullName} ({host.role})
                    </option>
                  ))}
                </select>
              </FieldLabel>
            ) : hostType === "STUDENT" ? (
              <FieldLabel htmlFor="visit-host-student" label="Student">
                <select
                  id="visit-host-student"
                  value={hostStudentId}
                  onChange={(e) => setHostStudentId(e.target.value)}
                  className={selectControlClass}
                >
                  <option value="">Select student…</option>
                  {students.map((student) => (
                    <option key={student.id} value={student.id}>
                      {student.fullName}
                      {student.admissionNo ? ` · ${student.admissionNo}` : ""}
                    </option>
                  ))}
                </select>
              </FieldLabel>
            ) : null}

            <FieldLabel htmlFor="visit-vehicle" label="Vehicle registration">
              <input
                id="visit-vehicle"
                type="text"
                value={vehiclePlate}
                onChange={(e) => setVehiclePlate(e.target.value)}
                placeholder="e.g. KDA 402B"
                className={inputControlClass}
              />
            </FieldLabel>

            <FieldLabel htmlFor="visit-items" label="Items declared">
              <input
                id="visit-items"
                type="text"
                value={itemsDeclared}
                onChange={(e) => setItemsDeclared(e.target.value)}
                placeholder="Laptop, toolbox, parcel…"
                className={inputControlClass}
              />
            </FieldLabel>

            <div className="sm:col-span-2">
              <FieldLabel htmlFor="visit-notes" label="Gate notes">
                <textarea
                  id="visit-notes"
                  rows={2}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Optional check-in or escort notes…"
                  className={textareaControlClass}
                />
              </FieldLabel>
            </div>
          </div>
        </VisitorModalSection>
      </form>
    </VisitorModal>
  );
}

export function CheckInExpectedModal({
  schoolId,
  visit,
  onClose,
  onCompleted,
}) {
  const [badgeNumber, setBadgeNumber] = useState(visit.badgeNumber || "");
  const [vehiclePlate, setVehiclePlate] = useState(visit.vehiclePlate || "");
  const [itemsDeclared, setItemsDeclared] = useState(visit.itemsDeclared || "");
  const [notes, setNotes] = useState(visit.notes || "");

  const mutation = useMutation({
    mutationFn: () =>
      checkInVisit({
        schoolId,
        visitId: visit.id,
        badgeNumber: badgeNumber.trim() || null,
        vehiclePlate: vehiclePlate.trim() || null,
        itemsDeclared: itemsDeclared.trim() || null,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      notifySuccess(`${visit.visitorName} checked in.`);
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  return (
    <VisitorModal
      icon={BadgeCheck}
      eyebrow="Confirm arrival"
      title={`Check in ${visit.visitorName}`}
      subtitle={`${visit.purposeLabel}${visit.hostName ? ` · Host: ${visit.hostName}` : ""}`}
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="check-in-expected-form"
            disabled={mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending ? "Checking in…" : "Confirm check-in"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="check-in-expected-form"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
        className="space-y-4"
      >
        <FieldLabel
          htmlFor="expected-badge"
          label="Badge number"
          hint="Leave blank to generate the next sequential badge."
        >
          <input
            id="expected-badge"
            type="text"
            value={badgeNumber}
            onChange={(e) => setBadgeNumber(e.target.value)}
            placeholder="Auto-assigned"
            className={inputControlClass}
          />
        </FieldLabel>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <FieldLabel htmlFor="expected-vehicle" label="Vehicle registration">
            <input
              id="expected-vehicle"
              type="text"
              value={vehiclePlate}
              onChange={(e) => setVehiclePlate(e.target.value)}
              placeholder="Optional"
              className={inputControlClass}
            />
          </FieldLabel>
          <FieldLabel htmlFor="expected-items" label="Items declared">
            <input
              id="expected-items"
              type="text"
              value={itemsDeclared}
              onChange={(e) => setItemsDeclared(e.target.value)}
              placeholder="Optional"
              className={inputControlClass}
            />
          </FieldLabel>
        </div>
        <FieldLabel htmlFor="expected-notes" label="Arrival notes">
          <textarea
            id="expected-notes"
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            className={textareaControlClass}
          />
        </FieldLabel>
      </form>
    </VisitorModal>
  );
}

export function CheckOutModal({ schoolId, visit, onClose, onCompleted }) {
  const [notes, setNotes] = useState(visit.notes || "");

  const mutation = useMutation({
    mutationFn: () =>
      checkOutVisit({
        schoolId,
        visitId: visit.id,
        notes: notes.trim() || null,
      }),
    onSuccess: () => {
      notifySuccess(`${visit.visitorName} checked out.`);
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  return (
    <VisitorModal
      icon={LogOut}
      eyebrow="Departure"
      title={`Check out ${visit.visitorName}`}
      subtitle={`Badge ${visit.badgeNumber || "—"} · ${visit.purposeLabel}`}
      maxWidth="max-w-md"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="checkout-visit-form"
            disabled={mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending ? "Checking out…" : "Confirm check-out"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="checkout-visit-form"
        onSubmit={(event) => {
          event.preventDefault();
          mutation.mutate();
        }}
        className="space-y-3"
      >
        <FieldLabel
          htmlFor="checkout-notes"
          label="Departure notes"
          hint="Confirm badge return or note any handover remarks."
        >
          <textarea
            id="checkout-notes"
            rows={3}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Badge returned at main gate…"
            className={textareaControlClass}
          />
        </FieldLabel>
      </form>
    </VisitorModal>
  );
}

export function DenyVisitModal({ schoolId, visit, onClose, onCompleted }) {
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      denyVisit({
        schoolId,
        visitId: visit.id,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`Entry denied for ${visit.visitorName}.`);
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  return (
    <VisitorModal
      icon={ShieldAlert}
      eyebrow="Security decision"
      title={`Deny entry for ${visit.visitorName}`}
      subtitle="Provide a clear reason recorded in the campus audit log."
      maxWidth="max-w-md"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="deny-visit-form"
            disabled={reason.trim().length < 3 || mutation.isPending}
            className="h-11 w-full bg-error text-on-error hover:bg-error/90 sm:h-10 sm:w-auto"
          >
            {mutation.isPending ? "Recording…" : "Deny entry"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="deny-visit-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (reason.trim().length >= 3) mutation.mutate();
        }}
        className="space-y-3"
      >
        <FieldLabel htmlFor="deny-reason" label="Reason for denial" required>
          <textarea
            id="deny-reason"
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Missing identification, host unavailable, unscheduled visit…"
            className={textareaControlClass}
          />
        </FieldLabel>
      </form>
    </VisitorModal>
  );
}

export function PickupReleaseModal({
  schoolId,
  students = [],
  initialStudentId = "",
  onClose,
  onCompleted,
}) {
  const [studentId, setStudentId] = useState(
    initialStudentId || students[0]?.id || "",
  );
  const [verifiedAgainst, setVerifiedAgainst] = useState(
    "AUTHORIZED_GUARDIAN",
  );
  const [authorizedGuardianId, setAuthorizedGuardianId] = useState("");
  const [reason, setReason] = useState("FAMILY");
  const [pickedUpByName, setPickedUpByName] = useState("");
  const [pickedUpByRelation, setPickedUpByRelation] = useState("");
  const [pickedUpByIdNumber, setPickedUpByIdNumber] = useState("");
  const [pickedUpByPhone, setPickedUpByPhone] = useState("");
  const [parentContacted, setParentContacted] = useState(false);
  const [oneTimeAuthNotes, setOneTimeAuthNotes] = useState("");
  const [markAttendanceLeftEarly, setMarkAttendanceLeftEarly] = useState(false);

  const guardiansQuery = useQuery({
    queryKey: visitorQueryKeys.guardians(schoolId, studentId, false),
    queryFn: ({ signal }) =>
      listStudentGuardians({ schoolId, studentId, isParent: false, signal }),
    enabled: Boolean(schoolId && studentId),
  });

  const guardians = (guardiansQuery.data?.guardians || []).filter(
    (g) => g.isActive,
  );
  const linkedParents = guardiansQuery.data?.linkedParents || [];
  const selectedGuardianId = guardians.some(
    (g) => g.id === authorizedGuardianId,
  )
    ? authorizedGuardianId
    : guardians[0]?.id || "";

  const mutation = useMutation({
    mutationFn: () =>
      createPickup({
        schoolId,
        studentId,
        reason,
        verifiedAgainst,
        markAttendanceLeftEarly,
        ...(verifiedAgainst === "AUTHORIZED_GUARDIAN"
          ? { authorizedGuardianId: selectedGuardianId }
          : {
              pickedUpByName: pickedUpByName.trim(),
              pickedUpByRelation: pickedUpByRelation.trim(),
              pickedUpByIdNumber: pickedUpByIdNumber.trim() || null,
              pickedUpByPhone: pickedUpByPhone.trim() || null,
              parentContacted,
              oneTimeAuthNotes: oneTimeAuthNotes.trim(),
            }),
      }),
    onSuccess: () => {
      notifySuccess("Student pickup release recorded.");
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  const canSubmit =
    Boolean(studentId) &&
    (verifiedAgainst === "AUTHORIZED_GUARDIAN"
      ? Boolean(selectedGuardianId)
      : pickedUpByName.trim().length >= 2 &&
        pickedUpByRelation.trim().length >= 2 &&
        parentContacted &&
        oneTimeAuthNotes.trim().length >= 3);

  return (
    <VisitorModal
      icon={UserCheck}
      eyebrow="Safeguarding release"
      title="Log student pickup"
      subtitle="Verify the collector against parent-approved guardians or document one-time parent authorization."
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="pickup-release-form"
            disabled={!canSubmit || mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending ? "Releasing…" : "Authorize & release student"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="pickup-release-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
        className="space-y-5"
      >
        <div className="grid gap-3.5 sm:grid-cols-2">
          <FieldLabel htmlFor="pickup-student" label="Student" required>
            <select
              id="pickup-student"
              value={studentId}
              onChange={(e) => setStudentId(e.target.value)}
              className={selectControlClass}
            >
              <option value="">Select student…</option>
              {students.map((student) => (
                <option key={student.id} value={student.id}>
                  {student.fullName}
                  {student.admissionNo ? ` · ${student.admissionNo}` : ""}
                </option>
              ))}
            </select>
          </FieldLabel>

          <FieldLabel htmlFor="pickup-reason" label="Reason for pickup" required>
            <select
              id="pickup-reason"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              className={selectControlClass}
            >
              {Object.entries(PICKUP_REASON_LABELS).map(([val, label]) => (
                <option key={val} value={val}>
                  {label}
                </option>
              ))}
            </select>
          </FieldLabel>
        </div>

        {linkedParents.length > 0 ? (
          <div className="rounded-xl border border-line bg-page px-3.5 py-2.5 text-xs text-muted">
            <span className="font-semibold text-deep">Linked parents: </span>
            {linkedParents
              .map(
                (p) =>
                  `${p.fullName}${p.phone ? ` (${p.phone})` : ""}${p.canPickUp === false ? " [Pickup restricted]" : ""}`,
              )
              .join(" · ")}
          </div>
        ) : null}

        <VisitorModalSection
          divided
          title="Verification method"
          action={
            <div className="inline-flex rounded-xl border border-line bg-page p-0.5">
              <button
                type="button"
                onClick={() => setVerifiedAgainst("AUTHORIZED_GUARDIAN")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  verifiedAgainst === "AUTHORIZED_GUARDIAN"
                    ? "bg-surface text-deep shadow-xs"
                    : "text-muted hover:text-deep"
                }`}
              >
                Authorized guardian
              </button>
              <button
                type="button"
                onClick={() => setVerifiedAgainst("ONE_TIME_AUTHORIZATION")}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  verifiedAgainst === "ONE_TIME_AUTHORIZATION"
                    ? "bg-surface text-deep shadow-xs"
                    : "text-muted hover:text-deep"
                }`}
              >
                One-time authorization
              </button>
            </div>
          }
        >
          {verifiedAgainst === "AUTHORIZED_GUARDIAN" ? (
            guardiansQuery.isLoading ? (
              <p className="text-xs text-muted">
                Loading approved collectors…
              </p>
            ) : guardians.length === 0 ? (
              <div className="flex items-start gap-2.5 rounded-xl border border-warning/35 bg-warning-soft px-3.5 py-3 text-xs text-deep">
                <AlertTriangle
                  aria-hidden="true"
                  className="mt-0.5 size-4 shrink-0 text-warning"
                />
                <span>
                  No active authorized guardians are listed for this student.
                  Switch to One-time authorization after calling a parent.
                </span>
              </div>
            ) : (
              <FieldLabel
                htmlFor="pickup-guardian"
                label="Select authorized collector"
                required
              >
                <select
                  id="pickup-guardian"
                  value={selectedGuardianId}
                  onChange={(e) => setAuthorizedGuardianId(e.target.value)}
                  className={selectControlClass}
                >
                  {guardians.map((g) => (
                    <option key={g.id} value={g.id}>
                      {g.fullName} ({g.relationship}) ·{" "}
                      {g.maskedIdNumber || g.idNumber}
                    </option>
                  ))}
                </select>
              </FieldLabel>
            )
          ) : (
            <div className="space-y-3.5">
              <div className="grid gap-3.5 sm:grid-cols-2">
                <FieldLabel
                  htmlFor="pickup-collector-name"
                  label="Collector full name"
                  required
                >
                  <input
                    id="pickup-collector-name"
                    type="text"
                    required
                    value={pickedUpByName}
                    onChange={(e) => setPickedUpByName(e.target.value)}
                    placeholder="Full name on ID"
                    className={inputControlClass}
                  />
                </FieldLabel>
                <FieldLabel
                  htmlFor="pickup-collector-relation"
                  label="Relationship to student"
                  required
                >
                  <input
                    id="pickup-collector-relation"
                    type="text"
                    required
                    value={pickedUpByRelation}
                    onChange={(e) => setPickedUpByRelation(e.target.value)}
                    placeholder="Aunt, Driver, Neighbor…"
                    className={inputControlClass}
                  />
                </FieldLabel>
                <FieldLabel
                  htmlFor="pickup-collector-id"
                  label="Collector ID number"
                >
                  <input
                    id="pickup-collector-id"
                    type="text"
                    value={pickedUpByIdNumber}
                    onChange={(e) => setPickedUpByIdNumber(e.target.value)}
                    placeholder="Optional"
                    className={inputControlClass}
                  />
                </FieldLabel>
                <FieldLabel
                  htmlFor="pickup-collector-phone"
                  label="Collector phone"
                >
                  <input
                    id="pickup-collector-phone"
                    type="tel"
                    value={pickedUpByPhone}
                    onChange={(e) => setPickedUpByPhone(e.target.value)}
                    placeholder="Optional"
                    className={inputControlClass}
                  />
                </FieldLabel>
              </div>
              <label className="flex min-h-11 cursor-pointer items-start gap-3 rounded-xl border border-line bg-page px-3.5 py-2.5">
                <input
                  type="checkbox"
                  checked={parentContacted}
                  onChange={(e) => setParentContacted(e.target.checked)}
                  className="mt-0.5 size-4 rounded border-line text-forest focus:ring-forest"
                />
                <span className="text-xs leading-5 text-deep">
                  Parent or primary guardian contacted by phone and verified
                  this one-time release.
                </span>
              </label>
              <FieldLabel
                htmlFor="pickup-onetime-notes"
                label="Verification notes"
                required
              >
                <textarea
                  id="pickup-onetime-notes"
                  rows={2}
                  required
                  value={oneTimeAuthNotes}
                  onChange={(e) => setOneTimeAuthNotes(e.target.value)}
                  placeholder="Record parent name contacted, time, and call confirmation details…"
                  className={textareaControlClass}
                />
              </FieldLabel>
            </div>
          )}

          <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line-soft px-3.5 py-2.5">
            <input
              type="checkbox"
              checked={markAttendanceLeftEarly}
              onChange={(e) => setMarkAttendanceLeftEarly(e.target.checked)}
              className="size-4 rounded border-line text-forest focus:ring-forest"
            />
            <span className="text-xs font-medium text-deep">
              Mark today&apos;s attendance record as Left Early
            </span>
          </label>
        </VisitorModalSection>
      </form>
    </VisitorModal>
  );
}

export function GuardianFormModal({
  schoolId,
  studentId,
  isParent = false,
  guardian = null,
  onClose,
  onCompleted,
}) {
  const isEditing = Boolean(guardian?.id);
  const [fullName, setFullName] = useState(guardian?.fullName || "");
  const [relationship, setRelationship] = useState(
    guardian?.relationship || "",
  );
  const [idNumber, setIdNumber] = useState(
    guardian && !guardian.idNumberMasked ? guardian.idNumber || "" : "",
  );
  const [phone, setPhone] = useState(guardian?.phone || "");
  const [isActive, setIsActive] = useState(guardian?.isActive ?? true);

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        schoolId,
        studentId,
        isParent,
        fullName: fullName.trim(),
        relationship: relationship.trim(),
        phone: phone.trim(),
        isActive,
        ...(idNumber.trim() ? { idNumber: idNumber.trim() } : {}),
      };
      return isEditing
        ? updateStudentGuardian({ guardianId: guardian.id, ...payload })
        : createStudentGuardian(payload);
    },
    onSuccess: () => {
      notifySuccess(
        isEditing
          ? "Authorized collector updated."
          : "Authorized collector added.",
      );
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  const canSubmit =
    fullName.trim().length >= 2 &&
    relationship.trim().length >= 2 &&
    phone.trim().length >= 7 &&
    (isEditing || idNumber.trim().length >= 3);

  return (
    <VisitorModal
      icon={Users}
      eyebrow="Authorized pickup list"
      title={isEditing ? "Edit authorized collector" : "Add authorized collector"}
      subtitle="Gate staff verify government ID against this list before releasing the student."
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="guardian-form"
            disabled={!canSubmit || mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending
              ? "Saving…"
              : isEditing
                ? "Save changes"
                : "Add collector"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="guardian-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
        className="space-y-3.5"
      >
        <FieldLabel htmlFor="guardian-name" label="Full name" required>
          <input
            id="guardian-name"
            type="text"
            required
            value={fullName}
            onChange={(e) => setFullName(e.target.value)}
            placeholder="e.g. Catherine Mwangi"
            className={inputControlClass}
          />
        </FieldLabel>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <FieldLabel htmlFor="guardian-rel" label="Relationship" required>
            <input
              id="guardian-rel"
              type="text"
              required
              value={relationship}
              onChange={(e) => setRelationship(e.target.value)}
              placeholder="Aunt, Uncle, Driver…"
              className={inputControlClass}
            />
          </FieldLabel>
          <FieldLabel htmlFor="guardian-phone" label="Phone number" required>
            <input
              id="guardian-phone"
              type="tel"
              required
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              placeholder="+2547..."
              className={inputControlClass}
            />
          </FieldLabel>
        </div>
        <FieldLabel
          htmlFor="guardian-id"
          label="ID / Passport number"
          required={!isEditing}
          hint={
            isEditing && guardian?.idNumberMasked
              ? `Current ID on file: ${guardian.maskedIdNumber}. Enter a new ID only to replace it.`
              : ""
          }
        >
          <input
            id="guardian-id"
            type="text"
            required={!isEditing}
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
            placeholder={isEditing ? "Leave blank to keep current ID" : "e.g. 27451982"}
            className={inputControlClass}
          />
        </FieldLabel>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line-soft px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="size-4 rounded border-line text-forest focus:ring-forest"
          />
          <span className="text-xs font-medium text-deep">
            Active and permitted to collect student
          </span>
        </label>
      </form>
    </VisitorModal>
  );
}

export function VisitorFormModal({
  schoolId,
  visitor = null,
  onClose,
  onCompleted,
}) {
  const isEditing = Boolean(visitor?.id);
  const [fullName, setFullName] = useState(visitor?.fullName || "");
  const [idType, setIdType] = useState(visitor?.idType || "NATIONAL_ID");
  const [idNumber, setIdNumber] = useState(
    visitor && !visitor.idNumberMasked ? visitor.idNumber || "" : "",
  );
  const [phone, setPhone] = useState(visitor?.phone || "");
  const [email, setEmail] = useState(visitor?.email || "");
  const [company, setCompany] = useState(visitor?.company || "");

  const mutation = useMutation({
    mutationFn: () => {
      const payload = {
        schoolId,
        fullName: fullName.trim(),
        idType,
        phone: phone.trim(),
        email: email.trim() || null,
        company: company.trim() || null,
        ...(idNumber.trim() ? { idNumber: idNumber.trim() } : {}),
      };
      return isEditing
        ? updateVisitor({ visitorId: visitor.id, ...payload })
        : createVisitor(payload);
    },
    onSuccess: (res) => {
      if (!isEditing && res?.reused) {
        notifySuccess("Matched existing visitor profile for this ID number.");
      } else {
        notifySuccess(
          isEditing ? "Visitor profile updated." : "Visitor registered.",
        );
      }
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  const canSubmit =
    fullName.trim().length >= 2 &&
    phone.trim().length >= 7 &&
    (isEditing || idNumber.trim().length >= 3);

  return (
    <VisitorModal
      icon={UserPlus}
      eyebrow="Visitor registry"
      title={isEditing ? "Edit visitor profile" : "Add visitor profile"}
      subtitle="Maintain accurate contact and identification records for returning guests."
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="visitor-profile-form"
            disabled={!canSubmit || mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending
              ? "Saving…"
              : isEditing
                ? "Save changes"
                : "Save visitor"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="visitor-profile-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
        className="grid gap-3.5 sm:grid-cols-2"
      >
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="dir-fullname" label="Full name" required>
            <input
              id="dir-fullname"
              type="text"
              required
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className={inputControlClass}
            />
          </FieldLabel>
        </div>
        <FieldLabel htmlFor="dir-id-type" label="ID type" required>
          <select
            id="dir-id-type"
            value={idType}
            onChange={(e) => setIdType(e.target.value)}
            className={selectControlClass}
          >
            {Object.entries(VISITOR_ID_TYPE_LABELS).map(([val, label]) => (
              <option key={val} value={val}>
                {label}
              </option>
            ))}
          </select>
        </FieldLabel>
        <FieldLabel
          htmlFor="dir-id-number"
          label="ID number"
          required={!isEditing}
        >
          <input
            id="dir-id-number"
            type="text"
            required={!isEditing}
            value={idNumber}
            onChange={(e) => setIdNumber(e.target.value)}
            placeholder={
              isEditing && visitor?.idNumberMasked
                ? visitor.maskedIdNumber
                : "Required"
            }
            className={inputControlClass}
          />
        </FieldLabel>
        <FieldLabel htmlFor="dir-phone" label="Phone" required>
          <input
            id="dir-phone"
            type="tel"
            required
            value={phone}
            onChange={(e) => setPhone(e.target.value)}
            className={inputControlClass}
          />
        </FieldLabel>
        <FieldLabel htmlFor="dir-company" label="Company / organization">
          <input
            id="dir-company"
            type="text"
            value={company}
            onChange={(e) => setCompany(e.target.value)}
            className={inputControlClass}
          />
        </FieldLabel>
        <div className="sm:col-span-2">
          <FieldLabel htmlFor="dir-email" label="Email">
            <input
              id="dir-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className={inputControlClass}
            />
          </FieldLabel>
        </div>
      </form>
    </VisitorModal>
  );
}

export function BlacklistModal({
  schoolId,
  initialVisitor = null,
  onClose,
  onCompleted,
}) {
  const [useExisting, setUseExisting] = useState(Boolean(initialVisitor));
  const [visitorId, setVisitorId] = useState(initialVisitor?.id || "");
  const [fullName, setFullName] = useState("");
  const [idType, setIdType] = useState("NATIONAL_ID");
  const [idNumber, setIdNumber] = useState("");
  const [phone, setPhone] = useState("");
  const [reason, setReason] = useState("");

  const visitorsQuery = useQuery({
    queryKey: visitorQueryKeys.directory(schoolId, { watchlistPicker: true }),
    queryFn: ({ signal }) =>
      searchVisitors({ schoolId, page: 1, pageSize: 50 }, { signal }),
    enabled: Boolean(schoolId) && useExisting,
  });

  const availableVisitors = (visitorsQuery.data?.visitors || []).filter(
    (v) => !v.isBlacklisted,
  );

  const mutation = useMutation({
    mutationFn: () =>
      addToBlacklist({
        schoolId,
        reason: reason.trim(),
        ...(useExisting
          ? { visitorId }
          : {
              fullName: fullName.trim(),
              idType,
              idNumber: idNumber.trim(),
              phone: phone.trim(),
            }),
      }),
    onSuccess: () => {
      notifySuccess("Visitor added to gate watchlist.");
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  const canSubmit =
    reason.trim().length >= 3 &&
    (useExisting
      ? Boolean(visitorId)
      : fullName.trim().length >= 2 &&
        idNumber.trim().length >= 3 &&
        phone.trim().length >= 7);

  return (
    <VisitorModal
      icon={ShieldAlert}
      eyebrow="Security restriction"
      title="Add to visitor watchlist"
      subtitle="Flagged individuals are blocked from walk-in or pre-registered gate entry."
      maxWidth="max-w-lg"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="blacklist-form"
            disabled={!canSubmit || mutation.isPending}
            className="h-11 w-full bg-error text-on-error hover:bg-error/90 sm:h-10 sm:w-auto"
          >
            {mutation.isPending ? "Saving…" : "Add to watchlist"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="blacklist-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
        className="space-y-4"
      >
        {!initialVisitor ? (
          <div className="inline-flex rounded-xl border border-line bg-page p-0.5">
            <button
              type="button"
              onClick={() => setUseExisting(false)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                !useExisting
                  ? "bg-surface text-deep shadow-xs"
                  : "text-muted hover:text-deep"
              }`}
            >
              Enter details
            </button>
            <button
              type="button"
              onClick={() => setUseExisting(true)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                useExisting
                  ? "bg-surface text-deep shadow-xs"
                  : "text-muted hover:text-deep"
              }`}
            >
              Existing visitor
            </button>
          </div>
        ) : null}

        {useExisting ? (
          <FieldLabel htmlFor="bl-visitor" label="Visitor" required>
            <select
              id="bl-visitor"
              value={visitorId}
              disabled={Boolean(initialVisitor)}
              onChange={(e) => setVisitorId(e.target.value)}
              className={selectControlClass}
            >
              <option value="">Select visitor…</option>
              {initialVisitor ? (
                <option value={initialVisitor.id}>
                  {initialVisitor.fullName} ·{" "}
                  {initialVisitor.maskedIdNumber || initialVisitor.idNumber}
                </option>
              ) : null}
              {availableVisitors.map((v) => (
                <option key={v.id} value={v.id}>
                  {v.fullName} · {v.maskedIdNumber || v.idNumber}
                </option>
              ))}
            </select>
          </FieldLabel>
        ) : (
          <div className="grid gap-3.5 sm:grid-cols-2">
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="bl-name" label="Full name" required>
                <input
                  id="bl-name"
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className={inputControlClass}
                />
              </FieldLabel>
            </div>
            <FieldLabel htmlFor="bl-id-type" label="ID type">
              <select
                id="bl-id-type"
                value={idType}
                onChange={(e) => setIdType(e.target.value)}
                className={selectControlClass}
              >
                {Object.entries(VISITOR_ID_TYPE_LABELS).map(([val, label]) => (
                  <option key={val} value={val}>
                    {label}
                  </option>
                ))}
              </select>
            </FieldLabel>
            <FieldLabel htmlFor="bl-id" label="ID number" required>
              <input
                id="bl-id"
                type="text"
                required
                value={idNumber}
                onChange={(e) => setIdNumber(e.target.value)}
                className={inputControlClass}
              />
            </FieldLabel>
            <div className="sm:col-span-2">
              <FieldLabel htmlFor="bl-phone" label="Phone number" required>
                <input
                  id="bl-phone"
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  className={inputControlClass}
                />
              </FieldLabel>
            </div>
          </div>
        )}

        <FieldLabel htmlFor="bl-reason" label="Restriction reason" required>
          <textarea
            id="bl-reason"
            rows={3}
            required
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Describe the incident or security instruction for gate staff…"
            className={textareaControlClass}
          />
        </FieldLabel>
      </form>
    </VisitorModal>
  );
}

export function PurposeFormModal({
  schoolId,
  purpose = null,
  onClose,
  onCompleted,
}) {
  const isEditing = Boolean(purpose?.id);
  const [label, setLabel] = useState(purpose?.label || "");
  const [name, setName] = useState(purpose?.name || "");
  const [isActive, setIsActive] = useState(purpose?.isActive ?? true);

  const mutation = useMutation({
    mutationFn: () => {
      const codeName =
        name.trim() ||
        label
          .trim()
          .toUpperCase()
          .replace(/[^A-Z0-9]+/g, "_")
          .replace(/^_+|_+$/g, "");
      const payload = {
        schoolId,
        label: label.trim(),
        name: codeName,
        isActive,
      };
      return isEditing
        ? updateVisitPurpose({ purposeId: purpose.id, ...payload })
        : createVisitPurpose(payload);
    },
    onSuccess: () => {
      notifySuccess(
        isEditing ? "Visit purpose updated." : "Visit purpose added.",
      );
      onCompleted();
    },
    onError: (err) => notifyError(err.message),
  });

  const canSubmit = label.trim().length >= 2;

  return (
    <VisitorModal
      icon={Tag}
      eyebrow="Gate configuration"
      title={isEditing ? "Edit visit purpose" : "Add visit purpose"}
      subtitle="Categorize campus visits for gate workflows and daily reporting."
      maxWidth="max-w-md"
      onClose={onClose}
      footer={
        <VisitorModalFooter>
          <ModalSecondaryButton
            onClick={onClose}
            disabled={mutation.isPending}
          />
          <Button
            type="submit"
            form="purpose-form"
            disabled={!canSubmit || mutation.isPending}
            className="h-11 w-full whitespace-nowrap sm:h-10 sm:w-auto"
          >
            {mutation.isPending ? "Saving…" : "Save purpose"}
          </Button>
        </VisitorModalFooter>
      }
    >
      <form
        id="purpose-form"
        onSubmit={(event) => {
          event.preventDefault();
          if (canSubmit) mutation.mutate();
        }}
        className="space-y-3.5"
      >
        <FieldLabel htmlFor="purpose-label" label="Display label" required>
          <input
            id="purpose-label"
            type="text"
            required
            value={label}
            onChange={(e) => setLabel(e.target.value)}
            placeholder="e.g. Campus Maintenance"
            className={inputControlClass}
          />
        </FieldLabel>
        <FieldLabel
          htmlFor="purpose-code"
          label="Purpose code"
          hint="Optional uppercase code (auto-generated from label if blank)."
        >
          <input
            id="purpose-code"
            type="text"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="MAINTENANCE"
            disabled={Boolean(purpose?.isSystem)}
            className={inputControlClass}
          />
        </FieldLabel>
        <label className="flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border border-line-soft px-3.5 py-2.5">
          <input
            type="checkbox"
            checked={isActive}
            onChange={(e) => setIsActive(e.target.checked)}
            className="size-4 rounded border-line text-forest focus:ring-forest"
          />
          <span className="text-xs font-medium text-deep">
            Available for new visits at the gate
          </span>
        </label>
      </form>
    </VisitorModal>
  );
}
