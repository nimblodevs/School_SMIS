import { screen, waitFor } from "@testing-library/react";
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
    modulePermissions: ["ATTENDANCE"],
  },
};

vi.mock("../../../lib/useAuth.js", () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

import { AttendancePage } from "../AttendancePage.jsx";

describe("AttendancePage", () => {
  beforeEach(() => {
    setDevMockEnabled(true);
    setDevMockSessionActive(true);
    resetDevMockStore();
    mockAuthState.user = {
      id: "dev-user-admin-001",
      fullName: "Grace Wanjiru",
      role: "ADMIN",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: ["ATTENDANCE"],
    };
  });

  afterEach(() => {
    setDevMockSessionActive(false);
    resetDevMockStore();
  });

  it("supports admin workflow across roll call, alerts, requests & corrections, staff attendance, reports, and policy", async () => {
    const user = userEvent.setup();
    renderWithProviders(<AttendancePage />);

    expect(
      await screen.findByRole("heading", { name: "Attendance Management" }),
    ).toBeInTheDocument();

    // Roll call loads today's existing sessions; click Grade 7 · East to open its roster
    const grade7SessionBtn = await screen.findByRole("button", {
      name: /Grade 7 · East/i,
    });
    await user.click(grade7SessionBtn);
    await screen.findByText(/learner\(s\) on roster/i);
    await user.click(screen.getByRole("button", { name: /Mark All Present/i }));
    await user.click(screen.getByRole("button", { name: /Submit Register/i }));

    await user.click(screen.getByRole("button", { name: /Overview & Alerts/i }));
    expect(
      await screen.findByRole("heading", { name: "Attendance Follow-up Alerts" }),
    ).toBeInTheDocument();

    const ackButtons = await screen.findAllByRole("button", {
      name: "Acknowledge",
    });
    expect(ackButtons.length).toBeGreaterThan(0);
    await user.click(ackButtons[0]);

    // Requests & Corrections tab
    await user.click(
      screen.getByRole("button", { name: /Requests & Corrections/i }),
    );
    expect(
      await screen.findByRole("heading", {
        name: "Parent & Staff Absence Requests",
      }),
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Dental orthodontic follow-up/i),
    ).toBeInTheDocument();

    const approveButtons = screen.getAllByRole("button", { name: "Approve" });
    await user.click(approveButtons[0]);

    // Staff Attendance tab
    await user.click(screen.getByRole("button", { name: /Staff Attendance/i }));
    expect(
      await screen.findByRole("heading", {
        name: /Daily Staff & Teacher Sign-In/i,
      }),
    ).toBeInTheDocument();
    expect(await screen.findByText(/HR Leave synced/i)).toBeInTheDocument();

    await user.click(
      screen.getByRole("button", { name: /Save Staff Register/i }),
    );

    // Reports & History tab
    await user.click(screen.getByRole("button", { name: /Reports & History/i }));
    expect(
      await screen.findByRole("heading", {
        name: "Stream Attendance Breakdown",
      }),
    ).toBeInTheDocument();
    const viewLogButtons = await screen.findAllByRole("button", {
      name: /View log/i,
    });
    await user.click(viewLogButtons[0]);
    expect(
      await screen.findByRole("dialog", { name: "Learner attendance history" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: "Close" }));

    // Policy & Closures tab
    await user.click(screen.getByRole("button", { name: /Policy & Closures/i }));
    expect(
      await screen.findByRole("heading", { name: "School Attendance Policy" }),
    ).toBeInTheDocument();
    await user.click(screen.getByRole("button", { name: /Save Policy/i }));
  });

  it("restricts teacher view from staff attendance, reports, and policy tabs", async () => {
    mockAuthState.user = {
      id: "dev-tch-1",
      fullName: "Daniel Karanja",
      role: "TEACHER",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: [],
    };
    renderWithProviders(<AttendancePage />);

    expect(
      await screen.findByRole("button", { name: /Roll Call/i }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Staff Attendance/i }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Policy & Closures/i }),
    ).not.toBeInTheDocument();
  });

  it("renders the parent attendance portal and submits absence requests", async () => {
    const user = userEvent.setup();
    mockAuthState.user = {
      id: "dev-user-par-1",
      fullName: "Jane Wanjiku",
      role: "PARENT",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: [],
    };

    renderWithProviders(<AttendancePage />);

    expect(
      await screen.findByRole("heading", { name: "Child Attendance Portal" }),
    ).toBeInTheDocument();

    const detailsField = await screen.findByPlaceholderText(
      /Share relevant details/i,
    );
    await user.type(detailsField, "Morning dental check-up");

    await user.click(
      screen.getByRole("button", { name: /Submit Absence Request/i }),
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Morning dental check-up/i),
      ).toBeInTheDocument();
    });
  });

  it("renders read-only My Attendance view for students", async () => {
    mockAuthState.user = {
      id: "dev-user-stu-1",
      fullName: "Amina Kamau",
      role: "STUDENT",
      schoolId: DEV_MOCK_SCHOOL_ID,
      modulePermissions: [],
    };

    renderWithProviders(<AttendancePage />);

    expect(
      await screen.findByRole("heading", { name: "My Attendance" }),
    ).toBeInTheDocument();
    expect(
      await screen.findByRole("heading", { name: "Roll Call History" }),
    ).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: /Submit Absence Request/i }),
    ).not.toBeInTheDocument();
  });
});
