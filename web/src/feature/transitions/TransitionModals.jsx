import { useEffect, useMemo, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { Plus, Trash2, X } from "lucide-react";
import { Button } from "../../components/ui/Button.jsx";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  createPromotionRun,
  createTransferIn,
  expelStudent,
  graduateStudent,
  overridePromotionRunItem,
  readmitStudent,
  reinstateStudent,
  reverseStudentStatus,
  rollbackPromotionRun,
  startTransferOut,
  suspendStudent,
  upsertPromotionRule,
  waiveExitClearance,
  withdrawStudent,
} from "../../lib/transitionsApi.js";
import {
  PROMOTION_DECISION_LABELS,
  inputControlClass,
  selectControlClass,
  textareaControlClass,
  todayInputDate,
} from "./transitionConstants.js";

function TransitionModal({ title, subtitle, onClose, maxWidth = "max-w-lg", children }) {
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape") onClose?.();
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#091410]/60 p-0 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose?.();
      }}
    >
      <div
        className={`flex max-h-[92vh] w-full ${maxWidth} flex-col overflow-hidden rounded-t-3xl border border-line bg-white shadow-2xl sm:rounded-3xl`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
          <div>
            <h2 className="text-base font-bold text-deep">{title}</h2>
            {subtitle ? <p className="mt-0.5 text-xs text-muted">{subtitle}</p> : null}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dialog"
            className="grid size-9 shrink-0 place-items-center rounded-xl text-muted transition-colors hover:bg-page hover:text-deep"
          >
            <X className="size-4" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );
}

