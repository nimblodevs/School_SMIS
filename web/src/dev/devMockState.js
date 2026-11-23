// [DEV MOCK - DELETE AFTER DEVELOPMENT]
// Central runtime gate for temporary development mock data.
// Only activates in Vite dev (`import.meta.env.DEV`) or when `/api/health`
// confirms `mode: "development"`. Never activates in production.

export const DEV_MOCK_DISABLED_KEY = "schoolSmisDevMockDisabled";
export const DEV_MOCK_SCHOOL_ID = "dev-school-0001-acacia-grove";

let confirmedDevelopmentRuntime = import.meta.env.DEV;
let detectionPromise = null;

export async function detectDevelopmentRuntime() {
  if (confirmedDevelopmentRuntime) return true;
  if (detectionPromise) return detectionPromise;

  detectionPromise = fetch("/api/health", { credentials: "same-origin" })
    .then(async (response) => {
      if (!response.ok) return false;
      const body = await response.json().catch(() => null);
      confirmedDevelopmentRuntime = body?.mode === "development";
      return confirmedDevelopmentRuntime;
    })
    .catch(() => false);

  return detectionPromise;
}

export function isDevelopmentRuntime() {
  return confirmedDevelopmentRuntime;
}

export function isDevMockDisabled() {
  try {
    return window.localStorage.getItem(DEV_MOCK_DISABLED_KEY) === "true";
  } catch {
    return false;
  }
}

export function isDevMockEnabled() {
  return confirmedDevelopmentRuntime && !isDevMockDisabled();
}

export function setDevMockEnabled(enabled) {
  try {
    if (enabled) {
      window.localStorage.removeItem(DEV_MOCK_DISABLED_KEY);
    } else {
      window.localStorage.setItem(DEV_MOCK_DISABLED_KEY, "true");
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

let activeMockSession = false;

export function setDevMockSessionActive(active) {
  activeMockSession = Boolean(active);
}

export function isDevMockSessionActive() {
  return activeMockSession && isDevMockEnabled();
}

export function isDevMockUser(user) {
  return Boolean(user?.isDevMock && confirmedDevelopmentRuntime);
}
