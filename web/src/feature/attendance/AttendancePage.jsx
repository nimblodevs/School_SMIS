import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  AlertTriangle,
  BarChart3,
  CalendarCheck2,
  ClipboardCheck,
  Settings2,
  UserCheck,
} from "lucide-react";
import { cn } from "../../lib/cn.js";
import { useAuth } from "../../lib/useAuth.js";
import {
  getAttendanceMeta,
  getStudentOwnAttendance,
} from "../../lib/attendanceApi.js";
import { AttendanceOverviewTab } from "./AttendanceOverviewTab.jsx";
import { AttendanceReportsTab } from "./AttendanceReportsTab.jsx";
import { AttendanceSettingsTab } from "./AttendanceSettingsTab.jsx";
import { ParentAttendancePortal } from "./ParentAttendancePortal.jsx";
import { RequestsAndCorrectionsTab } from "./RequestsAndCorrectionsTab.jsx";
import { RollCallTab } from "./RollCallTab.jsx";
import { StaffAttendanceTab } from "./StaffAttendanceTab.jsx";

function StudentOwnAttendanceView({ schoolId }) {
  const historyQuery = useQuery({
    queryKey: ["attendance", "my-attendance", schoolId],
    queryFn: () => getStudentOwnAttendance({ schoolId }),
  });

  const summary = historyQuery.data?.summary;
  const records = historyQuery.data?.records || [];

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h1 className="text-lg font-semibold text-deep">My Attendance</h1>
        <p className="mt-0.5 text-xs text-muted">
          Term attendance summary and daily roll call log.
        </p>
      </section>
      {summary ? (
        <div className="grid gap-4 sm:grid-cols-4">
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Attendance Rate</p>
            <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
              {summary.attendancePercent}%
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Present</p>
            <p className="mt-1 text-2xl font-bold text-forest tabular-nums">
              {summary.present}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Late / Excused</p>
            <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
              {summary.late} / {summary.excused}
            </p>
          </div>
          <div className="rounded-2xl border border-line bg-surface p-4">
            <p className="text-xs text-muted">Absent</p>
            <p className="mt-1 text-2xl font-bold text-error tabular-nums">
              {summary.absent}
            </p>
          </div>
        </div>
      ) : null}
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-deep">Roll Call History</h2>
        <div className="mt-3 divide-y divide-line-soft">
          {records.map((rec) => (
            <div
              key={rec.id}
              className="flex items-center justify-between gap-3 py-2.5 text-xs"
            >
              <span className="font-semibold text-deep tabular-nums">
                {rec.date} · {rec.streamLabel}
              </span>
              <span className="font-semibold text-muted">
                {rec.status.replaceAll("_", " ")}
              </span>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function AttendancePage() {
  const user = useAuth((state) => state.user);
  const schoolId =
    user?.schoolId ||
    window.sessionStorage.getItem("schoolSmisSupportSchoolId") ||
    undefined;

  const [selectedDate, setSelectedDate] = useState(() =>
    new Date().toISOString().slice(0, 10),
  );
  const [activeTab, setActiveTab] = useState("roll-call");

  const isParent = user?.role === "PARENT";
  const isStudent = user?.role === "STUDENT";
  const isAdminOrManager = [
    "SUPER_ADMIN",
    "ADMIN",
    "BRANCH_ADMIN",
    "MANAGER",
  ].includes(user?.role);
  const hasStaffAttendancePerm =
    isAdminOrManager ||
    (user?.role === "STAFF" && user?.modulePermissions?.includes("ATTENDANCE"));

  const metaQuery = useQuery({
    queryKey: ["attendance", "meta", schoolId, user?.id],
    queryFn: () => getAttendanceMeta({ schoolId, actor: user }),
    enabled: !isParent && !isStudent,
  });

  const tabs = useMemo(() => {
    const base = [
      { id: "roll-call", label: "Roll Call", icon: ClipboardCheck },
      { id: "overview", label: "Overview & Alerts", icon: AlertTriangle },
      { id: "requests", label: "Requests & Corrections", icon: CalendarCheck2 },
    ];
    if (hasStaffAttendancePerm) {
      base.push({ id: "staff", label: "Staff Attendance", icon: UserCheck });
      base.push({ id: "reports", label: "Reports & History", icon: BarChart3 });
    }
    if (isAdminOrManager) {
      base.push({ id: "settings", label: "Policy & Closures", icon: Settings2 });
    }
    return base;
  }, [hasStaffAttendancePerm, isAdminOrManager]);

  if (isParent) {
    return (
      <div className="mx-auto max-w-6xl space-y-5">
        <ParentAttendancePortal user={user} schoolId={schoolId} />
      </div>
    );
  }

  if (isStudent) {
    return (
      <div className="mx-auto max-w-5xl space-y-5">
        <StudentOwnAttendanceView schoolId={schoolId} />
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="rounded-2xl border border-line bg-surface p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-lg font-semibold text-deep">
              Attendance Management
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              Daily &amp; per-lesson registers, excuse workflows, locked corrections, staff sign-in, and chronic absence follow-up.
            </p>
          </div>
          <nav
            aria-label="Attendance workspace sections"
            className="flex flex-wrap gap-1.5"
          >
            {tabs.map((tab) => {
              const Icon = tab.icon;
              const isActive = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={cn(
                    "inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors",
                    isActive
                      ? "border-forest bg-mint/45 text-forest"
                      : "border-line bg-page text-muted hover:text-deep",
                  )}
                >
                  <Icon aria-hidden="true" className="size-3.5" />
                  {tab.label}
                </button>
              );
            })}
          </nav>
        </div>
      </header>

      {activeTab === "roll-call" ? (
        <RollCallTab
          meta={metaQuery.data}
          user={user}
          schoolId={schoolId}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      ) : null}

      {activeTab === "overview" ? (
        <AttendanceOverviewTab
          user={user}
          schoolId={schoolId}
          selectedDate={selectedDate}
        />
      ) : null}

      {activeTab === "requests" ? (
        <RequestsAndCorrectionsTab user={user} schoolId={schoolId} />
      ) : null}

      {activeTab === "staff" ? (
        <StaffAttendanceTab
          schoolId={schoolId}
          selectedDate={selectedDate}
          onDateChange={setSelectedDate}
        />
      ) : null}

      {activeTab === "reports" ? (
        <AttendanceReportsTab meta={metaQuery.data} schoolId={schoolId} />
      ) : null}

      {activeTab === "settings" ? (
        <AttendanceSettingsTab schoolId={schoolId} />
      ) : null}
    </div>
  );
}
