import { Printer, Lock, Layers, Clock3 } from "lucide-react";
import { WEEKDAY_LABELS, formatTimeRange } from "./timetableConstants.js";

export function PortalTimetableView({
  title,
  subtitle,
  version,
  settings,
  periods = [],
  entries = [],
  substitutions = [],
  emptyMessage = "No published timetable is available yet for this term.",
  onExportHtml,
  onExportCsv,
}) {
  const days = settings?.daysOfWeek?.length
    ? settings.daysOfWeek
    : ["MONDAY", "TUESDAY", "WEDNESDAY", "THURSDAY", "FRIDAY"];

  const basePeriods = [...periods]
    .filter((p) => !p.dayOfWeek && p.isActive !== false)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.startTime.localeCompare(b.startTime));

  const entryMap = new Map();
  for (const entry of entries) {
    const key = `${entry.dayOfWeek}:${entry.periodId}`;
    if (!entryMap.has(key)) entryMap.set(key, []);
    entryMap.get(key).push(entry);
  }

  return (
    <div className="space-y-5">
      <section className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-line bg-surface p-5">
        <div>
          <h2 className="text-base font-semibold text-deep">{title}</h2>
          <p className="mt-0.5 text-xs text-muted">
            {subtitle}
            {version ? ` · ${version.name} (${version.status})` : ""}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          {onExportCsv && version ? (
            <button
              type="button"
              onClick={onExportCsv}
              className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
            >
              Export CSV
            </button>
          ) : null}
          {onExportHtml && version ? (
            <button
              type="button"
              onClick={onExportHtml}
              className="rounded-lg border border-line bg-white px-3 py-1.5 text-xs font-medium text-deep hover:bg-canvas"
            >
              Download HTML
            </button>
          ) : null}
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-lg bg-forest px-3 py-1.5 text-xs font-medium text-white hover:bg-forest/90"
          >
            <Printer className="size-3.5" aria-hidden="true" />
            Print schedule
          </button>
        </div>
      </section>

      {substitutions.length > 0 ? (
        <section className="rounded-2xl border border-line bg-surface p-5">
          <div className="flex items-center gap-2">
            <Clock3 className="size-4 text-forest" aria-hidden="true" />
            <h3 className="text-sm font-semibold text-deep">Assigned Cover Duties</h3>
          </div>
          <div className="mt-3 divide-y divide-line">
            {substitutions.map((sub) => (
              <div
                key={sub.id}
                className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-xs"
              >
                <div>
                  <p className="font-medium text-deep">
                    {sub.subjectName} · {sub.streamLabel}
                  </p>
                  <p className="text-muted">
                    {sub.date} · {sub.periodName} ({formatTimeRange(sub.startTime, sub.endTime)})
                    {sub.roomName ? ` · ${sub.roomName}` : ""}
                  </p>
                </div>
                <span className="font-medium text-forest">
                  {sub.reason || "Assigned Cover"}
                </span>
              </div>
            ))}
          </div>
        </section>
      ) : null}

      <section className="rounded-2xl border border-line bg-surface p-5">
        {!version && entries.length === 0 ? (
          <p className="py-10 text-center text-sm text-muted">{emptyMessage}</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[780px] border-collapse text-left text-xs">
              <thead>
                <tr className="border-b border-line bg-canvas text-[11px] font-semibold uppercase tracking-wide text-muted">
                  <th className="w-36 px-3 py-2.5">Period</th>
                  {days.map((day) => (
                    <th key={day} className="px-3 py-2.5">
                      {WEEKDAY_LABELS[day] || day}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {basePeriods.map((period) => {
                  if (period.type !== "LESSON") {
                    return (
                      <tr key={period.id} className="bg-canvas/70">
                        <td
                          colSpan={days.length + 1}
                          className="px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-muted"
                        >
                          {period.name} · {formatTimeRange(period.startTime, period.endTime)}
                        </td>
                      </tr>
                    );
                  }

                  return (
                    <tr key={period.id} className="align-top">
                      <th className="bg-canvas/30 px-3 py-3 font-medium text-deep">
                        <div className="text-xs font-semibold">{period.name}</div>
                        <div className="mt-0.5 text-[11px] font-normal text-muted tabular-nums">
                          {formatTimeRange(period.startTime, period.endTime)}
                        </div>
                      </th>
                      {days.map((day) => {
                        const cellEntries = entryMap.get(`${day}:${period.id}`) || [];
                        return (
                          <td key={`${day}:${period.id}`} className="border-l border-line/70 px-2.5 py-2.5">
                            {cellEntries.length === 0 ? (
                              <span className="text-muted/50">—</span>
                            ) : (
                              <div className="space-y-1.5">
                                {cellEntries.map((item) => (
                                  <div
                                    key={item.id}
                                    className="rounded-lg border border-line bg-white p-2"
                                  >
                                    <div className="flex items-center justify-between gap-1">
                                      <span className="font-semibold text-deep">
                                        {item.subjectName}
                                      </span>
                                      <span className="inline-flex items-center gap-1 text-[10px] text-muted">
                                        {item.isDouble ? (
                                          <Layers className="size-3 text-forest" title="Double lesson" />
                                        ) : null}
                                        {item.lockedByAdmin ? (
                                          <Lock className="size-3 text-muted" title="Locked" />
                                        ) : null}
                                      </span>
                                    </div>
                                    <p className="mt-0.5 text-[11px] text-muted">
                                      {item.streamLabel} · {item.teacherName}
                                      {item.roomName ? ` · ${item.roomName}` : ""}
                                    </p>
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
