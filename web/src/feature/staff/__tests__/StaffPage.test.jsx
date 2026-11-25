import { screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Route, Routes } from "react-router-dom";
import { resetDevMockStore } from "../../../dev/devMockData.js";
import {
  setDevMockEnabled,
  setDevMockSessionActive,
} from "../../../dev/devMockState.js";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import { StaffPage } from "../StaffPage.jsx";
import { StaffProfilePage } from "../StaffProfilePage.jsx";

const mockAuthState = {
  user: {
    id: "dev-user-admin-001",
    role: "ADMIN",
    schoolId: "dev-school-1",
    modulePermissions: [],
  },
};

vi.mock("../../../lib/useAuth.js", () => ({
  useAuth: (selector) => selector(mockAuthState),
}));

vi.mock("../../../lib/developmentPageAccess.js", () => ({
  canAccessAllPagesInDevelopment: () => false,
}));

describe("Teachers & Staff Management UI", () => {
  beforeEach(() => {
    setDevMockEnabled(true);
    setDevMockSessionActive(true);
    resetDevMockStore();
    mockAuthState.user = {
      id: "dev-user-admin-001",
      role: "ADMIN",
      schoolId: "dev-school-1",
      modulePermissions: [],
    };
  });

  afterEach(() => {
    setDevMockSessionActive(false);
    resetDevMockStore();
  });

  it("renders HR staff directory, filters staff, opens leave queue, alerts, and reports tabs", async () => {
    const user = userEvent.setup();
    renderWithProviders(<StaffPage />);

    expect(
      await screen.findByRole("heading", { name: "Teachers & Staff" }),
    ).toBeInTheDocument();
    expect((await screen.findAllByText("Daniel Karanja")).length).toBeGreaterThanOrEqual(1);

    const searchInput = screen.getByRole("searchbox", { name: /search staff directory/i });
    await user.type(searchInput, "Lydia");

    await waitFor(() => {
      expect(screen.getAllByText("Lydia Chebet").length).toBeGreaterThanOrEqual(1);
      expect(screen.queryAllByText("Daniel Karanja")).toHaveLength(0);
    });

    await user.clear(searchInput);

    await user.click(screen.getByRole("tab", { name: /leave management/i }));
    expect(await screen.findByText("Leave requests & approval queue")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /alerts & checklists/i }));
    expect(await screen.findByText("Actionable HR reminders")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /reports & policy/i }));
    expect(await screen.findByText("Teaching workload & responsibilities")).toBeInTheDocument();
  });

  it("renders StaffProfilePage with onboarding checklist and masked statutory reveal", async () => {
    const user = userEvent.setup();
    renderWithProviders(
      <Routes>
        <Route path="/staff/:staffId" element={<StaffProfilePage />} />
      </Routes>,
      { route: "/staff/dev-sp-tch-1" },
    );

    expect(
      await screen.findByRole("heading", { name: "Daniel Karanja" }),
    ).toBeInTheDocument();
    expect(screen.getByText("Onboarding checklist")).toBeInTheDocument();

    await user.click(screen.getByRole("tab", { name: /statutory & bank/i }));
    expect(await screen.findByText("*******834K")).toBeInTheDocument();
    expect(screen.queryByText("A006192834K")).not.toBeInTheDocument();

    await user.click(screen.getByRole("button", { name: /reveal numbers/i }));
    expect(await screen.findByText("A006192834K")).toBeInTheDocument();
  });
});
