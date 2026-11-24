import { Link } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays, CheckCircle2, ClipboardCheck } from "lucide-react";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { LoadingState } from "../../components/ui/LoadingState.jsx";
import { RetryState } from "../../components/ui/RetryState.jsx";
import { cn } from "../../lib/cn.js";
import { getPatronDashboard } from "../../lib/cocurricularApi.js";
import { useAuth } from "../../lib/useAuth.js";
import { CocurricularHeader } from "./CocurricularHeader.jsx";
import {
  ACTIVITY_TYPE_LABELS,
  EVENT_TYPE_LABELS,
  cocurricularQueryKeys,
  formatShortDate,
} from "./cocurricularConstants.jsx";

export function CocurricularPatronPage() {
  const user = useAuth((state) => state.user);
  const schoolId = user?.schoolId || "";

  const patronQuery = useQuery({
    queryKey: cocurricularQueryKeys.patronDashboard(schoolId),
    queryFn: ({ signal }) => getPatronDashboard({ schoolId, signal }),
    enabled: Boolean(schoolId),
  });

  if (!schoolId) {
    return (
      <PageContainer width="wide">
        <div className="rounded-3xl border border-line bg-surface p-8 text-center text-sm text-muted">
          Choose a school in the top navigation to open the Patron dashboard.
        </div>
      </PageContainer>
    );
  }

  const patronData = patronQuery.data;

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <CocurricularHeader section="patron" />

      {patronQuery.isPending ? (
        <LoadingState label="Loading patron dashboard…" />
      ) : patronQuery.isError ? (
        <RetryState
          label="Unable to load patron dashboard"
          onRetry={() => patronQuery.refetch()}
        />
      ) : patronData ? (
        <section className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Managed activities
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {patronData.activities?.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted">
                Active groups in your scope
              </p>
            </article>
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Upcoming sessions
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {patronData.upcomingSessions?.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted">
                Scheduled practices & meetings
              </p>
            </article>
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Attendance pending
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {patronData.pendingAttendanceCount || 0}
              </p>
              <p className="mt-1 text-xs text-muted">
                Upcoming sessions without roll call
              </p>
            </article>
            <article className="rounded-2xl border border-line bg-surface p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">
                Upcoming events
              </p>
              <p className="mt-2 text-3xl font-semibold tabular-nums text-deep">
                {patronData.upcomingEvents?.length || 0}
              </p>
              <p className="mt-1 text-xs text-muted">
                Matches, trips & performances
              </p>
            </article>
          </div>

          <div className="grid gap-6 lg:grid-cols-2">
            <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <ClipboardCheck
                  aria-hidden="true"
                  className="size-4 text-forest"
                />
                Upcoming sessions & roll call
              </h2>
              {patronData.upcomingSessions?.length ? (
                <ul className="mt-4 divide-y divide-line-soft">
                  {patronData.upcomingSessions.map((ses) => (
                    <li
                      key={ses.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-deep">
                          {ses.activityName}
                        </p>
                        <p className="mt-0.5 text-xs tabular-nums text-muted">
                          {formatShortDate(ses.date)} · {ses.startTime}–
                          {ses.endTime} · {ses.venue}
                        </p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span
                          className={cn(
                            "inline-flex items-center gap-1 text-xs font-semibold",
                            ses.hasAttendance
                              ? "text-forest"
                              : "text-amber-700 dark:text-amber-300",
                          )}
                        >
                          {ses.hasAttendance ? (
                            <>
                              <CheckCircle2
                                aria-hidden="true"
                                className="size-3.5"
                              />
                              Marked
                            </>
                          ) : (
                            "Pending"
                          )}
                        </span>
                        <Link
                          to={`/cocurricular/${ses.activityId}?tab=sessions&sessionId=${ses.id}`}
                          className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30"
                        >
                          {ses.hasAttendance ? "Review" : "Mark attendance"}
                        </Link>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  No upcoming sessions scheduled for your assigned activities.
                </p>
              )}
            </div>

            <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
              <h2 className="flex items-center gap-2 text-base font-semibold text-deep">
                <CalendarDays
                  aria-hidden="true"
                  className="size-4 text-forest"
                />
                Upcoming fixtures & trips
              </h2>
              {patronData.upcomingEvents?.length ? (
                <ul className="mt-4 divide-y divide-line-soft">
                  {patronData.upcomingEvents.map((evt) => (
                    <li
                      key={evt.id}
                      className="flex flex-wrap items-center justify-between gap-3 py-3 text-sm"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-deep">{evt.title}</p>
                        <p className="mt-0.5 text-xs text-muted">
                          {evt.activityName} ·{" "}
                          {EVENT_TYPE_LABELS[evt.type] || evt.type} ·{" "}
                          {formatShortDate(evt.date)} · {evt.venue}
                        </p>
                      </div>
                      <Link
                        to={`/cocurricular/${evt.activityId}?tab=events`}
                        className="inline-flex min-h-9 whitespace-nowrap shrink-0 items-center rounded-lg border border-line px-3 text-xs font-semibold text-forest hover:bg-mint/30"
                      >
                        Manage event
                      </Link>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-4 text-sm text-muted">
                  No upcoming events or trips scheduled.
                </p>
              )}
            </div>
          </div>

          <div className="rounded-3xl border border-line bg-surface p-5 shadow-sm">
            <h2 className="text-base font-semibold text-deep">
              Assigned activities
            </h2>
            {patronData.activities?.length ? (
              <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {patronData.activities.map((act) => (
                  <article
                    key={act.id}
                    className="flex flex-col justify-between gap-3 rounded-2xl border border-line-soft bg-page p-4"
                  >
                    <div>
                      <p className="text-xs font-medium text-muted">
                        {ACTIVITY_TYPE_LABELS[act.type] || act.type}
                      </p>
                      <h3 className="mt-1 font-semibold text-deep">
                        {act.name}
                      </h3>
                      <p className="mt-1 text-xs tabular-nums text-muted">
                        {act.activeMembersCount || 0} active members ·{" "}
                        {act.sessionsCount || 0} sessions ·{" "}
                        {act.eventsCount || 0} events
                      </p>
                    </div>
                    <Link
                      to={`/cocurricular/${act.id}`}
                      className="inline-flex min-h-9 w-fit whitespace-nowrap shrink-0 items-center rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-forest hover:bg-mint/30"
                    >
                      Open workspace
                    </Link>
                  </article>
                ))}
              </div>
            ) : (
              <p className="mt-3 text-sm text-muted">
                You are not assigned as a patron or coach to any active
                activities yet.
              </p>
            )}
          </div>
        </section>
      ) : null}
    </PageContainer>
  );
}

export default CocurricularPatronPage;
