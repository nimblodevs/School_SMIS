import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { CalendarDays } from "lucide-react";
import { SchoolCalendarSection } from "../../components/dashboard/SchoolCalendarSection.jsx";
import { PageContainer } from "../../components/layout/PageContainer.jsx";
import { admissionsApi } from "../../lib/admissionsApi.js";
import {
  formatCalendarShortDate,
  getTodayIsoDate,
} from "../../lib/schoolCalendarUtils.js";
import { useAuth } from "../../lib/useAuth.js";

export function SchoolCalendarPage() {
  const user = useAuth((auth) => auth.user);
  const isSuperAdmin = user?.role === "SUPER_ADMIN" && !user?.isImpersonated;
  const supportSchoolId =
    typeof window !== "undefined"
      ? window.sessionStorage.getItem("schoolSmisSupportSchoolId") || ""
      : "";
  const selectedSchoolId = isSuperAdmin ? supportSchoolId : user?.schoolId;

  const todayIso = useMemo(() => getTodayIsoDate(), []);
  const [monthKey, setMonthKey] = useState(() => todayIso.slice(0, 7));
  const [selectedDate, setSelectedDate] = useState(todayIso);

  const yearsQuery = useQuery({
    queryKey: ["calendar-academic-years", selectedSchoolId],
    queryFn: ({ signal }) =>
      admissionsApi.listYears(selectedSchoolId, { signal }),
    enabled: Boolean(selectedSchoolId),
    staleTime: 300_000,
  });

  const termShortcuts = useMemo(() => {
    const years = yearsQuery.data?.data?.academicYears;
    if (!Array.isArray(years)) return [];
    const currentYear = years.find((item) => item.isCurrent) || years[0];
    if (!currentYear || !Array.isArray(currentYear.terms)) return [];
    return currentYear.terms
      .filter((term) => term?.startDate)
      .slice(0, 4);
  }, [yearsQuery.data]);

  return (
    <PageContainer width="wide" className="space-y-6 pb-10">
      <header className="rounded-2xl border border-line bg-surface p-5 sm:p-6">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="flex items-center gap-2 text-xs font-semibold tracking-[0.14em] text-forest uppercase">
              <CalendarDays aria-hidden="true" className="size-4" />
              <span>Academic schedule</span>
            </div>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-deep sm:text-3xl">
              School calendar
            </h1>
            <p className="mt-1.5 max-w-2xl text-sm leading-6 text-muted">
              Review academic term opening and closing dates, gazetted school
              holidays, mid-term breaks, and examination timetables in a monthly
              calendar grid.
            </p>
          </div>

          {termShortcuts.length > 0 ? (
            <div className="flex flex-wrap items-center gap-2">
              {termShortcuts.map((term) => (
                <button
                  key={term.id}
                  type="button"
                  onClick={() => {
                    setMonthKey(term.startDate.slice(0, 7));
                    setSelectedDate(term.startDate);
                  }}
                  className="inline-flex min-h-9 items-center gap-1.5 rounded-xl border border-line bg-soft/60 px-3 py-1.5 text-xs font-semibold text-deep transition-colors hover:bg-soft focus-visible:ring-2 focus-visible:ring-forest focus-visible:outline-none"
                >
                  <span>{term.name}</span>
                  <span className="text-muted tabular-nums">
                    · {formatCalendarShortDate(term.startDate)}
                  </span>
                </button>
              ))}
            </div>
          ) : null}
        </div>
      </header>

      <SchoolCalendarSection
        schoolId={selectedSchoolId}
        isSuperAdmin={isSuperAdmin}
        user={user}
        hasSchool={Boolean(selectedSchoolId)}
        monthKey={monthKey}
        onMonthChange={setMonthKey}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        showAcademicSetupLink
      />
    </PageContainer>
  );
}
