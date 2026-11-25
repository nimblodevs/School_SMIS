import { useMemo, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Save } from "lucide-react";
import { notifyError, notifySuccess } from "../../lib/notifications.js";
import {
  getDailyStaffAttendance,
  saveStaffAttendance,
} from "../../lib/attendanceApi.js";
import { cn } from "../../lib/cn.js";

const STAFF_STATUSES = [
  { value: "PRESENT", label: "Present" },
  { value: "LATE", label: "Late" },
  { value: "ABSENT", label: "Absent" },
  { value: "ON_LEAVE", label: "On leave" },
];

export function StaffAttendanceTab({ schoolId, selectedDate, onDateChange }) {
  const queryClient = useQueryClient();
  const [draftOverridesByDate, setDraftOverridesByDate] = useState({});

  const sheetQuery = useQuery({
    queryKey: ["attendance", "staff-sheet", schoolId, selectedDate],
    queryFn: () => getDailyStaffAttendance({ schoolId, date: selectedDate }),
  });

  const roster = useMemo(() => sheetQuery.data?.roster || [], [sheetQuery.data?.roster]);

  const drafts = useMemo(() => {
    const overrides = draftOverridesByDate[selectedDate] || {};
    const next = {};
    for (const row of roster) {
      const key = row.teacherId ? `T:${row.teacherId}` : `S:${row.staffId}`;
      const base = {
        teacherId: row.teacherId,
        staffId: row.staffId,
        status: row.status === "UNMARKED" ? "PRESENT" : row.status,
        checkIn: row.checkIn ? row.checkIn.slice(0, 5) : "",
        checkOut: row.checkOut ? row.checkOut.slice(0, 5) : "",
        note: row.note || "",
      };
      next[key] = overrides[key] ? { ...base, ...overrides[key] } : base;
    }
    return next;
  }, [roster, draftOverridesByDate, selectedDate]);

  const saveMutation = useMutation({
    mutationFn: () =>
      saveStaffAttendance(
        {
          date: selectedDate,
          entries: Object.values(drafts).map((d) => ({
            teacherId: d.teacherId || null,
            staffId: d.staffId || null,
            status: d.status,
            checkIn: d.checkIn || null,
            checkOut: d.checkOut || null,
            note: d.note || null,
          })),
        },
        { schoolId },
      ),
    onSuccess: () => {
      setDraftOverridesByDate((prev) => {
        const next = { ...prev };
        delete next[selectedDate];
        return next;
      });
      void queryClient.invalidateQueries({ queryKey: ["attendance", "staff-sheet"] });
      notifySuccess("Staff attendance saved.");
    },
    onError: (err) => notifyError(err),
  });

  const updateRow = (key, patch) => {
    setDraftOverridesByDate((prev) => ({
      ...prev,
      [selectedDate]: {
        ...(prev[selectedDate] || {}),
        [key]: {
          ...((prev[selectedDate] || {})[key] || {}),
          ...patch,
        },
      },
    }));
  };

  return (
    <section className="rounded-2xl border border-line bg-surface p-5">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-soft pb-4">
        <div>
          <h2 className="text-base font-semibold text-deep">
            Daily Staff &amp; Teacher Sign-In
          </h2>
          <p className="mt-0.5 text-xs text-muted">
            Approved leave requests from Payroll &amp; HR automatically appear as On Leave.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => onDateChange(e.target.value)}
            aria-label="Staff attendance date"
            className="rounded-xl border border-line bg-page px-3 py-2 text-xs font-medium text-deep"
          />
          <button
            type="button"
            disabled={roster.length === 0 || saveMutation.isPending}
            onClick={() => saveMutation.mutate()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-forest px-4 py-2 text-xs font-semibold text-on-forest hover:bg-forest-dark disabled:opacity-50"
          >
            <Save aria-hidden="true" className="size-3.5" />
            {saveMutation.isPending ? "Saving…" : "Save Staff Register"}
          </button>
        </div>
      </div>

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[680px] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-line-soft text-xs font-semibold text-muted">
              <th className="py-2.5 pr-3">Staff Member</th>
              <th className="py-2.5 pr-3">Status</th>
              <th className="py-2.5 pr-3">Check-in</th>
              <th className="py-2.5 pr-3">Check-out</th>
              <th className="py-2.5">Note</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-line-soft">
            {roster.map((row) => {
              const key = row.teacherId
                ? `T:${row.teacherId}`
                : `S:${row.staffId}`;
              const draft = drafts[key] || {
                status: row.status === "UNMARKED" ? "PRESENT" : row.status,
                checkIn: "",
                checkOut: "",
                note: row.note || "",
              };

              return (
                <tr key={key}>
                  <td className="py-3 pr-3">
                    <p className="font-semibold text-deep">{row.fullName}</p>
                    <p className="text-xs text-muted">
                      {row.roleLabel} · {row.employeeKey}
                      {row.autoLeave ? " · HR Leave synced" : ""}
                    </p>
                  </td>
                  <td className="py-3 pr-3">
                    <div className="flex flex-wrap gap-1">
                      {STAFF_STATUSES.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() => updateRow(key, { status: opt.value })}
                          className={cn(
                            "rounded-lg border px-2.5 py-1 text-xs font-semibold",
                            draft.status === opt.value
                              ? opt.value === "ABSENT"
                                ? "border-error bg-error-soft text-error"
                                : "border-forest bg-mint/45 text-forest"
                              : "border-line bg-page text-muted hover:text-deep",
                          )}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </td>
                  <td className="py-3 pr-3">
                    <input
                      type="time"
                      value={draft.checkIn}
                      onChange={(e) =>
                        updateRow(key, { checkIn: e.target.value })
                      }
                      aria-label={`Check in for ${row.fullName}`}
                      className="rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                    />
                  </td>
                  <td className="py-3 pr-3">
                    <input
                      type="time"
                      value={draft.checkOut}
                      onChange={(e) =>
                        updateRow(key, { checkOut: e.target.value })
                      }
                      aria-label={`Check out for ${row.fullName}`}
                      className="rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                    />
                  </td>
                  <td className="py-3">
                    <input
                      type="text"
                      value={draft.note}
                      onChange={(e) =>
                        updateRow(key, { note: e.target.value })
                      }
                      placeholder="Optional note…"
                      className="w-full rounded-lg border border-line bg-page px-2 py-1 text-xs text-deep"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}
