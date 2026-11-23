const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';
const sessionHintKey = 'schoolSmisHasSession';

let sessionRefresh;

export function hasSessionHint() {
  try {
    return window.localStorage.getItem(sessionHintKey) === 'true';
  } catch {
    return false;
  }
}

export function setSessionHint(active) {
  try {
    if (active) {
      window.localStorage.setItem(sessionHintKey, 'true');
    } else {
      window.localStorage.removeItem(sessionHintKey);
    }
  } catch {
    // Ignore storage errors in restricted contexts.
  }
}

function expireSession() {
  setSessionHint(false);
  window.dispatchEvent(new Event('schoolSmisSessionExpired'));
}

async function refreshSession() {
  if (!sessionRefresh) {
    sessionRefresh = fetch(`${apiBaseUrl}/auth/refresh`, {
      method: 'POST',
      credentials: 'include',
    })
      .then((response) => {
        if (!response.ok && [400, 401].includes(response.status)) {
          expireSession();
        }
        return response.ok;
      })
      .finally(() => {
        sessionRefresh = undefined;
      });
  }
  return sessionRefresh;
}

export async function fetchWithSessionRefresh(url, options, refreshOnUnauthorized = true) {
  const response = await fetch(url, options);
  if (
    response.status !== 401 ||
    !refreshOnUnauthorized ||
    options?.signal?.aborted
  ) {
    return response;
  }

  const refreshed = await refreshSession();
  if (!refreshed) return response;

  const retriedResponse = await fetch(url, options);
  if (retriedResponse.status === 401 && !options?.signal?.aborted) {
    expireSession();
  }
  return retriedResponse;
}
