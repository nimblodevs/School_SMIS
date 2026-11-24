import { useState } from "react";
import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Download } from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { downloadCsvFile } from "../../lib/csvExport.js";
import {
  getCocurricularMetadata,
  getCocurricularReports,
} from "../../lib/cocurricularApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { CocurricularHeader } from "./CocurricularHeader.jsx";
import {
  ACTIVITY_STATUS_LABELS,
  ACTIVITY_TYPE_LABELS,
  EVENT_LEVEL_LABELS,
  cocurricularQueryKeys,
  formatShortDate,
  selectControlClass,
} from "./cocurricularConstants.jsx";

export function CocurricularReportsPage() {
  const user = useAuth((state) => state.user);
  const schoolId = user?.schoolId || "";

  const [reportTermId, setReportTermId] = useState("");
  const [reportActivityId, setReportActivityId] = useState("");
  const [reportClassId, setReportClassId] = useState("");

  const metaQuery = useQuery({
    queryKey: cocurricularQueryKeys.meta(schoolId),
    queryFn: ({ signal }) => getCocurricularMetadata({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  const reportsQuery = useQuery({
    queryKey: cocurricularQueryKeys.reports(schoolId, {
      termId: reportTermId || undefined,
      activityId: reportActivityId || undefined,
      classLevelId: reportClassId || undefined,
    }),
    queryFn: ({ signal }) =>
      getCocurricularReports(
        {
          schoolId,
          termId: reportTermId || undefined,
          activityId: reportActivityId || undefined,
          classLevelId: reportClassId || undefined,
        },
        { signal },
      ),
    enabled: Boolean(schoolId),
  });

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <div className="rounded-3xl border border-line bg-surface p-8 text-center text-sm text-muted">
          Choose a school in the top navigation to open Co-curricular reports.
        </div>
      </PageContainer>
    );
  }

  const terms = metaQuery.data?.terms || [];
  const classes = metaQuery.data?.classes || [];
  const reportsData = reportsQuery.data;

  const handleExportReportCsv = () => {
    if (!reportsData) return;
    downloadCsvFile({
      filename: "cocurricular-participation-report.csv",
      columns: [
        { header: "Activity", accessor: "name" },
        {
          header: "Type",
          accessor: (row) => ACTIVITY_TYPE_LABELS[row.type] || row.type,
        },
        {
          header: "Status",
          accessor: (row) => ACTIVITY_STATUS_LABELS[row.status] || row.status,
        },
        { header: "Members", accessor: "memberCount" },
        {
          header: "Capacity",
          accessor: (row) => row.maxMembers ?? "Unlimited",
        },
        { header: "Sessions", accessor: "sessionsCount" },
        {
          header: "Attendance rate",
          accessor: (row) => `${row.attendanceRate}%`,
        },
        { header: "Achievements", accessor: "achievementsCount" },
      ],
      rows: reportsData.byActivity || [],
    });
  };

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <CocurricularHeader section="reports" />

      <section className="space-y-6">
        <div className="flex flex-wrap items-end justify-between gap-3 rounded-2xl border border-line bg-surface p-4">
          <div className="grid flex-1 gap-3 sm:grid-cols-3">
            <label className="grid gap-1 text-xs font-semibold text-deep">
              Term
              <select
                aria-label="Report term filter"
                value={reportTermId}
                onChange={(e) => setReportTermId(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All terms</option>
                {terms.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-semibold text-deep">
              Activity
              <select
                aria-label="Report activity filter"
                value={reportActivityId}
                onChange={(e) => setReportActivityId(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All activities</option>
                {(reportsData?.byActivity || []).map((a) => (
                  <option key={a.activityId} value={a.activityId}>
                    {a.name}
                  </option>
                ))}
              </select>
            </label>

            <label className="grid gap-1 text-xs font-semibold text-deep">
              Class level
              <select
                aria-label="Report class filter"
                value={reportClassId}
                onChange={(e) => setReportClassId(e.target.value)}
                className={selectControlClass}
              >
                <option value="">All classes</option>
                {classes.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <button
            type="button"
            onClick={handleExportReportCsv}
            disabled={!reportsData?.byActivity?.length}
            className="inline-flex min-h-10 whitespace-nowrap shrink-0 items-center gap-2 rounded-xl border border-line bg-surface px-4 text-xs font-semibold text-forest transition hover:bg-mint/20 disabled:opacity-50"
          >
            <Download aria-hidden="true" className="size-4" />
            Export CSV
          </button>
        </div>

        {reportsQuery.isPending ? (
          <LoadingState label="Generating co-curricular report…" />
        ) : reportsQuery.isError ? (
          <RetryState
            label="Unable to load reports"
            onRetry={() => reportsQuery.refetch()}
          />
        ) : reportsData ? (
          <>
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <article className="rounded-2xl border border-line bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Participation rate
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                  {reportsData.summary?.participationRate ?? 0}%
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted">
                  {reportsData.summary?.participatingStudents || 0} of{" "}
                  {reportsData.summary?.totalActiveStudents || 0} active
                  students
                </p>
              </article>
              <article className="rounded-2xl border border-line bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Session attendance
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                  {reportsData.summary?.overallAttendanceRate ?? 0}%
                </p>
                <p className="mt-1 text-xs tabular-nums text-muted">
                  Across {reportsData.attendance?.total || 0} roll-call entries
                </p>
              </article>
              <article className="rounded-2xl border border-line bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Achievements recorded
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                  {reportsData.summary?.achievementsCount || 0}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Individual & team awards
                </p>
              </article>
              <article className="rounded-2xl border border-line bg-surface p-5">
                <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                  Students with no activity
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                  {reportsData.summary?.studentsWithoutActivityCount || 0}
                </p>
                <p className="mt-1 text-xs text-muted">
                  Active students not yet enrolled
                </p>
              </article>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="overflow-x-auto rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <h2 className="mb-3 text-base font-semibold text-deep">
                  Participation by activity
                </h2>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line-soft text-muted">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Activity</th>
                      <th className="px-2 py-2 text-right font-semibold">
                        Members
                      </th>
                      <th className="px-2 py-2 text-right font-semibold">
                        Sessions
                      </th>
                      <th className="pl-2 py-2 text-right font-semibold">
                        Attendance
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {(reportsData.byActivity || []).map((row) => (
                      <tr key={row.activityId}>
                        <td className="py-2.5 pr-3">
                          <Link
                            to={`/cocurricular/${row.activityId}`}
                            className="font-semibold text-deep hover:text-forest hover:underline"
                          >
                            {row.name}
                          </Link>
                          <span className="ml-1.5 text-muted">
                            · {ACTIVITY_TYPE_LABELS[row.type] || row.type}
                          </span>
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-deep">
                          {row.memberCount}
                          {row.maxMembers ? `/${row.maxMembers}` : ""}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-muted">
                          {row.sessionsCount}
                        </td>
                        <td className="pl-2 py-2.5 text-right font-semibold tabular-nums text-deep">
                          {row.attendanceRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>

              <section className="overflow-x-auto rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <h2 className="mb-3 text-base font-semibold text-deep">
                  Participation by class
                </h2>
                <table className="w-full text-left text-xs">
                  <thead className="border-b border-line-soft text-muted">
                    <tr>
                      <th className="py-2 pr-3 font-semibold">Class</th>
                      <th className="px-2 py-2 text-right font-semibold">
                        Active students
                      </th>
                      <th className="px-2 py-2 text-right font-semibold">
                        Participating
                      </th>
                      <th className="pl-2 py-2 text-right font-semibold">
                        Rate
                      </th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-soft">
                    {(reportsData.byClass || []).map((row) => (
                      <tr key={row.classLevelId}>
                        <td className="py-2.5 pr-3 font-semibold text-deep">
                          {row.className}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-muted">
                          {row.totalStudents}
                        </td>
                        <td className="px-2 py-2.5 text-right tabular-nums text-deep">
                          {row.participatingStudents}
                        </td>
                        <td className="pl-2 py-2.5 text-right font-semibold tabular-nums text-deep">
                          {row.participationRate}%
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            </div>

            <div className="grid gap-6 lg:grid-cols-2">
              <section className="overflow-x-auto rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <h2 className="mb-3 text-base font-semibold text-deep">
                  Students with no activity
                </h2>
                {reportsData.studentsWithoutActivity?.length ? (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-line-soft text-muted">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Student</th>
                        <th className="px-2 py-2 font-semibold">
                          Admission no
                        </th>
                        <th className="pl-2 py-2 font-semibold">Class</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-soft">
                      {reportsData.studentsWithoutActivity.map((stu) => (
                        <tr key={stu.id}>
                          <td className="py-2.5 pr-3 font-semibold text-deep">
                            {stu.fullName}
                          </td>
                          <td className="px-2 py-2.5 tabular-nums text-muted">
                            {stu.admissionNo || "—"}
                          </td>
                          <td className="pl-2 py-2.5 text-muted">
                            {[stu.className, stu.streamName]
                              .filter(Boolean)
                              .join(" · ") || "—"}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-sm text-muted">
                    Every eligible active student is enrolled in at least one
                    co-curricular activity.
                  </p>
                )}
              </section>

              <section className="overflow-x-auto rounded-3xl border border-line bg-surface p-5 shadow-sm">
                <h2 className="mb-3 text-base font-semibold text-deep">
                  Achievements
                </h2>
                {reportsData.achievements?.length ? (
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-line-soft text-muted">
                      <tr>
                        <th className="py-2 pr-3 font-semibold">Award</th>
                        <th className="px-2 py-2 font-semibold">
                          Recipient / team
                        </th>
                        <th className="pl-2 py-2 text-right font-semibold">
                          Date
                        </th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-soft">
                      {reportsData.achievements.map((ach) => (
                        <tr key={ach.id}>
                          <td className="py-2.5 pr-3">
                            <p className="font-semibold text-deep">
                              {ach.title}
                            </p>
                            <p className="text-muted">
                              {EVENT_LEVEL_LABELS[ach.level] || ach.level}
                              {ach.position ? ` · ${ach.position}` : ""}
                            </p>
                          </td>
                          <td className="px-2 py-2.5 text-deep">
                            {ach.studentName || ach.activityName || "Team"}
                          </td>
                          <td className="pl-2 py-2.5 text-right tabular-nums text-muted">
                            {formatShortDate(ach.date)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                ) : (
                  <p className="text-sm text-muted">
                    No achievements recorded for the selected filters.
                  </p>
                )}
              </section>
            </div>
          </>
        ) : null}
      </section>
    </PageContainer>
  );
}

export default CocurricularReportsPage;