function Field({ label, htmlFor, required = false, hint = "", children }) {
  return (
    <div>
      <label htmlFor={htmlFor} className="mb-1.5 block text-xs font-semibold text-deep">
        {label}
        {required ? <span className="ml-0.5 text-error">*</span> : null}
      </label>
      {children}
      {hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

function ModalFooter({ onClose, submitLabel, isPending, tone = "primary" }) {
  return (
    <div className="mt-5 flex flex-col-reverse gap-2 border-t border-line pt-4 sm:flex-row sm:justify-end">
      <button
        type="button"
        onClick={onClose}
        disabled={isPending}
        className="inline-flex h-11 w-full items-center justify-center rounded-xl border border-line bg-surface px-4 text-sm font-semibold text-deep transition hover:bg-page sm:h-10 sm:w-auto"
      >
        Cancel
      </button>
      <Button
        type="submit"
        disabled={isPending}
        className={
          tone === "danger"
            ? "h-11 w-full bg-error text-white hover:bg-error/90 sm:h-10 sm:w-auto"
            : "h-11 w-full sm:h-10 sm:w-auto"
        }
      >
        {isPending ? "Saving…" : submitLabel}
      </Button>
    </div>
  );
}

export function NewPromotionRunModal({ schoolId, meta, onClose, onCreated }) {
  const years = meta?.academicYears || [];
  const terms = useMemo(() => meta?.terms || [], [meta?.terms]);
  const currentYear = years.find((y) => y.isCurrent) || years[0];
  const nextYear = years.find((y) => y.id !== currentYear?.id) || years[1] || years[0];

  const [fromAcademicYearId, setFromAcademicYearId] = useState(currentYear?.id || "");
  const [toAcademicYearId, setToAcademicYearId] = useState(nextYear?.id || "");
  const [toTermId, setToTermId] = useState("");
  const [streamMode, setStreamMode] = useState("KEEP");
  const [notes, setNotes] = useState("");

  const targetTerms = useMemo(
    () => terms.filter((t) => t.academicYearId === toAcademicYearId),
    [terms, toAcademicYearId],
  );

  const mutation = useMutation({
    mutationFn: () =>
      createPromotionRun({
        schoolId,
        fromAcademicYearId,
        toAcademicYearId,
        toTermId: toTermId || null,
        streamMode,
        notes: notes.trim() || null,
      }),
    onSuccess: (run) => {
      notifySuccess("Promotion run preview generated.");
      onCreated?.(run);
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title="New batch promotion run"
      subtitle="Evaluate active students against promotion rules and preview outcomes before approval."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Closing academic year" htmlFor="pr-from-year" required>
            <select
              id="pr-from-year"
              className={selectControlClass}
              value={fromAcademicYearId}
              onChange={(e) => setFromAcademicYearId(e.target.value)}
              required
            >
              <option value="">Select closing year</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Target academic year" htmlFor="pr-to-year" required>
            <select
              id="pr-to-year"
              className={selectControlClass}
              value={toAcademicYearId}
              onChange={(e) => {
                setToAcademicYearId(e.target.value);
                setToTermId("");
              }}
              required
            >
              <option value="">Select target year</option>
              {years
                .filter((y) => y.id !== fromAcademicYearId)
                .map((y) => (
                  <option key={y.id} value={y.id}>
                    {y.name}
                  </option>
                ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Target term (optional)" htmlFor="pr-term">
            <select
              id="pr-term"
              className={selectControlClass}
              value={toTermId}
              onChange={(e) => setToTermId(e.target.value)}
            >
              <option value="">Full academic year</option>
              {targetTerms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Initial stream allocation" htmlFor="pr-stream-mode">
            <select
              id="pr-stream-mode"
              className={selectControlClass}
              value={streamMode}
              onChange={(e) => setStreamMode(e.target.value)}
            >
              <option value="KEEP">Keep matching stream</option>
              <option value="REBALANCE">Re-balance across streams</option>
              <option value="MANUAL">Manual assignment</option>
            </select>
          </Field>
        </div>

        <Field label="Run notes" htmlFor="pr-notes">
          <textarea
            id="pr-notes"
            rows={2}
            className={textareaControlClass}
            placeholder="e.g. End-of-year 2026 promotion review"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel="Generate preview" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function OverrideRunItemModal({ schoolId, runId, item, meta, onClose, onSaved }) {
  const classes = useMemo(() => meta?.classLevels || [], [meta?.classLevels]);
  const [decision, setDecision] = useState(item.decision || "PROMOTE");
  const [toClassLevelId, setToClassLevelId] = useState(
    item.toClassLevelId || classes[0]?.id || "",
  );
  const [toStreamId, setToStreamId] = useState(item.toStreamId || "");
  const [reason, setReason] = useState("");

  const targetClassId = decision === "REPEAT" ? item.fromClassLevelId : toClassLevelId;
  const availableStreams = useMemo(
    () => classes.find((c) => c.id === targetClassId)?.streams || [],
    [classes, targetClassId],
  );

  const mutation = useMutation({
    mutationFn: () =>
      overridePromotionRunItem({
        schoolId,
        runId,
        itemId: item.id,
        decision,
        toClassLevelId: decision === "PROMOTE" ? toClassLevelId : null,
        toStreamId: ["PROMOTE", "REPEAT"].includes(decision) ? toStreamId || null : null,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`Updated decision for ${item.studentName}.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Override decision · ${item.studentName}`}
      subtitle={`Current class: ${item.fromClassName} ${item.fromStreamName || ""} · Proposed: ${PROMOTION_DECISION_LABELS[item.proposedDecision] || item.proposedDecision}`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Field label="Decision" htmlFor="ov-decision" required>
          <select
            id="ov-decision"
            className={selectControlClass}
            value={decision}
            onChange={(e) => setDecision(e.target.value)}
          >
            {Object.entries(PROMOTION_DECISION_LABELS).map(([k, v]) => (
              <option key={k} value={k}>
                {v}
              </option>
            ))}
          </select>
        </Field>

        {decision === "PROMOTE" ? (
          <Field label="Target class" htmlFor="ov-class" required>
            <select
              id="ov-class"
              className={selectControlClass}
              value={toClassLevelId}
              onChange={(e) => {
                setToClassLevelId(e.target.value);
                setToStreamId("");
              }}
              required
            >
              <option value="">Select class</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        {["PROMOTE", "REPEAT"].includes(decision) ? (
          <Field label="Target stream" htmlFor="ov-stream">
            <select
              id="ov-stream"
              className={selectControlClass}
              value={toStreamId}
              onChange={(e) => setToStreamId(e.target.value)}
            >
              <option value="">Auto-assign first stream</option>
              {availableStreams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        ) : null}

        <Field
          label="Override reason"
          htmlFor="ov-reason"
          required
          hint="Every decision override is logged with your name and timestamp."
        >
          <textarea
            id="ov-reason"
            rows={3}
            required
            minLength={3}
            className={textareaControlClass}
            placeholder="e.g. Promote on trial per parent consultation"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel="Save override" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function RollbackRunModal({ schoolId, runId, onClose, onRolledBack }) {
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: () => rollbackPromotionRun({ schoolId, runId, reason: reason.trim() }),
    onSuccess: () => {
      notifySuccess("Promotion run rolled back.");
      onRolledBack?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title="Roll back promotion run"
      subtitle="Reverts enrollments created by this run if no invoices or attendance exist."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Field label="Reason for rollback" htmlFor="rb-reason" required>
          <textarea
            id="rb-reason"
            rows={3}
            required
            minLength={3}
            className={textareaControlClass}
            placeholder="e.g. Term 3 exam results updated after initial execution"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <ModalFooter
          onClose={onClose}
          submitLabel="Confirm rollback"
          isPending={mutation.isPending}
          tone="danger"
        />
      </form>
    </TransitionModal>
  );
}

export function SuspendStudentModal({ schoolId, student, onClose, onSaved }) {
  const [startDate, setStartDate] = useState(todayInputDate());
  const [endDate, setEndDate] = useState(todayInputDate());
  const [autoReinstate, setAutoReinstate] = useState(true);
  const [referenceNo, setReferenceNo] = useState("");
  const [conditions, setConditions] = useState("");
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      suspendStudent({
        schoolId,
        studentId: student.id,
        startDate,
        endDate,
        autoReinstate,
        referenceNo: referenceNo.trim() || null,
        conditions: conditions.trim() || null,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`${student.fullName} suspended.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Suspend ${student.fullName}`}
      subtitle="Excluded from attendance expectations, library borrowing, and early pickup while suspended."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Start date" htmlFor="susp-start" required>
            <input
              id="susp-start"
              type="date"
              className={inputControlClass}
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              required
            />
          </Field>
          <Field label="End date" htmlFor="susp-end" required>
            <input
              id="susp-end"
              type="date"
              className={inputControlClass}
              value={endDate}
              min={startDate}
              onChange={(e) => setEndDate(e.target.value)}
              required
            />
          </Field>
        </div>

        <Field label="Disciplinary reference no." htmlFor="susp-ref">
          <input
            id="susp-ref"
            type="text"
            className={inputControlClass}
            placeholder="e.g. DISC-2026-042"
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
          />
        </Field>

        <Field label="Reason" htmlFor="susp-reason" required>
          <textarea
            id="susp-reason"
            rows={2}
            required
            minLength={3}
            className={textareaControlClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <Field label="Reinstatement conditions" htmlFor="susp-cond">
          <textarea
            id="susp-cond"
            rows={2}
            className={textareaControlClass}
            placeholder="e.g. Parent to accompany student to Deputy Principal meeting"
            value={conditions}
            onChange={(e) => setConditions(e.target.value)}
          />
        </Field>

        <label className="flex items-center gap-2.5 text-sm text-deep">
          <input
            type="checkbox"
            checked={autoReinstate}
            onChange={(e) => setAutoReinstate(e.target.checked)}
            className="size-4 rounded border-line text-forest focus:ring-forest"
          />
          Auto-reinstate automatically on end date
        </label>

        <ModalFooter onClose={onClose} submitLabel="Confirm suspension" isPending={mutation.isPending} tone="danger" />
      </form>
    </TransitionModal>
  );
}

export function ReinstateStudentModal({ schoolId, student, onClose, onSaved }) {
  const [effectiveDate, setEffectiveDate] = useState(todayInputDate());
  const [referenceNo, setReferenceNo] = useState("");
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      reinstateStudent({
        schoolId,
        studentId: student.id,
        effectiveDate,
        referenceNo: referenceNo.trim() || null,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`${student.fullName} reinstated to active status.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal title={`Reinstate ${student.fullName}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Effective date" htmlFor="rein-date" required>
            <input
              id="rein-date"
              type="date"
              className={inputControlClass}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Reference no." htmlFor="rein-ref">
            <input
              id="rein-ref"
              type="text"
              className={inputControlClass}
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Reinstatement notes" htmlFor="rein-reason" required>
          <textarea
            id="rein-reason"
            rows={3}
            required
            minLength={3}
            className={textareaControlClass}
            placeholder="e.g. Parent conference completed; suspension conditions met"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <ModalFooter onClose={onClose} submitLabel="Reinstate student" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function WithdrawStudentModal({ schoolId, student, onClose, onSaved }) {
  const [effectiveDate, setEffectiveDate] = useState(todayInputDate());
  const [referenceNo, setReferenceNo] = useState("");
  const [createClearance, setCreateClearance] = useState(true);
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      withdrawStudent({
        schoolId,
        studentId: student.id,
        effectiveDate,
        referenceNo: referenceNo.trim() || null,
        createClearance,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`${student.fullName} withdrawn. History & ledger preserved.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Withdraw ${student.fullName}`}
      subtitle="Voluntary exit. Unpaid fee balances remain on the books."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Effective date" htmlFor="wd-date" required>
            <input
              id="wd-date"
              type="date"
              className={inputControlClass}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Reference no." htmlFor="wd-ref">
            <input
              id="wd-ref"
              type="text"
              className={inputControlClass}
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </Field>
        </div>
        <Field label="Withdrawal reason" htmlFor="wd-reason" required>
          <textarea
            id="wd-reason"
            rows={3}
            required
            minLength={3}
            className={textareaControlClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <label className="flex items-center gap-2.5 text-sm text-deep">
          <input
            type="checkbox"
            checked={createClearance}
            onChange={(e) => setCreateClearance(e.target.checked)}
            className="size-4 rounded border-line text-forest focus:ring-forest"
          />
          Create departmental exit clearance checklist
        </label>
        <ModalFooter onClose={onClose} submitLabel="Confirm withdrawal" isPending={mutation.isPending} tone="danger" />
      </form>
    </TransitionModal>
  );
}

export function ExpelStudentModal({ schoolId, student, meta, onClose, onSaved }) {
  const coApprovers = meta?.coApprovers || [];
  const [effectiveDate, setEffectiveDate] = useState(todayInputDate());
  const [referenceNo, setReferenceNo] = useState("");
  const [approvedBy, setApprovedBy] = useState(coApprovers[0]?.id || "");
  const [createClearance, setCreateClearance] = useState(true);
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      expelStudent({
        schoolId,
        studentId: student.id,
        effectiveDate,
        referenceNo: referenceNo.trim(),
        approvedBy,
        createClearance,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`Expulsion recorded for ${student.fullName}.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Expel ${student.fullName}`}
      subtitle="Terminal disciplinary action requiring reference number, documented reason, and second administrator co-approval."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Decision effective date" htmlFor="exp-date" required>
            <input
              id="exp-date"
              type="date"
              className={inputControlClass}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
          </Field>
          <Field label="Disciplinary reference no." htmlFor="exp-ref" required>
            <input
              id="exp-ref"
              type="text"
              required
              minLength={2}
              className={inputControlClass}
              placeholder="e.g. EXP-2026-004"
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
            />
          </Field>
        </div>

        <Field
          label="Second co-approving administrator / manager"
          htmlFor="exp-approver"
          required
          hint="Two-person rule: cannot be the user submitting the expulsion."
        >
          <select
            id="exp-approver"
            className={selectControlClass}
            value={approvedBy}
            onChange={(e) => setApprovedBy(e.target.value)}
            required
          >
            <option value="">Select co-approver</option>
            {coApprovers.map((u) => (
              <option key={u.id} value={u.id}>
                {u.fullName} ({u.role})
              </option>
            ))}
          </select>
        </Field>

        <Field label="Documented reason" htmlFor="exp-reason" required>
          <textarea
            id="exp-reason"
            rows={3}
            required
            minLength={5}
            className={textareaControlClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <label className="flex items-center gap-2.5 text-sm text-deep">
          <input
            type="checkbox"
            checked={createClearance}
            onChange={(e) => setCreateClearance(e.target.checked)}
            className="size-4 rounded border-line text-forest focus:ring-forest"
          />
          Create departmental exit clearance checklist
        </label>

        <ModalFooter onClose={onClose} submitLabel="Record expulsion" isPending={mutation.isPending} tone="danger" />
      </form>
    </TransitionModal>
  );
}

export function TransferOutModal({ schoolId, student, onClose, onSaved }) {
  const [destinationSchool, setDestinationSchool] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(todayInputDate());
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      startTransferOut({
        schoolId,
        studentId: student.id,
        destinationSchool: destinationSchool.trim(),
        effectiveDate,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess("Transfer-out request started and exit clearance generated.");
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Start transfer out · ${student.fullName}`}
      subtitle="Creates an exit clearance checklist across Fees, Library, Stores, Boarding, and Textbooks."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Field label="Destination school" htmlFor="tro-dest" required>
          <input
            id="tro-dest"
            type="text"
            required
            minLength={2}
            className={inputControlClass}
            placeholder="e.g. Alliance High School"
            value={destinationSchool}
            onChange={(e) => setDestinationSchool(e.target.value)}
          />
        </Field>
        <Field label="Target effective date" htmlFor="tro-date" required>
          <input
            id="tro-date"
            type="date"
            required
            className={inputControlClass}
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
          />
        </Field>
        <Field label="Transfer reason" htmlFor="tro-reason" required>
          <textarea
            id="tro-reason"
            rows={3}
            required
            minLength={3}
            className={textareaControlClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <ModalFooter onClose={onClose} submitLabel="Start transfer & clearance" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function GraduateStudentModal({ schoolId, student, meta, onClose, onSaved }) {
  const years = meta?.academicYears || [];
  const defaultYear = years.find((y) => y.isCurrent)?.id || years[0]?.id || "";
  const [academicYearId, setAcademicYearId] = useState(defaultYear);
  const [ceremonyDate, setCeremonyDate] = useState(todayInputDate());
  const [finalResultsRef, setFinalResultsRef] = useState("");
  const [reason, setReason] = useState("Completed final class requirements");
  const [skipClearanceCheck, setSkipClearanceCheck] = useState(false);

  const mutation = useMutation({
    mutationFn: () =>
      graduateStudent({
        schoolId,
        studentId: student.id,
        academicYearId,
        ceremonyDate,
        finalResultsRef: finalResultsRef.trim() || null,
        reason: reason.trim() || undefined,
        skipClearanceCheck,
      }),
    onSuccess: (res) => {
      notifySuccess(
        `Graduated ${student.fullName} · Certificate ${res?.graduation?.certificateNo || ""}`,
      );
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Graduate ${student.fullName}`}
      subtitle="Issues a graduation certificate, closes active enrollment, and notifies parents."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Academic year" htmlFor="grad-year" required>
            <select
              id="grad-year"
              className={selectControlClass}
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              required
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Ceremony / issue date" htmlFor="grad-date" required>
            <input
              id="grad-date"
              type="date"
              className={inputControlClass}
              value={ceremonyDate}
              onChange={(e) => setCeremonyDate(e.target.value)}
              required
            />
          </Field>
        </div>

        <Field label="Final assessment / exam reference" htmlFor="grad-ref">
          <input
            id="grad-ref"
            type="text"
            className={inputControlClass}
            placeholder="e.g. KPSEA-2026-88120"
            value={finalResultsRef}
            onChange={(e) => setFinalResultsRef(e.target.value)}
          />
        </Field>

        <Field label="Graduation notes" htmlFor="grad-reason">
          <textarea
            id="grad-reason"
            rows={2}
            className={textareaControlClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <label className="flex items-center gap-2.5 text-sm text-deep">
          <input
            type="checkbox"
            checked={skipClearanceCheck}
            onChange={(e) => setSkipClearanceCheck(e.target.checked)}
            className="size-4 rounded border-line text-forest focus:ring-forest"
          />
          Allow graduation without pending exit clearance check
        </label>

        <ModalFooter onClose={onClose} submitLabel="Issue certificate & graduate" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function ReadmitStudentModal({ schoolId, student, meta, onClose, onSaved }) {
  const years = meta?.academicYears || [];
  const classes = useMemo(() => meta?.classLevels || [], [meta?.classLevels]);
  const [academicYearId, setAcademicYearId] = useState(
    years.find((y) => y.isCurrent)?.id || years[0]?.id || "",
  );
  const [classLevelId, setClassLevelId] = useState(classes[0]?.id || "");
  const streams = useMemo(
    () => classes.find((c) => c.id === classLevelId)?.streams || [],
    [classes, classLevelId],
  );
  const [streamId, setStreamId] = useState(streams[0]?.id || "");
  const effectiveStreamId =
    streams.find((s) => s.id === streamId)?.id || streams[0]?.id || "";
  const [effectiveDate, setEffectiveDate] = useState(todayInputDate());
  const [referenceNo, setReferenceNo] = useState("");
  const [reason, setReason] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      readmitStudent({
        schoolId,
        studentId: student.id,
        academicYearId,
        streamId: effectiveStreamId,
        effectiveDate,
        referenceNo: referenceNo.trim() || null,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`${student.fullName} re-admitted with a new active enrollment.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Re-admit ${student.fullName}`}
      subtitle="Creates a fresh active enrollment while keeping prior exit history intact."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Academic year" htmlFor="ra-year" required>
            <select
              id="ra-year"
              className={selectControlClass}
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
              required
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Re-admission date" htmlFor="ra-date" required>
            <input
              id="ra-date"
              type="date"
              className={inputControlClass}
              value={effectiveDate}
              onChange={(e) => setEffectiveDate(e.target.value)}
              required
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Placement class" htmlFor="ra-class" required>
            <select
              id="ra-class"
              className={selectControlClass}
              value={classLevelId}
              onChange={(e) => {
                setClassLevelId(e.target.value);
                setStreamId("");
              }}
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Placement stream" htmlFor="ra-stream" required>
            <select
              id="ra-stream"
              className={selectControlClass}
              value={effectiveStreamId}
              onChange={(e) => setStreamId(e.target.value)}
              required
            >
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Reference no." htmlFor="ra-ref">
          <input
            id="ra-ref"
            type="text"
            className={inputControlClass}
            value={referenceNo}
            onChange={(e) => setReferenceNo(e.target.value)}
          />
        </Field>

        <Field label="Re-admission reason" htmlFor="ra-reason" required>
          <textarea
            id="ra-reason"
            rows={2}
            required
            minLength={3}
            className={textareaControlClass}
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel="Complete re-admission" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function ReverseStatusModal({ schoolId, student, meta, onClose, onSaved }) {
  const years = meta?.academicYears || [];
  const classes = useMemo(() => meta?.classLevels || [], [meta?.classLevels]);
  const [reason, setReason] = useState("");
  const [effectiveDate, setEffectiveDate] = useState(todayInputDate());
  const [academicYearId, setAcademicYearId] = useState("");
  const [classLevelId, setClassLevelId] = useState("");
  const streams = useMemo(
    () => classes.find((c) => c.id === classLevelId)?.streams || [],
    [classes, classLevelId],
  );
  const [streamId, setStreamId] = useState("");

  const mutation = useMutation({
    mutationFn: () =>
      reverseStudentStatus({
        schoolId,
        studentId: student.id,
        reason: reason.trim(),
        effectiveDate,
        ...(academicYearId && streamId ? { academicYearId, streamId } : {}),
      }),
    onSuccess: () => {
      notifySuccess(`Terminal status reversed for ${student.fullName}.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={`Reverse terminal status · ${student.fullName}`}
      subtitle={`Current terminal status: ${student.lifecycleStatus}. Administrator override requires a documented reason.`}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Field label="Effective date" htmlFor="rev-date" required>
          <input
            id="rev-date"
            type="date"
            className={inputControlClass}
            value={effectiveDate}
            onChange={(e) => setEffectiveDate(e.target.value)}
            required
          />
        </Field>

        <Field label="Documented administrator reason" htmlFor="rev-reason" required>
          <textarea
            id="rev-reason"
            rows={3}
            required
            minLength={5}
            className={textareaControlClass}
            placeholder="e.g. Board appeal decision overturned expulsion / graduation corrected"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>

        <div className="rounded-2xl border border-line bg-page/60 p-3.5">
          <p className="mb-2 text-xs font-semibold text-deep">
            Optional: place into class upon reversal
          </p>
          <div className="grid gap-2.5 sm:grid-cols-3">
            <select
              aria-label="Reversal academic year"
              className={selectControlClass}
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
            >
              <option value="">No enrollment change</option>
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Reversal class level"
              className={selectControlClass}
              value={classLevelId}
              onChange={(e) => {
                setClassLevelId(e.target.value);
                setStreamId("");
              }}
            >
              <option value="">Class level</option>
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            <select
              aria-label="Reversal stream"
              className={selectControlClass}
              value={streamId}
              onChange={(e) => setStreamId(e.target.value)}
              disabled={!classLevelId}
            >
              <option value="">Stream</option>
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <ModalFooter onClose={onClose} submitLabel="Reverse status" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function WaiveClearanceModal({ schoolId, studentId, studentName, onClose, onSaved }) {
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      waiveExitClearance({
        schoolId,
        studentId,
        reason: reason.trim(),
      }),
    onSuccess: () => {
      notifySuccess(`Exit clearance waived for ${studentName}.`);
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal title={`Waive exit clearance · ${studentName}`} onClose={onClose}>
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <Field label="Reason for waiver" htmlFor="waive-reason" required>
          <textarea
            id="waive-reason"
            rows={3}
            required
            minLength={3}
            className={textareaControlClass}
            placeholder="e.g. Principal approved clearance waiver pending bursary payment plan"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        </Field>
        <ModalFooter onClose={onClose} submitLabel="Confirm waiver" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function TransferInModal({ schoolId, meta, onClose, onSaved }) {
  const classes = useMemo(() => meta?.classLevels || [], [meta?.classLevels]);
  const years = meta?.academicYears || [];
  const [previousSchool, setPreviousSchool] = useState("");
  const [previousClass, setPreviousClass] = useState("");
  const [previousAdmissionNo, setPreviousAdmissionNo] = useState("");
  const [previousResultsSummary, setPreviousResultsSummary] = useState("");
  const [documentsText, setDocumentsText] = useState(
    "Transfer Letter, Previous Report Card",
  );
  const [placementClassLevelId, setPlacementClassLevelId] = useState(classes[0]?.id || "");
  const streams = useMemo(
    () => classes.find((c) => c.id === placementClassLevelId)?.streams || [],
    [classes, placementClassLevelId],
  );
  const [placementStreamId, setPlacementStreamId] = useState(streams[0]?.id || "");
  const effectiveStreamId =
    placementStreamId === ""
      ? ""
      : streams.find((s) => s.id === placementStreamId)?.id || streams[0]?.id || "";
  const [academicYearId, setAcademicYearId] = useState(
    years.find((y) => y.isCurrent)?.id || years[0]?.id || "",
  );

  const mutation = useMutation({
    mutationFn: () =>
      createTransferIn({
        schoolId,
        previousSchool: previousSchool.trim(),
        previousClass: previousClass.trim(),
        previousAdmissionNo: previousAdmissionNo.trim() || null,
        previousResultsSummary: previousResultsSummary.trim() || null,
        documentsReceived: documentsText
          .split(",")
          .map((d) => d.trim())
          .filter(Boolean),
        placementClassLevelId,
        placementStreamId: effectiveStreamId || null,
        academicYearId: academicYearId || null,
      }),
    onSuccess: () => {
      notifySuccess("Incoming transfer recorded for placement approval.");
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title="Record incoming transfer"
      subtitle="Capture previous school details and requested placement. Previous results remain reference-only."
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Previous school" htmlFor="ti-school" required>
            <input
              id="ti-school"
              type="text"
              required
              minLength={2}
              className={inputControlClass}
              value={previousSchool}
              onChange={(e) => setPreviousSchool(e.target.value)}
            />
          </Field>
          <Field label="Previous class" htmlFor="ti-class" required>
            <input
              id="ti-class"
              type="text"
              required
              className={inputControlClass}
              placeholder="e.g. Grade 6"
              value={previousClass}
              onChange={(e) => setPreviousClass(e.target.value)}
            />
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Previous admission no." htmlFor="ti-adm">
            <input
              id="ti-adm"
              type="text"
              className={inputControlClass}
              value={previousAdmissionNo}
              onChange={(e) => setPreviousAdmissionNo(e.target.value)}
            />
          </Field>
          <Field label="Target academic year" htmlFor="ti-year">
            <select
              id="ti-year"
              className={selectControlClass}
              value={academicYearId}
              onChange={(e) => setAcademicYearId(e.target.value)}
            >
              {years.map((y) => (
                <option key={y.id} value={y.id}>
                  {y.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Placement class" htmlFor="ti-pclass" required>
            <select
              id="ti-pclass"
              className={selectControlClass}
              value={placementClassLevelId}
              onChange={(e) => {
                const nextClassId = e.target.value;
                setPlacementClassLevelId(nextClassId);
                const nextFirstStream =
                  classes.find((c) => c.id === nextClassId)?.streams?.[0]?.id || "";
                setPlacementStreamId(nextFirstStream);
              }}
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Placement stream" htmlFor="ti-pstream">
            <select
              id="ti-pstream"
              className={selectControlClass}
              value={effectiveStreamId}
              onChange={(e) => setPlacementStreamId(e.target.value)}
            >
              <option value="">Assign later</option>
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
            </select>
          </Field>
        </div>

        <Field label="Documents received (comma-separated)" htmlFor="ti-docs">
          <input
            id="ti-docs"
            type="text"
            className={inputControlClass}
            value={documentsText}
            onChange={(e) => setDocumentsText(e.target.value)}
          />
        </Field>

        <Field
          label="Previous school results summary (reference only)"
          htmlFor="ti-results"
        >
          <textarea
            id="ti-results"
            rows={2}
            className={textareaControlClass}
            placeholder="e.g. Term 2 average 74% — Meeting Expectations"
            value={previousResultsSummary}
            onChange={(e) => setPreviousResultsSummary(e.target.value)}
          />
        </Field>

        <ModalFooter onClose={onClose} submitLabel="Record transfer in" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}

export function PromotionRuleModal({ schoolId, meta, initialRule, onClose, onSaved }) {
  const classes = meta?.classLevels || [];
  const [classLevelId, setClassLevelId] = useState(
    initialRule?.classLevelId || classes[0]?.id || "",
  );
  const [minAverage, setMinAverage] = useState(initialRule?.minAverage ?? 50);
  const [requireFeeClearance, setRequireFeeClearance] = useState(
    Boolean(initialRule?.requireFeeClearance),
  );
  const [autoGraduateFinalClass, setAutoGraduateFinalClass] = useState(
    initialRule?.autoGraduateFinalClass !== false,
  );
  const [isActive, setIsActive] = useState(initialRule?.isActive !== false);
  const [requiredSubjects, setRequiredSubjects] = useState(
    initialRule?.requiredSubjects || [],
  );

  const mutation = useMutation({
    mutationFn: () =>
      upsertPromotionRule({
        schoolId,
        classLevelId,
        minAverage: Number(minAverage || 0),
        requireFeeClearance,
        autoGraduateFinalClass,
        isActive,
        requiredSubjects: requiredSubjects.filter((s) => s.subjectCode || s.name),
      }),
    onSuccess: () => {
      notifySuccess("Promotion rule saved.");
      onSaved?.();
      onClose();
    },
    onError: notifyError,
  });

  return (
    <TransitionModal
      title={initialRule ? "Edit promotion rule" : "Configure class promotion rule"}
      onClose={onClose}
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          mutation.mutate();
        }}
      >
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Class level" htmlFor="rule-cls" required>
            <select
              id="rule-cls"
              className={selectControlClass}
              value={classLevelId}
              onChange={(e) => setClassLevelId(e.target.value)}
              disabled={Boolean(initialRule)}
              required
            >
              {classes.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </Field>
          <Field label="Minimum average (%)" htmlFor="rule-min" required>
            <input
              id="rule-min"
              type="number"
              min={0}
              max={100}
              step="0.5"
              className={inputControlClass}
              value={minAverage}
              onChange={(e) => setMinAverage(e.target.value)}
              required
            />
          </Field>
        </div>

        <div className="space-y-2 rounded-2xl border border-line bg-page/60 p-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-semibold text-deep">
              Required subjects (optional)
            </span>
            <button
              type="button"
              onClick={() =>
                setRequiredSubjects((prev) => [
                  ...prev,
                  { subjectCode: "", name: "", minScore: 45 },
                ])
              }
              className="inline-flex items-center gap-1 rounded-lg border border-line bg-white px-2.5 py-1 text-xs font-semibold text-forest hover:bg-mint/20"
            >
              <Plus className="size-3.5" />
              Add subject
            </button>
          </div>
          {requiredSubjects.length === 0 ? (
            <p className="text-xs text-muted">No individual subject minimums required.</p>
          ) : (
            <div className="space-y-2">
              {requiredSubjects.map((req, idx) => (
                <div key={idx} className="grid grid-cols-12 gap-2">
                  <input
                    aria-label={`Subject code ${idx + 1}`}
                    placeholder="Code (MAT)"
                    className={`${inputControlClass} col-span-3 h-9 text-xs`}
                    value={req.subjectCode || ""}
                    onChange={(e) => {
                      const next = [...requiredSubjects];
                      next[idx] = { ...next[idx], subjectCode: e.target.value.toUpperCase() };
                      setRequiredSubjects(next);
                    }}
                  />
                  <input
                    aria-label={`Subject name ${idx + 1}`}
                    placeholder="Subject name"
                    className={`${inputControlClass} col-span-5 h-9 text-xs`}
                    value={req.name || ""}
                    onChange={(e) => {
                      const next = [...requiredSubjects];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setRequiredSubjects(next);
                    }}
                  />
                  <input
                    aria-label={`Minimum score ${idx + 1}`}
                    type="number"
                    min={0}
                    max={100}
                    className={`${inputControlClass} col-span-3 h-9 text-xs`}
                    value={req.minScore ?? 45}
                    onChange={(e) => {
                      const next = [...requiredSubjects];
                      next[idx] = { ...next[idx], minScore: Number(e.target.value || 0) };
                      setRequiredSubjects(next);
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`Remove subject ${idx + 1}`}
                    onClick={() =>
                      setRequiredSubjects((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="col-span-1 grid place-items-center rounded-lg text-muted hover:bg-error-soft hover:text-error"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="space-y-2">
          <label className="flex items-center gap-2.5 text-sm text-deep">
            <input
              type="checkbox"
              checked={requireFeeClearance}
              onChange={(e) => setRequireFeeClearance(e.target.checked)}
              className="size-4 rounded border-line text-forest focus:ring-forest"
            />
            Require fee clearance before promotion
          </label>
          <label className="flex items-center gap-2.5 text-sm text-deep">
            <input
              type="checkbox"
              checked={autoGraduateFinalClass}
              onChange={(e) => setAutoGraduateFinalClass(e.target.checked)}
              className="size-4 rounded border-line text-forest focus:ring-forest"
            />
            Automatically propose graduation for final class level
          </label>
          <label className="flex items-center gap-2.5 text-sm text-deep">
            <input
              type="checkbox"
              checked={isActive}
              onChange={(e) => setIsActive(e.target.checked)}
              className="size-4 rounded border-line text-forest focus:ring-forest"
            />
            Rule active
          </label>
        </div>

        <ModalFooter onClose={onClose} submitLabel="Save rule" isPending={mutation.isPending} />
      </form>
    </TransitionModal>
  );
}
