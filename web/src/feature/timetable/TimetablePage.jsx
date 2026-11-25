import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
  BarChart3,
  CalendarClock,
  CalendarRange,
  Settings2,
  UserCheck,
} from "lucide-react";
import { useAuth } from "../../lib/useAuth.js";
import { getParentAttendanceOverview } from "../../lib/attendanceApi.js";
import {
  exportTimetableFile,
  getMyTimetable,
  getParentChildTimetable,
  getTimetableMeta,
  listTeacherAvailabilities,
  listTimetableVersions,
} from "../../lib/timetableApi.js";
import { notifyError } from "../../lib/notifications.js";
import {
  AllocationsAndSetupTab,
  TeacherAvailabilityForm,
} from "./AllocationsAndSetupTab.jsx";
import { PortalTimetableView } from "./PortalTimetableView.jsx";
import { SubstitutionsAndLogsTab } from "./SubstitutionsAndLogsTab.jsx";
import { TimetableGridEditorTab } from "./TimetableGridEditorTab.jsx";
import { TimetableReportsTab } from "./TimetableReportsTab.jsx";
import { WEEKDAY_LABELS, triggerFileDownload } from "./timetableConstants.js";

function ParentTimetablePortal({ schoolId, actor }) {
  const overviewQuery = useQuery({
    queryKey: ["attendance", "parent-overview", schoolId, actor?.id],
    queryFn: () => getParentAttendanceOverview({ schoolId, actor }),
  });

  const children = overviewQuery.data?.children || [];
  const [selectedChildId, setSelectedChildId] = useState("");
  const activeChildId = selectedChildId || children[0]?.id || "";
  const activeChild = children.find((c) => c.id === activeChildId) || children[0];

  const timetableQuery = useQuery({
    queryKey: ["timetable", "parent-child", schoolId, activeChildId],
    queryFn: () =>
      getParentChildTimetable(activeChildId, { schoolId, actor }),
    enabled: Boolean(activeChildId),
  });

  const ttData = timetableQuery.data;

  const handleExport = async (format) => {
    if (!ttData?.version?.id) return;
    try {
      const file = await exportTimetableFile(ttData.version.id, {
        format,
        schoolId,
        streamId: ttData.stream?.id,
      });
      triggerFileDownload(file.content, file.filename, file.mimeType);
    } catch (err) {
      notifyError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h1 className="text-lg font-semibold text-deep">Child Class Timetable</h1>
          <p className="mt-0.5 text-xs text-muted">
            Read-only weekly schedule for your linked learner&apos;s class.
          </p>
        </div>
        {children.length > 0 ? (
          <div className="flex flex-wrap gap-2">
            {children.map((child) => (
              <button
                key={child.id}
                type="button"
                onClick={() => setSelectedChildId(child.id)}
                className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                  child.id === activeChildId
                    ? "bg-forest text-white"
                    : "border border-line bg-white text-deep hover:bg-canvas"
                }`}
              >
                {child.fullName}
              </button>
            ))}
          </div>
        ) : null}
      </section>

      {activeChild ? (
        <PortalTimetableView
          title={activeChild.fullName}
          subtitle={ttData?.stream?.label || activeChild.streamLabel || "Class timetable"}
          version={ttData?.version}
          settings={ttData?.settings}
          periods={ttData?.periods}
          entries={ttData?.entries}
          onExportCsv={() => handleExport("csv")}
          onExportHtml={() => handleExport("html")}
        />
      ) : (
        <div className="rounded-2xl border border-line bg-surface p-8 text-center text-sm text-muted">
          No linked learners found on your parent profile.
        </div>
      )}
    </div>
  );
}

function StudentTimetablePortal({ schoolId, actor }) {
  const myQuery = useQuery({
    queryKey: ["timetable", "my-timetable", schoolId, actor?.id],
    queryFn: () => getMyTimetable({ schoolId, actor }),
  });

  const ttData = myQuery.data;

  const handleExport = async (format) => {
    if (!ttData?.version?.id) return;
    try {
      const file = await exportTimetableFile(ttData.version.id, {
        format,
        schoolId,
        streamId: ttData.stream?.id,
      });
      triggerFileDownload(file.content, file.filename, file.mimeType);
    } catch (err) {
      notifyError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <h1 className="text-lg font-semibold text-deep">My Class Timetable</h1>
        <p className="mt-0.5 text-xs text-muted">
          Weekly published lessons, rooms, and break periods for your class.
        </p>
      </section>
      <PortalTimetableView
        title={ttData?.student?.fullName || actor?.fullName || "Student Timetable"}
        subtitle={ttData?.stream?.label || "Class Schedule"}
        version={ttData?.version}
        settings={ttData?.settings}
        periods={ttData?.periods}
        entries={ttData?.entries}
        onExportCsv={() => handleExport("csv")}
        onExportHtml={() => handleExport("html")}
      />
    </div>
  );
}

function TeacherTimetablePortal({ schoolId, actor }) {
  const [tab, setTab] = useState("my");
  const [termId, setTermId] = useState("");
  const [versionId, setVersionId] = useState("");

  const metaQuery = useQuery({
    queryKey: ["timetable", "meta", schoolId, actor?.id],
    queryFn: () => getTimetableMeta({ schoolId, actor }),
  });
  const meta = metaQuery.data;
  const terms = meta?.terms || [];
  const activeTermId =
    termId || terms.find((t) => t.isCurrent)?.id || terms[0]?.id || "";

  const myQuery = useQuery({
    queryKey: ["timetable", "my-timetable", schoolId, actor?.id, activeTermId],
    queryFn: () => getMyTimetable({ schoolId, actor, termId: activeTermId || undefined }),
  });

  const availQuery = useQuery({
    queryKey: ["timetable", "availability", schoolId, activeTermId, actor?.id],
    queryFn: () =>
      listTeacherAvailabilities({
        schoolId,
        actor,
        termId: activeTermId || undefined,
      }),
    enabled: Boolean(activeTermId),
  });

  const versionsQuery = useQuery({
    queryKey: ["timetable", "versions", schoolId, activeTermId],
    queryFn: () => listTimetableVersions({ schoolId, termId: activeTermId }),
    enabled: Boolean(activeTermId),
  });
  const versions = versionsQuery.data || [];
  const activeVersionId =
    versionId ||
    versions.find((v) => v.status === "PUBLISHED")?.id ||
    versions[0]?.id ||
    "";

  const ttData = myQuery.data;

  const handleExport = async (format) => {
    if (!ttData?.version?.id) return;
    try {
      const file = await exportTimetableFile(ttData.version.id, {
        format,
        schoolId,
        teacherId: ttData.teacher?.id,
      });
      triggerFileDownload(file.content, file.filename, file.mimeType);
    } catch (err) {
      notifyError(err.message);
    }
  };

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h1 className="text-lg font-semibold text-deep">Teacher Timetable</h1>
          <p className="mt-0.5 text-xs text-muted">
            Personal teaching schedule, assigned cover duties, and availability preferences.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            { id: "my", label: "My Schedule & Covers" },
            { id: "availability", label: "Availability Requests" },
            { id: "school", label: "School Views" },
          ].map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                tab === item.id
                  ? "bg-forest text-white"
                  : "border border-line bg-white text-deep hover:bg-canvas"
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </section>

      {tab === "my" ? (
        <PortalTimetableView
          title={ttData?.teacher?.fullName || actor?.fullName || "My Timetable"}
          subtitle="Weekly lessons & assigned cover classes"
          version={ttData?.version}
          settings={ttData?.settings}
          periods={ttData?.periods}
          entries={ttData?.entries}
          substitutions={ttData?.substitutions}
          onExportCsv={() => handleExport("csv")}
          onExportHtml={() => handleExport("html")}
        />
      ) : null}

      {tab === "availability" && meta ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <h2 className="text-sm font-semibold text-deep">
            Request Unavailable or Preferred-Off Slots
          </h2>
          <p className="mt-0.5 mb-3 text-xs text-muted">
            Submissions remain Pending until reviewed by an Administrator.
          </p>
          <TeacherAvailabilityForm
            schoolId={schoolId}
            actor={actor}
            meta={meta}
            selectedTermId={activeTermId}
            isAdmin={false}
          />
          <div className="mt-4 divide-y divide-line">
            {(availQuery.data?.availabilities || []).map((item) => (
              <div
                key={item.id}
                className="flex items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <span className="font-medium text-deep">
                    {WEEKDAY_LABELS[item.dayOfWeek]} · {item.periodName}
                  </span>
                  <span className="ml-2 text-muted">
                    {item.availability}
                    {item.reason ? ` · ${item.reason}` : ""}
                  </span>
                </div>
                <span className="font-semibold text-deep">{item.approvalStatus}</span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      {tab === "school" && meta ? (
        <TimetableGridEditorTab
          schoolId={schoolId}
          actor={actor}
          meta={meta}
          terms={terms}
          versions={versions}
          selectedTermId={activeTermId}
          onSelectTermId={setTermId}
          selectedVersionId={activeVersionId}
          onSelectVersionId={setVersionId}
          readOnly
        />
      ) : null}
    </div>
  );
}

export function TimetablePage() {
  const user = useAuth((state) => state.user);
  const schoolId = user?.schoolId || user?.school?.id || null;
  const role = String(user?.role || "").toUpperCase();

  const [activeTab, setActiveTab] = useState("builder");
  const [selectedTermId, setSelectedTermId] = useState("");
  const [selectedVersionId, setSelectedVersionId] = useState("");

  const isParent = role === "PARENT";
  const isStudent = role === "STUDENT";
  const isTeacher = role === "TEACHER";

  const metaQuery = useQuery({
    queryKey: ["timetable", "meta", schoolId, user?.id],
    queryFn: () => getTimetableMeta({ schoolId, actor: user }),
    enabled: !isParent && !isStudent && !isTeacher,
  });

  const meta = metaQuery.data;
  const terms = meta?.terms || [];
  const activeTermId =
    selectedTermId ||
    terms.find((t) => t.isCurrent)?.id ||
    terms[0]?.id ||
    "";

  const versionsQuery = useQuery({
    queryKey: ["timetable", "versions", schoolId, activeTermId],
    queryFn: () => listTimetableVersions({ schoolId, termId: activeTermId }),
    enabled: !isParent && !isStudent && !isTeacher && Boolean(activeTermId),
  });

  const versions = versionsQuery.data || [];
  const activeVersionId =
    versions.some((v) => v.id === selectedVersionId)
      ? selectedVersionId
      : versions.find((v) => v.status === "DRAFT")?.id ||
        versions.find((v) => v.status === "PUBLISHED")?.id ||
        versions[0]?.id ||
        "";

  if (isParent) {
    return <ParentTimetablePortal schoolId={schoolId} actor={user} />;
  }
  if (isStudent) {
    return <StudentTimetablePortal schoolId={schoolId} actor={user} />;
  }
  if (isTeacher) {
    return <TeacherTimetablePortal schoolId={schoolId} actor={user} />;
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h1 className="text-lg font-semibold text-deep">
            Timetable & Scheduling
          </h1>
          <p className="mt-0.5 text-xs text-muted">
            Build conflict-free class, teacher, and room schedules, manage allocations, and assign daily teacher cover.
          </p>
        </div>

        <nav
          aria-label="Timetable sections"
          className="flex flex-wrap gap-2 print:hidden"
        >
          {[
            { id: "builder", label: "Timetable Builder", icon: CalendarRange },
            { id: "setup", label: "Allocations & Setup", icon: Settings2 },
            { id: "substitutions", label: "Substitutions & Logs", icon: UserCheck },
            { id: "reports", label: "Reports", icon: BarChart3 },
          ].map((tab) => {
            const Icon = tab.icon;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                  activeTab === tab.id
                    ? "bg-forest text-white"
                    : "border border-line bg-white text-deep hover:bg-canvas"
                }`}
              >
                <Icon className="size-3.5" aria-hidden="true" />
                {tab.label}
              </button>
            );
          })}
        </nav>
      </section>

      {metaQuery.isLoading ? (
        <div className="flex items-center gap-2 rounded-2xl border border-line bg-surface p-8 text-sm text-muted">
          <CalendarClock className="size-4" aria-hidden="true" />
          Loading school timetable data…
        </div>
      ) : null}

      {meta && activeTab === "builder" ? (
        <TimetableGridEditorTab
          schoolId={schoolId}
          actor={user}
          meta={meta}
          terms={terms}
          versions={versions}
          selectedTermId={activeTermId}
          onSelectTermId={(id) => {
            setSelectedTermId(id);
            setSelectedVersionId("");
          }}
          selectedVersionId={activeVersionId}
          onSelectVersionId={setSelectedVersionId}
        />
      ) : null}

      {meta && activeTab === "setup" ? (
        <AllocationsAndSetupTab
          schoolId={schoolId}
          actor={user}
          meta={meta}
          selectedTermId={activeTermId}
          selectedVersionId={activeVersionId}
        />
      ) : null}

      {meta && activeTab === "substitutions" ? (
        <SubstitutionsAndLogsTab
          schoolId={schoolId}
          actor={user}
          selectedVersionId={activeVersionId}
        />
      ) : null}

      {meta && activeTab === "reports" ? (
        <TimetableReportsTab
          schoolId={schoolId}
          selectedTermId={activeTermId}
          selectedVersionId={activeVersionId}
          settings={meta.settings}
        />
      ) : null}
    </div>
  );
}
