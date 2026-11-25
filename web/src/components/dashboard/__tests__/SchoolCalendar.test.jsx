import { screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import {
  buildCalendarMatrix,
  computeCalendarCategoryCounts,
  mapEventsToCalendarDates,
  shiftMonthKey,
} from "../../../lib/schoolCalendarUtils.js";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import { SchoolCalendar } from "../SchoolCalendar.jsx";

const sampleCalendarEvents = {
  events: [
    {
      id: "acad-1",
      category: "ACADEMIC",
      categoryLabel: "Academic date",
      title: "Term 3 closes",
      subtitle: "2026 Academic Calendar",
      date: "2026-11-27",
    },
    {
      id: "hol-1",
      category: "HOLIDAY",
      categoryLabel: "School holiday",
      title: "Founders & Thanksgiving Holiday",
      subtitle: "Campuses closed",
      date: "2026-11-06",
    },
    {
      id: "hol-2",
      category: "HOLIDAY",
      categoryLabel: "Term holiday",
      title: "December School Holiday Begins",
      subtitle: "End-of-year vacation",
      date: "2026-11-28",
      endDate: "2026-11-30",
    },
    {
      id: "exam-1",
      category: "EXAM",
      categoryLabel: "Exam",
      title: "End-Term Mathematics Paper 1 & 2",
      subtitle: "Term 3 · Main Examination Hall",
      date: "2026-11-18",
    },
  ],
};

describe("schoolCalendarUtils", () => {
  it("builds a Monday-aligned calendar grid matrix and expands multi-day events", () => {
    expect(shiftMonthKey("2026-11", 1)).toBe("2026-12");
    expect(shiftMonthKey("2026-01", -1)).toBe("2025-12");

    const matrix = buildCalendarMatrix("2026-11", "2026-11-25");
    expect(matrix.fromDate).toBe("2026-10-26");
    expect(matrix.monthStartIso).toBe("2026-11-01");
    expect(matrix.monthEndIso).toBe("2026-11-30");
    expect(matrix.cells.length % 7).toBe(0);
    expect(matrix.cells.find((c) => c.dateIso === "2026-11-25")?.isToday).toBe(
      true,
    );

    const mapped = mapEventsToCalendarDates(sampleCalendarEvents.events, {
      fromDate: matrix.fromDate,
      toDate: matrix.toDate,
    });
    expect(mapped.get("2026-11-28")?.[0]?.id).toBe("hol-2");
    expect(mapped.get("2026-11-29")?.[0]?.id).toBe("hol-2");
    expect(mapped.get("2026-11-30")?.[0]?.id).toBe("hol-2");

    const counts = computeCalendarCategoryCounts(
      sampleCalendarEvents.events,
      matrix.monthStartIso,
      matrix.monthEndIso,
    );
    expect(counts).toEqual({ total: 4, academic: 1, holidays: 2, exams: 1 });
  });
});

describe("SchoolCalendar", () => {
  it("renders a 7-column calendar grid with academic dates, holidays, and exam schedules", () => {
    renderWithProviders(
      <SchoolCalendar
        eventsData={sampleCalendarEvents}
        monthKey="2026-11"
        selectedDate="2026-11-18"
        user={{ role: "ADMIN" }}
      />,
    );

    const grid = screen.getByRole("grid", {
      name: /november 2026 calendar grid/i,
    });
    for (const day of ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"]) {
      expect(within(grid).getByRole("columnheader", { name: day })).toBeInTheDocument();
    }

    expect(screen.getByText("1 academic · 2 holidays · 1 exam")).toBeInTheDocument();
    expect(
      screen.getAllByText("End-Term Mathematics Paper 1 & 2").length,
    ).toBeGreaterThan(0);
    expect(
      screen.getAllByText("Founders & Thanksgiving Holiday").length,
    ).toBeGreaterThan(0);
    expect(screen.getAllByText("Term 3 closes").length).toBeGreaterThan(0);
  });

  it("filters schedules by category, selects calendar days, and navigates months", async () => {
    const user = userEvent.setup();
    const onMonthChange = vi.fn();
    const onSelectDate = vi.fn();

    renderWithProviders(
      <SchoolCalendar
        eventsData={sampleCalendarEvents}
        monthKey="2026-11"
        selectedDate="2026-11-18"
        onMonthChange={onMonthChange}
        onSelectDate={onSelectDate}
        user={{ role: "TEACHER" }}
      />,
    );

    await user.click(screen.getByRole("button", { name: /holidays/i }));
    const grid = screen.getByRole("grid", {
      name: /november 2026 calendar grid/i,
    });
    expect(
      within(grid).queryByText("End-Term Mathematics Paper 1 & 2"),
    ).not.toBeInTheDocument();
    expect(
      within(grid).getByText("Founders & Thanksgiving Holiday"),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /examinations/i }));
    expect(
      within(grid).getByText("End-Term Mathematics Paper 1 & 2"),
    ).toBeInTheDocument();
    expect(within(grid).queryByText("Term 3 closes")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /all schedules/i }));

    await user.click(
      screen.getByRole("gridcell", { name: /November 27, 2026/i }),
    );
    expect(onSelectDate).toHaveBeenCalledWith("2026-11-27");

    await user.click(screen.getByRole("button", { name: "Next month" }));
    expect(onMonthChange).toHaveBeenCalledWith("2026-12");

    await user.click(screen.getByRole("button", { name: "Previous month" }));
    expect(onMonthChange).toHaveBeenCalledWith("2026-10");
  });

  it("renders error alert with retry action and loading skeleton cleanly", async () => {
    const user = userEvent.setup();
    const onRetry = vi.fn();

    const { rerender } = renderWithProviders(
      <SchoolCalendar isLoading user={{ role: "ADMIN" }} />,
    );
    expect(
      screen.getByLabelText("Loading school calendar"),
    ).toBeInTheDocument();

    rerender(
      <SchoolCalendar
        isError
        errorMessage="Network timeout"
        onRetry={onRetry}
        user={{ role: "ADMIN" }}
      />,
    );
    expect(screen.getByRole("alert")).toHaveTextContent("Network timeout");
    await user.click(screen.getByRole("button", { name: "Try again" }));
    expect(onRetry).toHaveBeenCalledTimes(1);
  });
});
