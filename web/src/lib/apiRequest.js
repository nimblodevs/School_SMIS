const apiBaseUrl = import.meta.env.VITE_API_BASE_URL || '/api';

let sessionRefresh;

function expireSession() {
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
