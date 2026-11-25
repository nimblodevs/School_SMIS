import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Download, Eye } from "lucide-react";
import {
  buildAttendanceReportCsvUrl,
  getAttendanceReports,
  getStudentAttendanceHistory,
} from "../../lib/attendanceApi.js";
import { isDevMockSessionActive } from "../../dev/devMockState.js";

export function AttendanceReportsTab({ meta, schoolId }) {
  const streams = meta?.streams || [];
  const terms = meta?.terms || [];
  const [termId, setTermId] = useState("");
  const [streamId, setStreamId] = useState("");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [selectedStudentId, setSelectedStudentId] = useState("");

  const reportQuery = useQuery({
    queryKey: [
      "attendance",
      "reports",
      schoolId,
      termId,
      streamId,
      fromDate,
      toDate,
    ],
    queryFn: () =>
      getAttendanceReports({
        schoolId,
        termId: termId || undefined,
        streamId: streamId || undefined,
        fromDate: fromDate || undefined,
        toDate: toDate || undefined,
      }),
  });

  const studentQuery = useQuery({
    queryKey: ["attendance", "student-history", schoolId, selectedStudentId],
    queryFn: () =>
      getStudentAttendanceHistory(selectedStudentId, { schoolId }),
    enabled: Boolean(selectedStudentId),
  });

  const report = reportQuery.data;
  const totals = report?.totals || {
    present: 0,
    late: 0,
    excused: 0,
    leftEarly: 0,
    absent: 0,
    totalMarked: 0,
    attendancePercent: 0,
  };
  const byStream = report?.byStream || [];
  const byStudent = report?.byStudent || [];

  const handleExportCsv = () => {
    if (isDevMockSessionActive()) {
      const headers = [
        "Admission No",
        "Student Name",
        "Stream",
        "Present",
        "Late",
        "Excused",
        "Left Early",
        "Absent",
        "Total Marked",
        "Attendance %",
      ];
      const csvRows = [
        headers.join(","),
        ...byStudent.map((s) =>
          [
            s.admissionNo,
            `"${String(s.studentName || "").replaceAll('"', '""')}"`,
            `"${String(s.streamLabel || "").replaceAll('"', '""')}"`,
            s.present,
            s.late,
            s.excused,
            s.leftEarly,
            s.absent,
            s.totalMarked,
            `${s.attendancePercent}%`,
          ].join(","),
        ),
      ];
      const blob = new Blob([csvRows.join("\n")], {
        type: "text/csv;charset=utf-8",
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = "attendance-report.csv";
      a.click();
      URL.revokeObjectURL(url);
      return;
    }

    const csvUrl = buildAttendanceReportCsvUrl({
      termId: termId || undefined,
      streamId: streamId || undefined,
      fromDate: fromDate || undefined,
      toDate: toDate || undefined,
    });
    const link = document.createElement("a");
    link.href = csvUrl;
    link.download = "attendance-report.csv";
    link.click();
  };

  return (
    <div className="space-y-5">
      <section className="rounded-2xl border border-line bg-surface p-5">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block space-y-1 text-xs font-medium text-muted">
            <span>Term</span>
            <select
              value={termId}
              onChange={(e) => setTermId(e.target.value)}
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            >
              <option value="">All terms</option>
              {terms.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs font-medium text-muted">
            <span>Stream</span>
            <select
              value={streamId}
              onChange={(e) => setStreamId(e.target.value)}
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            >
              <option value="">All streams</option>
              {streams.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.label}
                </option>
              ))}
            </select>
          </label>

          <label className="block space-y-1 text-xs font-medium text-muted">
            <span>From</span>
            <input
              type="date"
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
          </label>

          <label className="block space-y-1 text-xs font-medium text-muted">
            <span>To</span>
            <input
              type="date"
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              className="w-full rounded-xl border border-line bg-page px-3 py-2 text-xs text-deep"
            />
          </label>

          <div className="flex items-end">
            <button
              type="button"
              onClick={handleExportCsv}
              className="inline-flex min-h-9 w-full items-center justify-center gap-1.5 rounded-xl border border-line bg-page px-3.5 py-2 text-xs font-semibold text-deep hover:bg-soft"
            >
              <Download aria-hidden="true" className="size-3.5" />
              Export CSV
            </button>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Overall Attendance</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {totals.attendancePercent}%
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Present / Late</p>
          <p className="mt-1 text-2xl font-bold text-forest tabular-nums">
            {totals.present} / {totals.late}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Excused / Left Early</p>
          <p className="mt-1 text-2xl font-bold text-deep tabular-nums">
            {totals.excused} / {totals.leftEarly}
          </p>
        </div>
        <div className="rounded-2xl border border-line bg-surface p-4">
          <p className="text-xs font-medium text-muted">Unexcused Absences</p>
          <p className="mt-1 text-2xl font-bold text-error tabular-nums">
            {totals.absent}
          </p>
        </div>
      </div>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-deep">
          Stream Attendance Breakdown
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[540px] border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-line-soft text-xs font-semibold text-muted">
                <th className="py-2 pr-3">Class &amp; Stream</th>
                <th className="py-2 pr-3">Present</th>
                <th className="py-2 pr-3">Late</th>
                <th className="py-2 pr-3">Excused</th>
                <th className="py-2 pr-3">Absent</th>
                <th className="py-2 text-right">Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {byStream.map((row) => (
                <tr key={row.streamId}>
                  <td className="py-2.5 pr-3 font-semibold text-deep">
                    {row.streamLabel}
                  </td>
                  <td className="py-2.5 pr-3 text-forest">{row.present}</td>
                  <td className="py-2.5 pr-3">{row.late}</td>
                  <td className="py-2.5 pr-3">{row.excused}</td>
                  <td className="py-2.5 pr-3 text-error">{row.absent}</td>
                  <td className="py-2.5 text-right font-semibold text-deep">
                    {row.attendancePercent}%
                  </td>
                </tr>
              ))}
              {byStream.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-muted">
                    No marked attendance sessions match the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl border border-line bg-surface p-5">
        <h2 className="text-base font-semibold text-deep">
          Learner Attendance Register
        </h2>
        <div className="mt-3 overflow-x-auto">
          <table className="w-full min-w-[620px] border-collapse text-left text-sm tabular-nums">
            <thead>
              <tr className="border-b border-line-soft text-xs font-semibold text-muted">
                <th className="py-2 pr-3">Learner</th>
                <th className="py-2 pr-3">Stream</th>
                <th className="py-2 pr-3">Present</th>
                <th className="py-2 pr-3">Absent</th>
                <th className="py-2 pr-3">Attendance %</th>
                <th className="py-2 text-right">History</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-line-soft">
              {byStudent.map((stu) => (
                <tr key={stu.studentId}>
                  <td className="py-2.5 pr-3">
                    <p className="font-semibold text-deep">{stu.studentName}</p>
                    <p className="text-xs text-muted">{stu.admissionNo}</p>
                  </td>
                  <td className="py-2.5 pr-3 text-xs text-muted">
                    {stu.streamLabel}
                  </td>
                  <td className="py-2.5 pr-3 text-forest">{stu.present}</td>
                  <td className="py-2.5 pr-3 text-error">{stu.absent}</td>
                  <td className="py-2.5 pr-3 font-semibold text-deep">
                    {stu.attendancePercent}%
                  </td>
                  <td className="py-2.5 text-right">
                    <button
                      type="button"
                      onClick={() => setSelectedStudentId(stu.studentId)}
                      className="inline-flex items-center gap-1 rounded-xl border border-line bg-page px-2.5 py-1 text-xs font-semibold text-deep hover:bg-soft"
                    >
                      <Eye aria-hidden="true" className="size-3.5" />
                      View log
                    </button>
                  </td>
                </tr>
              ))}
              {byStudent.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-xs text-muted">
                    No student attendance records match the selected filters.
                  </td>
                </tr>
              ) : null}
            </tbody>
          </table>
        </div>
      </section>

      {selectedStudentId ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Learner attendance history"
          className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4"
        >
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-line bg-surface p-5 shadow-xl">
            <div className="flex items-start justify-between gap-3 border-b border-line-soft pb-3">
              <div>
                <h3 className="text-base font-semibold text-deep">
                  {studentQuery.data?.student?.fullName || "Learner History"}
                </h3>
                <p className="text-xs text-muted tabular-nums">
                  {studentQuery.data?.summary
                    ? `Term rate: ${studentQuery.data.summary.attendancePercent}% · ${studentQuery.data.summary.present} present · ${studentQuery.data.summary.absent} absent`
                    : "Loading…"}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setSelectedStudentId("")}
                className="rounded-xl border border-line bg-page px-3 py-1.5 text-xs font-semibold text-deep hover:bg-soft"
              >
                Close
              </button>
            </div>
            <div className="mt-4 divide-y divide-line-soft">
              {(studentQuery.data?.records || []).map((rec) => (
                <div
                  key={rec.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div>
                    <p className="font-semibold text-deep tabular-nums">
                      {rec.date} · {rec.streamLabel}
                    </p>
                    <p className="text-muted">
                      {rec.reasonName ? `${rec.reasonName} · ` : ""}
                      {rec.note || "No additional note"}
                    </p>
                  </div>
                  <span className="font-semibold text-deep">
                    {rec.status.replaceAll("_", " ")}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      ) : null}
    </div>
  );
}
