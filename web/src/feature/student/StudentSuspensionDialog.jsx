import { useState } from "react";
import { ConfirmationDialog } from "../../components/ui/ConfirmationDialog.jsx";
import { FormTextarea } from "../../components/onboarding/FormTextarea.jsx";

export function StudentSuspensionDialog({
  studentName,
  isSuspended,
  isPending,
  onConfirm,
  onCancel,
}) {
  const [reason, setReason] = useState("");

  return (
    <ConfirmationDialog
      title={
        isSuspended
          ? `Lift ${studentName}'s suspension?`
          : `Suspend ${studentName}?`
      }
      description={
        isSuspended
          ? "Student access will be restored. Linked parents regain access only if they have no other suspended students."
          : "The student and all linked parent accounts will be blocked from accessing the system until the suspension is lifted."
      }
      confirmLabel={isSuspended ? "Lift suspension" : "Suspend student"}
      confirmDisabled={!isSuspended && reason.trim().length < 3}
      isPending={isPending}
      isDestructive={!isSuspended}
      onConfirm={() => onConfirm(isSuspended ? undefined : reason.trim())}
      onCancel={onCancel}
    >
      {isSuspended ? null : (
        <FormTextarea
          id="student-suspension-reason"
          label="Reason for suspension"
          rows={3}
          hint="Required. This reason is recorded in the student audit history."
          registration={{
            value: reason,
            required: true,
            maxLength: 500,
            onChange: (event) => setReason(event.target.value),
          }}
        />
      )}
    </ConfirmationDialog>
  );
}
