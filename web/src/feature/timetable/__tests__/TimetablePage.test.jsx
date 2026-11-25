import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import { resetDevMockStore } from "../../../dev/devMockData.js";
import {
  DEV_MOCK_SCHOOL_ID,
  setDevMockEnabled,
  setDevMockSessionActive,
} from "../../../dev/devMockState.js";

const mockAuthState = {
  user: {
    id: "dev-user-admin-001",
    fullName: "Grace Wanjiru",
    role: "ADMIN",
    schoolId: DEV_MOCK_SCHOOL_ID,
    modulePermissions: ["TIMETABLE"],
  },
};

vi.mock("../../../lib/useAuth.js", () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

import { TimetablePage } from "../TimetablePage.jsx";

describe("TimetablePage", () => {
  beforeEach(() => {
    setDevMockEnabled(true);
    setDevMockSessionActive(true);
    resetDevMockStore();
    mockAuthState.user = {
      id: "dev-user-admin-001",
      fullName: "Grace Wanjiru",
      role: "ADMIN",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: ["TIMETABLE"],
    };
  });

  afterEach(() => {
    setDevMockSessionActive(false);
    resetDevMockStore();
  });

  it("supports admin workflow across builder, allocations & setup, substitutions & logs, and reports", async () => {
    const user = userEvent.setup();
    renderWithProviders(<TimetablePage />);

    expect(
      await screen.findByRole("heading", { name: "Timetable & Scheduling" }),
    ).toBeInTheDocument();

    // Builder tab loads timetable controls & allocation progress panel
    expect(await screen.findByText(/Allocation Coverage/i)).toBeInTheDocument();

    // Switch to Allocations & Setup
    await user.click(screen.getByRole("button", { name: /Allocations & Setup/i }));
    expect(
      await screen.findByRole("button", { name: /Subject Allocations/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Day & Bell Schedule/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Rooms & Venues/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Teacher Availability/i }),
    ).toBeInTheDocument();

    // Switch to Substitutions & Logs
    await user.click(screen.getByRole("button", { name: /Substitutions & Logs/i }));
    expect(
      await screen.findByRole("heading", { name: "Daily Cover & Substitutions" }),
    ).toBeInTheDocument();

    // Switch to Reports
    await user.click(screen.getByRole("button", { name: "Reports" }));
    expect(
      await screen.findByRole("heading", { name: "Teacher Weekly & Daily Load" }),
    ).toBeInTheDocument();
  });

  it("renders Teacher Timetable with personal schedule, availability requests, and read-only school views", async () => {
    const user = userEvent.setup();
    mockAuthState.user = {
      id: "dev-tch-1",
      fullName: "Daniel Karanja",
      role: "TEACHER",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: [],
    };
    renderWithProviders(<TimetablePage />);

    expect(
      await screen.findByRole("heading", { name: "Teacher Timetable" }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /My Schedule & Covers/i }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /Availability Requests/i }));
    expect(
      await screen.findByRole("heading", {
        name: /Request Unavailable or Preferred-Off Slots/i,
      }),
    ).toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /School Views/i }));
    expect(
      await screen.findByLabelText("Timetable term"),
    ).toBeInTheDocument();
  });

  it("renders read-only My Class Timetable view for students", async () => {
    mockAuthState.user = {
      id: "dev-user-stu-1",
      fullName: "Amina Kamau",
      role: "STUDENT",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: [],
    };
    renderWithProviders(<TimetablePage />);

    expect(
      await screen.findByRole("heading", { name: "My Class Timetable" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Allocations & Setup/i }),
    ).not.toBeInTheDocument();
  });

  it("renders read-only Child Class Timetable portal for parents", async () => {
    mockAuthState.user = {
      id: "dev-user-par-1",
      fullName: "Jane Wanjiku",
      role: "PARENT",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: [],
    };
    renderWithProviders(<TimetablePage />);

    expect(
      await screen.findByRole("heading", { name: "Child Class Timetable" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Allocations & Setup/i }),
    ).not.toBeInTheDocument();
  });
});
