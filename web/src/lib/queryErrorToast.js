import { notifyError } from "./notifications.js";

// A single failing request can reach the cache more than once (react-query
// retries, StrictMode double mounts, or several components sharing the query),
// so identical messages are only announced once inside this window.
const duplicateWindowMs = 5000;
const recentMessages = new Map();

function shouldAnnounce(message) {
  const now = Date.now();
  for (const [key, seenAt] of recentMessages) {
    if (now - seenAt > duplicateWindowMs) recentMessages.delete(key);
  }
  const lastSeenAt = recentMessages.get(message);
  if (lastSeenAt && now - lastSeenAt < duplicateWindowMs) return false;
  recentMessages.set(message, now);
  return true;
}

export function announceQueryError(error) {
  if (!shouldAnnounce(error?.message || "Request failed")) return;
  notifyError(error);
}
