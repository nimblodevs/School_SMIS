import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { getCurrentSchoolEvents, getSchoolEvents } from "../../lib/schoolApi.js";
import {
  buildCalendarMatrix,
  getTodayIsoDate,
} from "../../lib/schoolCalendarUtils.js";
import { schoolQueryKeys } from "../../lib/schoolQueryKeys.js";
import { SchoolCalendar } from "./SchoolCalendar.jsx";

export function SchoolCalendarSection({
  schoolId,
  isSuperAdmin = false,
  user,
  hasSchool = true,
  monthKey: controlledMonthKey,
  onMonthChange,
  selectedDate: controlledSelectedDate,
  onSelectDate,
  showFullCalendarLink = false,
  showAcademicSetupLink = false,
  className = "",
}) {
  const [internalMonthKey, setInternalMonthKey] = useState(() =>
    getTodayIsoDate().slice(0, 7),
  );
  const activeMonthKey = controlledMonthKey || internalMonthKey;

  const matrix = useMemo(
    () => buildCalendarMatrix(activeMonthKey),
    [activeMonthKey],
  );

  const canFetch = Boolean(schoolId && hasSchool);
  const calendarEventsQuery = useQuery({
    queryKey: schoolQueryKeys.events(schoolId, {
      view: "calendar-grid",
      month: activeMonthKey,
      fromDate: matrix.fromDate,
      toDate: matrix.toDate,
    }),
    queryFn: ({ signal }) => {
      const params = {
        fromDate: matrix.fromDate,
        toDate: matrix.toDate,
        limit: 150,
        signal,
      };
      return isSuperAdmin
        ? getSchoolEvents(schoolId, params)
        : getCurrentSchoolEvents(params);
    },
    enabled: canFetch,
    staleTime: 60_000,
  });

  const handleMonthChange = (nextMonthKey) => {
    if (!controlledMonthKey) {
      setInternalMonthKey(nextMonthKey);
    }
    onMonthChange?.(nextMonthKey);
  };

  return (
    <SchoolCalendar
      eventsData={calendarEventsQuery.data}
      monthKey={activeMonthKey}
      onMonthChange={handleMonthChange}
      selectedDate={controlledSelectedDate}
      onSelectDate={onSelectDate}
      user={user}
      hasSchool={canFetch}
      isLoading={calendarEventsQuery.isLoading}
      isError={calendarEventsQuery.isError}
      errorMessage={calendarEventsQuery.error?.message}
      onRetry={() => void calendarEventsQuery.refetch()}
      onRefresh={() => void calendarEventsQuery.refetch()}
      isRefreshing={calendarEventsQuery.isFetching}
      showFullCalendarLink={showFullCalendarLink}
      showAcademicSetupLink={showAcademicSetupLink}
      className={className}
    />
  );
}
