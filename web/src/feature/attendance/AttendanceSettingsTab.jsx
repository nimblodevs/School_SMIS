import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Plus, Save, Trash2 } from "lucide-react";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  createAbsenceReason,
  createSchoolClosure,
  deleteSchoolClosure,
  getAttendancePolicy,
  listAbsenceReasons,
  listSchoolClosures,
  updateAbsenceReason,
  updateAttendancePolicy,
} from "../../lib/attendanceApi.js";

export function AttendanceSettingsTab({ schoolId }) {
  const queryClient = useQueryClient();

  const policyQuery = useQuery({
    queryKey: ["attendance", "policy", schoolId],
    queryFn: () => getAttendancePolicy({ schoolId }),
  });

  const reasonsQuery = useQuery({
    queryKey: ["attendance", "reasons", schoolId, "all"],
    queryFn: () => listAbsenceReasons({ schoolId, includeInactive: true }),
  });

  const closuresQuery = useQuery({
    queryKey: ["attendance", "closures", schoolId],
    queryFn: () => listSchoolClosures({ schoolId }),
  });

  const [policyEdits, setPolicyEdits] = useState(null);
  const [reasonCode, setReasonCode] = useState("");
  const [reasonName, setReasonName] = useState("");
  const [reasonExcusing, setReasonExcusing] = useState(true);
  const [reasonSensitive, setReasonSensitive] = useState(false);

  const [closureDate, setClosureDate] = useState("");
  const [closureEndDate, setClosureEndDate] = useState("");
  const [closureTitle, setClosureTitle] = useState("");
  const [closureType, setClosureType] = useState("CLOSURE");

  const basePolicyForm = useMemo(() => {
    if (!policyQuery.data) return null;
    return {
      lateAfterTime: String(policyQuery.data.lateAfterTime || "08:15").slice(0, 5),
      minPresentPercent: Number(policyQuery.data.minPresentPercent ?? 85),
      consecutiveAbsenceAlert: Number(policyQuery.data.consecutiveAbsenceAlert ?? 3),
      chronicAbsenceThreshold: Number(policyQuery.data.chronicAbsenceThreshold ?? 80),
      lockAfterDays: Number(policyQuery.data.lockAfterDays ?? 2),
      lessonAttendanceEnabled: Boolean(policyQuery.data.lessonAttendanceEnabled),
      excusedCountsAsPresent: Boolean(policyQuery.data.excusedCountsAsPresent),
      notifyParentsOnAbsence: Boolean(policyQuery.data.notifyParentsOnAbsence),
    };
  }, [policyQuery.data]);

  const policyForm = policyEdits || basePolicyForm;

  const setPolicyForm = (updater) => {
    setPolicyEdits((prev) => {
      const current = prev || basePolicyForm;
      if (!current) return prev;
      return typeof updater === "function" ? updater(current) : updater;
    });
  };

  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ["attendance"] });
  };

  const policyMutation = useMutation({
    mutationFn: () => updateAttendancePolicy(policyForm, { schoolId }),
    onSuccess: () => {
      setPolicyEdits(null);
      invalidate();
      notifySuccess("Attendance policy saved.");
    },
    onError: (err) => notifyError(err),
  });

  const addReasonMutation = useMutation({
    mutationFn: () =>
      createAbsenceReason(
        {
          code: reasonCode.trim().toUpperCase(),
          name: reasonName.trim(),
          isExcusing: reasonExcusing,
          isSensitive: reasonSensitive,
        },
        { schoolId },
      ),
    onSuccess: () => {
      setReasonCode("");
      setReasonName("");
      invalidate();
      notifySuccess("Absence reason added.");
    },
    onError: (err) => notifyError(err),
  });

  const toggleReasonMutation = useMutation({
    mutationFn: ({ id, isActive }) =>
      updateAbsenceReason(id, { isActive }, { schoolId }),
    onSuccess: invalidate,
    onError: (err) => notifyError(err),
  });

  const addClosureMutation = useMutation({
    mutationFn: () =>
      createSchoolClosure(
        {
          date: closureDate,
          endDate: closureEndDate || null,
          title: closureTitle.trim(),
          type: closureType,
        },
        { schoolId },
      ),
    onSuccess: () => {
      setClosureDate("");
      setClosureEndDate("");
      setClosureTitle("");
      invalidate();
      notifySuccess("School closure added.");
    },
    onError: (err) => notifyError(err),
  });

  const deleteClosureMutation = useMutation({
    mutationFn: (id) => deleteSchoolClosure(id, { schoolId }),
    onSuccess: () => {
      invalidate();
      notifySuccess("School closure removed.");
    },
    onError: (err) => notifyError(err),
  });

  const reasons = reasonsQuery.data || [];
  const closures = closuresQuery.data || [];

  return (
    <div className="space-y-5">
      {policyForm ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line-soft pb-3">
            <div>
              <h2 className="text-base font-semibold text-deep">
                School Attendance Policy
              </h2>
              <p className="text-xs text-muted">
                Configure cutoff times, lock windows, alert thresholds, and per-lesson attendance.
              </p>
            </div>
            <button
              type="button"
              onClick={() => policyMutation.mutate()}
              disabled={policyMutation.isPending}
              className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
            >
              <Save aria-hidden="true" className="size-3.5" />
              {policyMutation.isPending ? "Saving…" : "Save Policy"}
            </button>
          </div>

          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Late After Time</span>
              <input
                type="time"
                value={policyForm.lateAfterTime}
                onChange={(e) =>
                  setPolicyForm((p) => ({ ...p, lateAfterTime: e.target.value }))
                }
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Min Present %</span>
              <input
                type="number"
                min={0}
                max={100}
                value={policyForm.minPresentPercent}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    minPresentPercent: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep tabular-nums"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Chronic Threshold %</span>
              <input
                type="number"
                min={0}
                max={100}
                value={policyForm.chronicAbsenceThreshold}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    chronicAbsenceThreshold: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep tabular-nums"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Consecutive Alert (days)</span>
              <input
                type="number"
                min={1}
                max={30}
                value={policyForm.consecutiveAbsenceAlert}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    consecutiveAbsenceAlert: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep tabular-nums"
              />
            </label>

            <label className="block space-y-1 text-xs font-medium text-muted">
              <span>Lock After (days)</span>
              <input
                type="number"
                min={0}
                max={90}
                value={policyForm.lockAfterDays}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    lockAfterDays: Number(e.target.value),
                  }))
                }
                className="w-full rounded-xl border border-line bg-page px-3 py-2 text-sm text-deep tabular-nums"
              />
            </label>
          </div>

          <div className="mt-4 flex flex-wrap gap-5 border-t border-line-soft pt-4 text-xs text-deep">
            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={policyForm.lessonAttendanceEnabled}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    lessonAttendanceEnabled: e.target.checked,
                  }))
                }
              />
              Enable per-lesson attendance mode
            </label>

            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={policyForm.excusedCountsAsPresent}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    excusedCountsAsPresent: e.target.checked,
                  }))
                }
              />
              Count Excused absences toward present rate
            </label>

            <label className="inline-flex items-center gap-2">
              <input
                type="checkbox"
                checked={policyForm.notifyParentsOnAbsence}
                onChange={(e) =>
                  setPolicyForm((p) => ({
                    ...p,
                    notifyParentsOnAbsence: e.target.checked,
                  }))
                }
              />
              Notify parents via Email &amp; SMS upon register submission
            </label>
          </div>
        </section>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-2">
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-deep">Absence Reasons</h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-[1fr_1.4fr_auto]">
            <input
              type="text"
              placeholder="Code (e.g. CLINIC)"
              value={reasonCode}
              onChange={(e) => setReasonCode(e.target.value)}
              className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
            <input
              type="text"
              placeholder="Reason label"
              value={reasonName}
              onChange={(e) => setReasonName(e.target.value)}
              className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
            <button
              type="button"
              disabled={!reasonCode.trim() || !reasonName.trim()}
              onClick={() => addReasonMutation.mutate()}
              className="inline-flex items-center justify-center gap-1 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
            >
              <Plus aria-hidden="true" className="size-3.5" />
              Add
            </button>
          </div>
          <div className="mt-2 flex gap-4 text-xs text-muted">
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={reasonExcusing}
                onChange={(e) => setReasonExcusing(e.target.checked)}
              />
              Counts as excused
            </label>
            <label className="inline-flex items-center gap-1.5">
              <input
                type="checkbox"
                checked={reasonSensitive}
                onChange={(e) => setReasonSensitive(e.target.checked)}
              />
              Sensitive privacy note
            </label>
          </div>

          <ul className="mt-4 divide-y divide-line-soft">
            {reasons.map((r) => (
              <li
                key={r.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-deep">
                    {r.name} <span className="text-muted">({r.code})</span>
                  </p>
                  <p className="text-muted">
                    {r.isExcusing ? "Excusing" : "Unexcused"}
                    {r.isSensitive ? " · Sensitive notes protected" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    toggleReasonMutation.mutate({
                      id: r.id,
                      isActive: !r.isActive,
                    })
                  }
                  className="rounded-lg border border-line bg-page px-2.5 py-1 font-semibold text-deep hover:bg-soft"
                >
                  {r.isActive ? "Active" : "Inactive"}
                </button>
              </li>
            ))}
          </ul>
        </section>

        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-base font-semibold text-deep">
            Non-Instructional Closures &amp; Breaks
          </h2>
          <div className="mt-3 grid gap-2 sm:grid-cols-2">
            <input
              type="date"
              value={closureDate}
              onChange={(e) => setClosureDate(e.target.value)}
              aria-label="Closure start date"
              className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
            <input
              type="date"
              value={closureEndDate}
              onChange={(e) => setClosureEndDate(e.target.value)}
              aria-label="Closure end date"
              className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
            <input
              type="text"
              placeholder="Closure title (e.g. Mid-Term Break)"
              value={closureTitle}
              onChange={(e) => setClosureTitle(e.target.value)}
              className="rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
            <div className="flex gap-2">
              <select
                value={closureType}
                onChange={(e) => setClosureType(e.target.value)}
                className="flex-1 rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
              >
                <option value="CLOSURE">Closure</option>
                <option value="BREAK">Term Break</option>
                <option value="HOLIDAY">Holiday</option>
              </select>
              <button
                type="button"
                disabled={!closureDate || !closureTitle.trim()}
                onClick={() => addClosureMutation.mutate()}
                className="inline-flex items-center gap-1 rounded-xl bg-forest px-3 py-2 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
              >
                <Plus aria-hidden="true" className="size-3.5" />
                Add
              </button>
            </div>
          </div>

          <ul className="mt-4 divide-y divide-line-soft">
            {closures.map((c) => (
              <li
                key={c.id}
                className="flex items-center justify-between gap-3 py-2.5 text-xs"
              >
                <div>
                  <p className="font-semibold text-deep">{c.title}</p>
                  <p className="text-muted tabular-nums">
                    {c.date}
                    {c.endDate ? ` to ${c.endDate}` : ""} · {c.type}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteClosureMutation.mutate(c.id)}
                  aria-label={`Remove ${c.title}`}
                  className="rounded-lg border border-line bg-page p-1.5 text-muted hover:text-error"
                >
                  <Trash2 aria-hidden="true" className="size-3.5" />
                </button>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}
