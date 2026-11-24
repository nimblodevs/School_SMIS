import { screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { AdmissionsPage } from "../AdmissionsPage.jsx";
import { renderWithProviders } from "../../../test/renderWithProviders.jsx";
import { DEV_MOCK_USER, resetDevMockStore } from "../../../dev/devMockData.js";
import {
  setDevMockEnabled,
  setDevMockSessionActive,
} from "../../../dev/devMockState.js";
import { useAuthStore } from "../../../lib/authStore.js";

describe("AdmissionsPage", () => {
  beforeEach(() => {
    setDevMockEnabled(true);
    setDevMockSessionActive(true);
    resetDevMockStore();
    useAuthStore.setState({
      user: DEV_MOCK_USER,
      isLoading: false,
      initializationError: "",
    });
  });

  afterEach(() => {
    setDevMockSessionActive(false);
    resetDevMockStore();
    useAuthStore.setState({ user: null });
  });

  it("renders the admissions register without TDZ initialization errors", async () => {
    renderWithProviders(<AdmissionsPage />, { route: "/admissions" });

    const matches = await screen.findAllByText(/Zuri Wambui Muthoni/i);
    expect(matches.length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText(/APP-2026-0418/i).length).toBeGreaterThanOrEqual(
      1,
    );
  });

  it("renders the new admission application route cleanly", async () => {
    renderWithProviders(<AdmissionsPage />, { route: "/admissions/new" });

    expect(
      await screen.findByText(/2026 Academic Year/i),
    ).toBeInTheDocument();
  });
});
