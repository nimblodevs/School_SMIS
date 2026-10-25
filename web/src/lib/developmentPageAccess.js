// Temporary UI-only access for development; API authorization remains enforced.
export function canAccessAllPagesInDevelopment(user) {
  return import.meta.env.DEV && Boolean(user) && !user.isImpersonated;
}
